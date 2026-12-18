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

/** For a query that already reads `tours`. */
export function freeTourCondition(db: Database): SQL {
  return exists(db.select({ id: partnersTable.id }).from(partnersTable)
    .where(and(eq(partnersTable.id, toursTable.partnerId), active())));
}

/** For a query that already reads `places`. */
export function freePlaceCondition(db: Database): SQL {
  return or(
    exists(db.select({ id: partnersTable.id }).from(partnersTable)
      .where(and(eq(partnersTable.id, placesTable.partnerId), active()))),
    exists(db.select({ id: tourStopsTable.placeId }).from(tourStopsTable)
      .innerJoin(toursTable, eq(tourStopsTable.tourId, toursTable.id))
      .innerJoin(partnersTable, eq(toursTable.partnerId, partnersTable.id))
      .where(and(
        eq(tourStopsTable.placeId, placesTable.id),
        eq(toursTable.publicationStatus, "published"),
        active(),
      ))),
  )!;
}
