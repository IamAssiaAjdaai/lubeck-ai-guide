import { connection } from "next/server";

import { TRAVELER_HOME_COPY, TravelerHome } from "@/components/partner-home/TravelerHome";
import { homePageMetadata } from "@/lib/homePages";

export const metadata = homePageMetadata({
  page: "traveler",
  locale: "de",
  title: TRAVELER_HOME_COPY.de.metaTitle,
  description: TRAVELER_HOME_COPY.de.metaDescription,
  image: "/brand/citywalk-home-og.png",
});

export default async function ReisendePage() {
  // Store links come from the runtime environment.
  await connection();
  return <TravelerHome locale="de" />;
}
