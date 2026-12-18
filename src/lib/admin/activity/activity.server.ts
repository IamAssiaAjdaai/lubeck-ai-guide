import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";

import { staffCityAccess, staffMemberships, user } from "@/db/authSchema";
import { getDb } from "@/db/client";
import { citiesTable, contentWorkflowEventsTable, partnersTable, placesTable, toursTable } from "@/db/schema";
import {
  buildActivityFeed,
  type ActivityEntity,
  type ActorInfo,
  type RawActivityEvent,
} from "@/lib/admin/activity/activity";
import { hasCityCapability, type StaffAccess } from "@/lib/admin/permissions";

const VIEW = { city: "cities:view", place: "places:view", tour: "tours:view", partner: "partners:view" } as const;
/** Over-fetch so scope filtering still leaves a full page. */
const FETCH = 200;

export async function getAuthorizedRecentActivity(
  staff: StaffAccess,
  cityNames: ReadonlyMap<number, string>,
) {
  const cityIds = [...cityNames.keys()];
  if (cityIds.length === 0) return [];
  const db = getDb();
  const ids = sql.join(cityIds.map((id) => sql`${id}`), sql`, `);
  const e = contentWorkflowEventsTable;
  const result = await db.execute<Omit<RawActivityEvent, "createdAt"> & { createdAt: string | Date }>(sql`
    select * from (
      select ${e.id} as id, ${e.entityType} as "entityType", ${e.entityId} as "entityId", c.id as "cityId", c.slug as slug,
             ${e.action} as action, ${e.actorUserId} as "actorUserId", ${e.createdAt} as "createdAt"
      from ${e} join ${citiesTable} c on ${e.entityType} = 'city' and c.id = ${e.entityId}
      where c.id in (${ids})
      union all
      select ${e.id}, ${e.entityType}, ${e.entityId}, p.city_id, p.slug, ${e.action}, ${e.actorUserId}, ${e.createdAt}
      from ${e} join ${placesTable} p on ${e.entityType} = 'place' and p.id = ${e.entityId}
      where p.city_id in (${ids})
      union all
      select ${e.id}, ${e.entityType}, ${e.entityId}, t.city_id, t.slug, ${e.action}, ${e.actorUserId}, ${e.createdAt}
      from ${e} join ${toursTable} t on ${e.entityType} = 'tour' and t.id = ${e.entityId}
      where t.city_id in (${ids})
      union all
      select ${e.id}, ${e.entityType}, ${e.entityId}, pa.city_id, pa.slug, ${e.action}, ${e.actorUserId}, ${e.createdAt}
      from ${e} join ${partnersTable} pa on ${e.entityType} = 'partner' and pa.id = ${e.entityId}
      where pa.city_id in (${ids})
    ) events
    order by "createdAt" desc, id desc
    limit ${FETCH}
  `);
  const events: RawActivityEvent[] = result.rows.map((row) => ({ ...row, createdAt: new Date(row.createdAt) }));

  const actorIds = [...new Set(events.map(({ actorUserId }) => actorUserId))];
  const actors = new Map<string, ActorInfo>();
  if (actorIds.length > 0) {
    const rows = await db
      .select({
        userId: user.id,
        name: user.name,
        role: staffMemberships.role,
        global: staffMemberships.globalAccess,
        cityId: staffCityAccess.cityId,
      })
      .from(user)
      .innerJoin(staffMemberships, and(eq(staffMemberships.userId, user.id), eq(staffMemberships.active, true)))
      .leftJoin(staffCityAccess, eq(staffCityAccess.staffMembershipId, staffMemberships.id))
      .where(inArray(user.id, actorIds));
    for (const row of rows) {
      const current = actors.get(row.userId);
      const cities = [...(current?.cityIds ?? []), ...(row.cityId === null ? [] : [row.cityId])];
      actors.set(row.userId, { name: row.name, global: row.global || row.role === "super_admin", cityIds: cities });
    }
  }

  return buildActivityFeed(events, {
    userId: staff.userId,
    seesAllActors: staff.role === "super_admin" || staff.globalAccess,
    canView: (entity: ActivityEntity, cityId: number) => hasCityCapability(staff, cityId, VIEW[entity]),
  }, actors, cityNames);
}
