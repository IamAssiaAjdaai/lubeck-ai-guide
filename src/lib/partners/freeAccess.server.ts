import "server-only";

import { and, eq, exists, isNotNull, isNull, or, type SQL } from "drizzle-orm";

import type { getDb } from "@/db/client";
import { partnersTable, placesTable, tourStopsTable, toursTable } from "@/db/schema";

type Database = ReturnType<typeof getDb>;

/**
 * Free access (#499): content of an active partner needs no sign-in and no
 * purchase. Active means an approved profile and a partnership that has not
 * ended, the same rule as public branding. Covered are the partner's places,
 * the partner's walks and every stop of those walks.
 */
const active = () => and(isNotNull(partnersTable.publishedProfile), isNull(partnersTable.endedAt));

/** A published walk anybody may use: not part of the City Pass, or a partner's. */
const freeWalk = () => or(
  eq(toursTable.requiresCityPass, false),
  and(isNotNull(partnersTable.id), active()),
)!;

/** Premium audio of a walk is free when the walk is. For a query that already reads `tours`. */
export function freeTourAudioCondition(db: Database): SQL {
  return or(
    eq(toursTable.requiresCityPass, false),
    exists(db.select({ id: partnersTable.id }).from(partnersTable)
      .where(and(eq(partnersTable.id, toursTable.partnerId), active()))),
  )!;
}

/**
 * Premium audio of a place is free for an active partner's place and for every
 * stop of a free published walk. For a query that already reads `places`.
 */
export function freePlaceAudioCondition(db: Database): SQL {
  return or(
    exists(db.select({ id: partnersTable.id }).from(partnersTable)
      .where(and(eq(partnersTable.id, placesTable.partnerId), active()))),
    exists(db.select({ id: tourStopsTable.placeId }).from(tourStopsTable)
      .innerJoin(toursTable, eq(tourStopsTable.tourId, toursTable.id))
      .leftJoin(partnersTable, eq(toursTable.partnerId, partnersTable.id))
      .where(and(
        eq(tourStopsTable.placeId, placesTable.id),
        eq(toursTable.publicationStatus, "published"),
        freeWalk(),
      ))),
  )!;
}
