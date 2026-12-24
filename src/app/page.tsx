import { connection } from "next/server";

import { TravelerHome } from "@/components/traveler-home/TravelerHome";
import { TRAVELER_HOME_COPY } from "@/components/traveler-home/travelerHomeCopy";
import { homePageMetadata } from "@/lib/homePages";

export const metadata = homePageMetadata({
  page: "traveler",
  locale: "de",
  title: TRAVELER_HOME_COPY.de.metaTitle,
  description: TRAVELER_HOME_COPY.de.metaDescription,
  image: "/brand/citywalk-home-og-de.png",
});

export default async function HomePage() {
  // Store links come from the runtime environment.
  await connection();
  return <TravelerHome locale="de" />;
}
