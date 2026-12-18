import { connection } from "next/server";

import { TRAVELER_HOME_COPY, TravelerHome } from "@/components/partner-home/TravelerHome";
import { homePageMetadata } from "@/lib/homePages";

export const metadata = homePageMetadata({
  page: "traveler",
  locale: "en",
  title: TRAVELER_HOME_COPY.en.metaTitle,
  description: TRAVELER_HOME_COPY.en.metaDescription,
  image: "/brand/citywalk-home-og.png",
});

export default async function TravelersPage() {
  // Store links come from the runtime environment.
  await connection();
  return <TravelerHome locale="en" />;
}
