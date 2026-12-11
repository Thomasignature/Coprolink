import type { Config } from "@netlify/functions";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../../db/index.js";
import { buildings, contractorLinks, tickets } from "../../db/schema.js";
import { hashToken, HttpError, jsonError, type AuthContext } from "../lib/auth.mts";
import {
  changeTicketStatus, loadTicketTimeline, readJson, readString, STATUS_NEXT_STEP, writeAudit,
} from "../lib/data.mts";

/**
 * Vue prestataire, accessible sans compte avec un lien d'intervention.
 *
 * Le jeton voyage dans l'en-tête `x-contractor-token` (jamais dans le chemin,
 * pour ne pas apparaître dans les journaux d'accès). Il ne donne accès qu'à UN
 * ticket et à quatre gestes : confirmer une date de passage, démarrer, noter,
 * clôturer. Le nom du signalant n'est jamais transmis.
 */
const HEADER = "x-contractor-token";

const resolveLink = async (req: Request) => {
  const token = req.headers.get(HEADER)?.trim();
  if (!token) throw new HttpError(401, "Lien d'intervention manquant");

  const [link] = await db
    .select()
    .from(contractorLinks)
    .where(and(eq(contractorLinks.tokenHash, hashToken(token)), isNull(contractorLinks.revokedAt)))
    .limit(1);
  if (!link) throw new HttpError(401, "Ce lien d'intervention est invalide ou a été révoqué");
  if (link.expiresAt.getTime() < Date.now()) throw new HttpError(410, "Ce lien d'intervention a expiré. Demandez-en un nouveau au syndic.");

  await db.update(contractorLinks).set({ lastUsedAt: new Date() }).where(eq(contractorLinks.id, link.id));
  return link;
};

const frenchDate = (isoDate: string, time: string) => {
  const d = new Date(`${isoDate}T12:00:00`);
  const day = new Intl.DateTimeFormat("fr-BE", { weekday: "long", day: "numeric", month: "long" }).format(d);
  return time ? `${day} à ${time}` : day;
};

export default async (req: Request) => {
  try {
    const link = await resolveLink(req);

    const loadTicket = async () => {
      const [ticket] = await db.select().from(tickets).where(eq(tickets.id, link.ticketId)).limit(1);
      if (!ticket) throw new HttpError(404, "Intervention introuvable");
      return ticket;
    };

    const respond = async () => {
      const ticket = await loadTicket();
      const [building] = await db.select().from(buildings).where(eq(buildings.id, ticket.buildingId)).limit(1);
      const timeline = (await loadTicketTimeline([ticket.id])).get(ticket.id) ?? [];
      return Response.json(
        {
          contractorName: link.contractorName,
          expiresAt: link.expiresAt.toISOString(),
          building: {
            name: building?.name ?? "",
            address: building?.address ?? "",
            managerName: building?.managerName ?? "",
            emergencyPhone: building?.emergencyPhone ?? "",
          },
          ticket: {
            reference: ticket.reference,
            title: ticket.title,
            category: ticket.category,
            location: ticket.location,
            description: ticket.description,
            status: ticket.status,
            nextStep: ticket.nextStep,
            createdAt: ticket.createdAt.toISOString(),
            timeline,
          },
        },
        { headers: { "cache-control": "no-store" } },
      );
    };

    if (req.method === "GET") return respond();

    if (req.method !== "POST") throw new HttpError(405, "Méthode non autorisée");

    const ticket = await loadTicket();
    if (ticket.status === "resolved") throw new HttpError(409, "Cette intervention est déjà clôturée.");

    const ctx: AuthContext = {
      principal: {
        kind: "contractor",
        linkId: link.id,
        buildingId: ticket.buildingId,
        ticketId: ticket.id,
        label: link.contractorName,
      },
      buildingId: ticket.buildingId,
      role: null,
      capabilities: [],
      actorLabel: `Prestataire · ${link.contractorName}`,
      can: () => false,
    };

    const body = await readJson(req, 8_000);
    const note = readString(body.note, "note", { max: 500, required: false });

    switch (body.action) {
      case "schedule": {
        const date = readString(body.date, "date", { max: 10 });
        const time = readString(body.time, "heure", { max: 5, required: false });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(422, "Date attendue au format AAAA-MM-JJ");
        if (time && !/^\d{2}:\d{2}$/.test(time)) throw new HttpError(422, "Heure attendue au format HH:MM");
        const when = frenchDate(date, time);
        await changeTicketStatus(ctx, ticket.reference, "scheduled", note || `Passage prévu le ${when}`, `Passage prévu le ${when}`);
        break;
      }
      case "start":
        await changeTicketStatus(ctx, ticket.reference, "in_progress", note || "Intervention démarrée sur place", "Intervention en cours");
        break;
      case "note":
        if (!note) throw new HttpError(422, "Champ « note » manquant");
        await changeTicketStatus(ctx, ticket.reference, ticket.status as keyof typeof STATUS_NEXT_STEP, note, ticket.nextStep);
        break;
      case "resolve":
        await changeTicketStatus(ctx, ticket.reference, "resolved", note || "Intervention terminée");
        break;
      default:
        throw new HttpError(422, "Action inconnue");
    }

    await writeAudit(ctx, {
      action: `contractor.${body.action}`,
      entityType: "ticket",
      entityId: ticket.reference,
      summary: `${link.contractorName} a mis à jour l'intervention ${ticket.reference} via son lien.`,
    });

    return respond();
  } catch (error) {
    return jsonError(error);
  }
};

export const config: Config = {
  path: "/api/contractor",
  method: ["GET", "POST"],
};
