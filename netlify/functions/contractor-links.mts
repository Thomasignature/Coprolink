import type { Config, Context } from "@netlify/functions";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "../../db/index.js";
import { contractorLinks, tickets } from "../../db/schema.js";
import { authorize, generateToken, HttpError, jsonError, readBuildingSlug } from "../lib/auth.mts";
import { readJson, readString, writeAudit } from "../lib/data.mts";

/**
 * Liens prestataires, côté syndic. Réservé à `contractors:manage`.
 *
 * - `GET /api/tickets/:reference/contractor-links` : liens émis pour ce ticket.
 * - `POST /api/tickets/:reference/contractor-links` : nouveau lien. Le jeton en
 *   clair n'existe que dans cette réponse ; seul son SHA-256 est conservé.
 * - `DELETE /api/contractor-links/:id` : révocation immédiate.
 */
const serialize = (l: typeof contractorLinks.$inferSelect) => ({
  id: l.id,
  contractorName: l.contractorName,
  tokenHint: l.tokenHint,
  expiresAt: l.expiresAt.toISOString(),
  revokedAt: l.revokedAt?.toISOString() ?? null,
  lastUsedAt: l.lastUsedAt?.toISOString() ?? null,
  createdAt: l.createdAt.toISOString(),
  active: !l.revokedAt && l.expiresAt.getTime() > Date.now(),
});

export default async (req: Request, context: Context) => {
  try {
    const ctx = await authorize(req, { buildingSlug: readBuildingSlug(req), require: "contractors:manage" });

    if (req.method === "DELETE") {
      const id = Number(context.params.id);
      if (!Number.isInteger(id)) throw new HttpError(400, "Identifiant de lien invalide");
      const [revoked] = await db
        .update(contractorLinks)
        .set({ revokedAt: new Date() })
        .where(and(eq(contractorLinks.id, id), eq(contractorLinks.buildingId, ctx.buildingId), isNull(contractorLinks.revokedAt)))
        .returning();
      if (!revoked) throw new HttpError(404, "Lien introuvable ou déjà révoqué");
      await writeAudit(ctx, {
        action: "contractor_link.revoked",
        entityType: "contractor_link",
        entityId: revoked.id,
        summary: `Lien prestataire de ${revoked.contractorName} révoqué.`,
      });
      return Response.json(serialize(revoked));
    }

    const reference = context.params.reference;
    if (!reference) throw new HttpError(400, "Référence de ticket manquante");
    const [ticket] = await db
      .select()
      .from(tickets)
      .where(and(eq(tickets.reference, reference), eq(tickets.buildingId, ctx.buildingId)))
      .limit(1);
    if (!ticket) throw new HttpError(404, "Ticket introuvable");

    if (req.method === "GET") {
      const rows = await db
        .select()
        .from(contractorLinks)
        .where(eq(contractorLinks.ticketId, ticket.id))
        .orderBy(desc(contractorLinks.createdAt));
      return Response.json({ links: rows.map(serialize) }, { headers: { "cache-control": "no-store" } });
    }

    if (req.method === "POST") {
      const body = await readJson(req);
      const contractorName = readString(body.contractorName, "prestataire", { max: 120 });
      const days = Number(body.expiresInDays ?? 14);
      if (!Number.isInteger(days) || days < 1 || days > 90) throw new HttpError(422, "Durée de validité entre 1 et 90 jours");

      const { token, tokenHash, tokenHint } = generateToken();
      const [created] = await db
        .insert(contractorLinks)
        .values({
          buildingId: ctx.buildingId,
          ticketId: ticket.id,
          contractorName,
          tokenHash,
          tokenHint,
          expiresAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000),
          createdByUserId: ctx.principal.kind === "user" ? ctx.principal.userId : null,
        })
        .returning();

      await writeAudit(ctx, {
        action: "contractor_link.created",
        entityType: "contractor_link",
        entityId: created.id,
        summary: `Lien d'intervention ${ticket.reference} remis à ${contractorName} (${days} jours).`,
      });

      return Response.json({ ...serialize(created), token }, { status: 201, headers: { "cache-control": "no-store" } });
    }

    throw new HttpError(405, "Méthode non autorisée");
  } catch (error) {
    return jsonError(error);
  }
};

export const config: Config = {
  path: ["/api/tickets/:reference/contractor-links", "/api/contractor-links/:id"],
  method: ["GET", "POST", "DELETE"],
};
