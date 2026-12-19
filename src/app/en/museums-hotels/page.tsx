import { PartnerHome } from "@/components/partner-home/PartnerHome";
import { PARTNER_HOME_COPY } from "@/components/partner-home/partnerHomeCopy";
import { homePageMetadata } from "@/lib/homePages";

export const metadata = homePageMetadata({
  page: "partner",
  locale: "en",
  title: PARTNER_HOME_COPY.en.metaTitle,
  description: PARTNER_HOME_COPY.en.metaDescription,
  image: "/brand/citywalk-partner-og-en.png",
});

export default function MuseumsHotelsPage() {
  return <PartnerHome locale="en" />;
}
