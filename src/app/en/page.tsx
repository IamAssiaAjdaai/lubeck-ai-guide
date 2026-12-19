import { connection } from "next/server";

import { TravelerHome } from "@/components/traveler-home/TravelerHome";
import { TRAVELER_HOME_COPY } from "@/components/traveler-home/travelerHomeCopy";
import { homePageMetadata } from "@/lib/homePages";

export const metadata = homePageMetadata({
  page: "traveler",
  locale: "en",
  title: TRAVELER_HOME_COPY.en.metaTitle,
  description: TRAVELER_HOME_COPY.en.metaDescription,
  image: "/brand/citywalk-home-og-en.png",
});

export default async function EnglishHomePage() {
  // Store links come from the runtime environment.
  await connection();
  return <TravelerHome locale="en" />;
}
