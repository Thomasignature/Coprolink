import type { Config } from "@netlify/functions";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { buildings } from "../../db/schema.js";
import { authorize, HttpError, jsonError, readBuildingSlug } from "../lib/auth.mts";
import { readJson, readMoney, readString, writeAudit } from "../lib/data.mts";

/**
 * Fiche de l'immeuble : coordonnées, contact d'urgence et chiffres financiers
 * affichés aux copropriétaires. Réservé à `building:manage` (gestionnaire).
 *
 * Le slug n'est jamais modifiable : il sert d'identifiant stable dans les liens.
 */
export default async (req: Request) => {
  try {
    const ctx = await authorize(req, { buildingSlug: readBuildingSlug(req), require: "building:manage" });
    const body = await readJson(req);

    const [current] = await db.select().from(buildings).where(eq(buildings.id, ctx.buildingId)).limit(1);
    if (!current) throw new HttpError(404, "Immeuble introuvable");

    const text = (key: string, label: string, max: number, required = false) =>
      body[key] === undefined ? undefined : readString(body[key], label, { max, required });

    const lots = body.lots === undefined ? undefined : Number(body.lots);
    if (lots !== undefined && (!Number.isInteger(lots) || lots < 0 || lots > 5000)) {
      throw new HttpError(422, "Nombre de lots invalide");
    }
    const healthScore = body.healthScore === undefined ? undefined : Number(body.healthScore);
    if (healthScore !== undefined && (!Number.isInteger(healthScore) || healthScore < 0 || healthScore > 100)) {
      throw new HttpError(422, "L'indice bâtiment doit être compris entre 0 et 100");
    }

    const patch = Object.fromEntries(
      Object.entries({
        name: text("name", "nom de l'immeuble", 120, true),
        address: text("address", "adresse", 200),
        managerName: text("managerName", "syndic", 120),
        emergencyPhone: text("emergencyPhone", "téléphone d'urgence", 40),
        lots,
        healthScore,
        reserveFund: readMoney(body.reserveFund, "fonds de réserve"),
        yearlyBudget: readMoney(body.yearlyBudget, "budget annuel"),
        yearlySpent: readMoney(body.yearlySpent, "dépenses"),
      }).filter(([, v]) => v !== undefined),
    );

    if (Object.keys(patch).length === 0) throw new HttpError(422, "Aucune modification transmise");

    const [updated] = await db.update(buildings).set(patch).where(eq(buildings.id, ctx.buildingId)).returning();

    await writeAudit(ctx, {
      action: "building.updated",
      entityType: "building",
      entityId: updated.id,
      summary: `Fiche de l'immeuble mise à jour (${Object.keys(patch).length} champ${Object.keys(patch).length > 1 ? "s" : ""}).`,
    });

    return Response.json({ slug: updated.slug, name: updated.name });
  } catch (error) {
    return jsonError(error);
  }
};

export const config: Config = {
  path: "/api/building",
  method: "PATCH",
};
