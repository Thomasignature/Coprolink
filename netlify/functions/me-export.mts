import type { Config } from "@netlify/functions";
import { desc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { auditLog, buildingMembers, buildings, tickets, users } from "../../db/schema.js";
import { jsonError, requireUser } from "../lib/auth.mts";

/**
 * Droit d'accès et de portabilité (RGPD, art. 15 et 20) : export, au format
 * JSON, de toutes les données personnelles liées au compte connecté.
 */
export default async (req: Request) => {
  try {
    const principal = await requireUser(req);

    const [profile] = await db.select().from(users).where(eq(users.id, principal.userId)).limit(1);
    const memberships = await db
      .select({
        building: buildings.name,
        role: buildingMembers.role,
        unitLabel: buildingMembers.unitLabel,
        shareLabel: buildingMembers.shareLabel,
        quarterlyCall: buildingMembers.quarterlyCall,
        balance: buildingMembers.balance,
        since: buildingMembers.createdAt,
      })
      .from(buildingMembers)
      .innerJoin(buildings, eq(buildingMembers.buildingId, buildings.id))
      .where(eq(buildingMembers.userId, principal.userId));

    const reported = await db
      .select({
        reference: tickets.reference,
        title: tickets.title,
        location: tickets.location,
        description: tickets.description,
        status: tickets.status,
        isPublic: tickets.isPublic,
        createdAt: tickets.createdAt,
      })
      .from(tickets)
      .where(eq(tickets.reporterUserId, principal.userId))
      .orderBy(desc(tickets.createdAt));

    const actions = await db
      .select({ action: auditLog.action, summary: auditLog.summary, createdAt: auditLog.createdAt })
      .from(auditLog)
      .where(eq(auditLog.actorUserId, principal.userId))
      .orderBy(desc(auditLog.createdAt))
      .limit(1000);

    const payload = {
      exportedAt: new Date().toISOString(),
      account: {
        email: principal.email,
        fullName: principal.fullName,
        createdAt: profile?.createdAt ?? null,
        lastSeenAt: profile?.lastSeenAt ?? null,
      },
      memberships,
      reportedTickets: reported,
      activity: actions,
    };

    return new Response(JSON.stringify(payload, null, 2), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="coprolink-mes-donnees.json"`,
        "cache-control": "no-store",
      },
    });
  } catch (error) {
    return jsonError(error);
  }
};

export const config: Config = {
  path: "/api/me/export",
  method: "GET",
};
