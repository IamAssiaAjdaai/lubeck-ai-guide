import { PartnerHome } from "@/components/partner-home/PartnerHome";
import { PARTNER_HOME_COPY } from "@/components/partner-home/partnerHomeCopy";
import { homePageMetadata } from "@/lib/homePages";

export const metadata = homePageMetadata({
  page: "partner",
  locale: "de",
  title: PARTNER_HOME_COPY.de.metaTitle,
  description: PARTNER_HOME_COPY.de.metaDescription,
  image: "/brand/citywalk-partner-og-de.png",
});

export default function MuseenHotelsPage() {
  return <PartnerHome locale="de" />;
}
