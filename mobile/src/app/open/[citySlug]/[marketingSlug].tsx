import { useEffect, useRef } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { readAppLinkIntent } from "@citywalk/traveler-core";

import { CitywalkLoading } from "../../../components/CitywalkLoading";
import { Screen } from "../../../components/ui";
import {
  persistNativeMarketingAttribution,
  readNativeMarketingAttribution,
} from "../../../lib/marketingAttribution";
import { countPartnerListen } from "../../../lib/partnerListenCounts";
import { useNativeLocale } from "../../../localization/LocaleProvider";
import { parsePlaceRouteIdentity, placeRoute, tourRoute } from "../../../lib/routing";

export default function NativeMarketingHandoffScreen() {
  const router = useRouter();
  const { locale } = useNativeLocale();
  const scanCounted = useRef(false);
  const params = useLocalSearchParams<{
    citySlug?: string | string[];
    marketingSlug?: string | string[];
    intent?: string | string[];
    utm_source?: string | string[];
    utm_medium?: string | string[];
    utm_campaign?: string | string[];
    utm_content?: string | string[];
  }>();

  useEffect(() => {
    const citySlug = first(params.citySlug);
    const marketingSlug = first(params.marketingSlug);
    const intent = readAppLinkIntent(first(params.intent));
    // Same slug rules for a campaign, a place and a walk.
    const link = parsePlaceRouteIdentity(citySlug, marketingSlug);

    if (!link || !citySlug || !marketingSlug || !intent) {
      router.replace("/");
      return;
    }

    if (intent === "place" && first(params.utm_source) === "qr" && !scanCounted.current) {
      scanCounted.current = true;
      countPartnerListen({ citySlug, placeSlug: marketingSlug }, "scan", locale);
    }

    const attribution = readNativeMarketingAttribution({
      citySlug,
      marketingSlug,
      utm_source: params.utm_source,
      utm_medium: params.utm_medium,
      utm_campaign: params.utm_campaign,
      utm_content: params.utm_content,
    });

    void persistNativeMarketingAttribution(attribution).catch(() => undefined).then(() => {
      if (intent === "place") {
        router.replace(placeRoute(citySlug, marketingSlug));
        return;
      }
      if (intent === "tour") {
        router.replace(tourRoute(citySlug, marketingSlug));
        return;
      }
      router.replace({
        pathname: "/city/[citySlug]/walk",
        params: { citySlug, source: "marketing" },
      });
    });
  }, [locale, params, router]);

  return (
    <Screen>
      <CitywalkLoading variant="city" />
    </Screen>
  );
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
