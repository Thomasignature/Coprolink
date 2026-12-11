import type { Config, Context } from "@netlify/functions";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { documents } from "../../db/schema.js";
import { authorize, HttpError, jsonError, readBuildingSlug, type AuthContext } from "../lib/auth.mts";
import { readJson, readString, writeAudit } from "../lib/data.mts";
import {
  ALLOWED_DOCUMENT_TYPES, MAX_DOCUMENT_BYTES, deleteDocumentFile, putDocumentFile, readDocumentFile,
} from "../lib/storage.mts";

/**
 * Documents de l'immeuble.
 *
 * - `POST /api/documents` (multipart) : dépôt d'un nouveau document.
 * - `PUT /api/documents/:id/file` (multipart) : remplacement du fichier.
 * - `PATCH /api/documents/:id` : nom et visibilité.
 * - `DELETE /api/documents/:id` : suppression de la fiche et du fichier.
 * - `GET /api/documents/:id/file` : téléchargement. Les droits sont revérifiés
 *   à chaque appel : un document privé n'est jamais servi à un terminal, et un
 *   document d'un autre immeuble n'est jamais servi du tout.
 *
 * Toutes les écritures exigent `documents:manage` (gestionnaire).
 */

const serialize = (d: typeof documents.$inferSelect) => ({
  id: d.id,
  name: d.name,
  fileType: d.fileType,
  access: d.access,
  updatedOn: d.updatedOn,
  sizeBytes: d.sizeBytes,
  available: d.storageKey !== null,
});

const readAccess = (value: unknown) => (value === "public" ? "public" : "private");

const readUpload = async (req: Request) => {
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_DOCUMENT_BYTES + 64_000) throw new HttpError(413, "Fichier trop volumineux (5 Mo maximum)");

  const form = await req.formData().catch(() => {
    throw new HttpError(400, "Formulaire de dépôt invalide");
  });
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) throw new HttpError(422, "Aucun fichier reçu");
  if (file.size > MAX_DOCUMENT_BYTES) throw new HttpError(413, "Fichier trop volumineux (5 Mo maximum)");

  const contentType = (file.type || "").toLowerCase();
  const fileType = ALLOWED_DOCUMENT_TYPES[contentType];
  if (!fileType) throw new HttpError(415, "Format non accepté : PDF, image, Word, Excel ou texte uniquement");

  return { form, file, contentType, fileType };
};

const findDocument = async (ctx: AuthContext, id: number) => {
  const [doc] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, id), eq(documents.buildingId, ctx.buildingId)))
    .limit(1);
  if (!doc) throw new HttpError(404, "Document introuvable");
  return doc;
};

const newKey = (buildingId: number) => `building-${buildingId}/${crypto.randomUUID()}`;

const today = () => new Date().toISOString().slice(0, 10);

const encodeFilename = (name: string, fileType: string) => {
  const base = name.replace(/[\r\n"\\/]+/g, " ").trim() || "document";
  const full = `${base}.${fileType.toLowerCase()}`;
  const ascii = full.normalize("NFD").replace(/[^\x20-\x7e]/g, "");
  return `filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(full)}`;
};

export default async (req: Request, context: Context) => {
  try {
    const isFileRoute = new URL(req.url).pathname.endsWith("/file");
    const id = context.params.id !== undefined ? Number(context.params.id) : null;
    if (id !== null && !Number.isInteger(id)) throw new HttpError(400, "Identifiant de document invalide");

    if (req.method === "GET" && isFileRoute && id !== null) {
      const ctx = await authorize(req, { buildingSlug: readBuildingSlug(req) });
      const doc = await findDocument(ctx, id);

      const allowed =
        doc.access === "public"
          ? ctx.can("building:read") || ctx.can("display:read")
          : ctx.can("documents:read:private");
      // 404 plutôt que 403 : l'existence d'un document privé ne fuit pas.
      if (!allowed) throw new HttpError(404, "Document introuvable");
      if (!doc.storageKey) throw new HttpError(404, "Le fichier de ce document n'a pas encore été déposé");

      const data = await readDocumentFile(doc.storageKey);
      if (!data) throw new HttpError(404, "Fichier introuvable");

      const download = new URL(req.url).searchParams.get("download") === "1";
      return new Response(data, {
        headers: {
          "content-type": doc.contentType || "application/octet-stream",
          "content-length": String(data.byteLength),
          "content-disposition": `${download ? "attachment" : "inline"}; ${encodeFilename(doc.name, doc.fileType)}`,
          "cache-control": "private, no-store",
          "x-content-type-options": "nosniff",
          // Un fichier déposé ne peut jamais exécuter de script sur l'origine.
          "content-security-policy": "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
        },
      });
    }

    const ctx = await authorize(req, { buildingSlug: readBuildingSlug(req), require: "documents:manage" });
    const userId = ctx.principal.kind === "user" ? ctx.principal.userId : null;

    if (req.method === "POST" && id === null) {
      const { form, file, contentType, fileType } = await readUpload(req);
      const typed = form.get("name");
      const name = readString(
        typeof typed === "string" && typed.trim() ? typed : file.name.replace(/\.[^.]+$/, ""),
        "nom du document",
        { max: 120 },
      );
      const access = readAccess(form.get("access"));
      const storageKey = newKey(ctx.buildingId);

      await putDocumentFile(storageKey, await file.arrayBuffer());
      const [created] = await db
        .insert(documents)
        .values({
          buildingId: ctx.buildingId,
          name,
          fileType,
          access,
          storageKey,
          contentType,
          sizeBytes: file.size,
          uploadedByUserId: userId,
          updatedOn: today(),
        })
        .returning();

      await writeAudit(ctx, {
        action: "document.uploaded",
        entityType: "document",
        entityId: created.id,
        summary: `Document « ${name} » déposé (${access === "public" ? "public" : "réservé aux copropriétaires"}).`,
      });
      return Response.json(serialize(created), { status: 201 });
    }

    if (id === null) throw new HttpError(405, "Méthode non autorisée");
    const doc = await findDocument(ctx, id);

    if (req.method === "PUT" && isFileRoute) {
      const { file, contentType, fileType } = await readUpload(req);
      const storageKey = newKey(ctx.buildingId);
      await putDocumentFile(storageKey, await file.arrayBuffer());

      const [updated] = await db
        .update(documents)
        .set({ storageKey, contentType, fileType, sizeBytes: file.size, uploadedByUserId: userId, updatedOn: today() })
        .where(eq(documents.id, doc.id))
        .returning();
      if (doc.storageKey) await deleteDocumentFile(doc.storageKey);

      await writeAudit(ctx, {
        action: "document.replaced",
        entityType: "document",
        entityId: doc.id,
        summary: `Nouvelle version du document « ${doc.name} » déposée.`,
      });
      return Response.json(serialize(updated));
    }

    if (req.method === "PATCH") {
      const body = await readJson(req);
      const name = body.name !== undefined ? readString(body.name, "nom du document", { max: 120 }) : doc.name;
      const access = body.access !== undefined ? readAccess(body.access) : doc.access;
      const [updated] = await db
        .update(documents)
        .set({ name, access })
        .where(eq(documents.id, doc.id))
        .returning();

      await writeAudit(ctx, {
        action: "document.updated",
        entityType: "document",
        entityId: doc.id,
        summary: `Document « ${name} » mis à jour (${access === "public" ? "public" : "privé"}).`,
      });
      return Response.json(serialize(updated));
    }

    if (req.method === "DELETE") {
      await db.delete(documents).where(eq(documents.id, doc.id));
      if (doc.storageKey) await deleteDocumentFile(doc.storageKey);
      await writeAudit(ctx, {
        action: "document.deleted",
        entityType: "document",
        entityId: doc.id,
        summary: `Document « ${doc.name} » supprimé.`,
      });
      return Response.json({ id: doc.id, removed: true });
    }

    throw new HttpError(405, "Méthode non autorisée");
  } catch (error) {
    return jsonError(error);
  }
};

export const config: Config = {
  path: ["/api/documents", "/api/documents/:id", "/api/documents/:id/file"],
  method: ["GET", "POST", "PUT", "PATCH", "DELETE"],
};
