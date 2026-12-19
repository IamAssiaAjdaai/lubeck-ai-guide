"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import posthog from "posthog-js";

import {
  getAnalyticsConsent,
  setAnalyticsConsent,
  type AnalyticsConsent,
} from "@/lib/analyticsConsent";
import { consentLocale, legalLinkLabel, legalPagePath, type LegalLocale } from "@/lib/legalPages";
import { clearBrowserVisitorSessionIdentity } from "@/lib/visitorSession";

const COPY = {
  en: {
    label: "Analytics preferences",
    title: "Analytics choice",
    text: "CITYWALK can use optional PostHog analytics to understand which product and Marketing features are useful. Analytics stays off until you accept it. You can change this choice later on the Privacy page.",
    decline: "Decline",
    accept: "Accept",
    privacy: "Privacy",
    current: "Current choice for optional analytics:",
    granted: "accepted",
    denied: "declined",
    unset: "not decided",
    notConfigured: "Optional PostHog analytics is not configured in this build.",
  },
  de: {
    label: "Analyse-Einstellungen",
    title: "Ihre Wahl zur Analyse",
    text: "CITYWALK kann mit dem optionalen Analysedienst PostHog auswerten, welche Produkt- und Marketingfunktionen nützlich sind. Die Analyse bleibt aus, bis Sie sie akzeptieren. Sie können Ihre Wahl später auf der Datenschutzseite ändern.",
    decline: "Ablehnen",
    accept: "Akzeptieren",
    privacy: "Datenschutz",
    current: "Aktuelle Wahl zur optionalen Analyse:",
    granted: "akzeptiert",
    denied: "abgelehnt",
    unset: "noch nicht entschieden",
    notConfigured: "Die optionale Analyse mit PostHog ist in dieser Version nicht eingerichtet.",
  },
} as const satisfies Readonly<Record<LegalLocale, Readonly<Record<string, string>>>>;

function browserAnalyticsConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN &&
    process.env.NEXT_PUBLIC_POSTHOG_HOST
  );
}

function applyDecision(decision: Exclude<AnalyticsConsent, "unset">) {
  setAnalyticsConsent(decision);
  if (decision === "denied") {
    clearBrowserVisitorSessionIdentity();
    try {
      posthog.opt_out_capturing();
    } catch {
      // The SDK may never have initialized; first-party consent still gates it.
    }
  }
  window.location.reload();
}

const subscribeConsentSnapshot = () => () => {};

function useDecision() {
  const ready = useSyncExternalStore(
    subscribeConsentSnapshot,
    () => true,
    () => false,
  );
  const decision = useSyncExternalStore<AnalyticsConsent>(
    subscribeConsentSnapshot,
    getAnalyticsConsent,
    () => "unset",
  );
  return { decision, ready };
}

/** Both answers look the same and need one click: neither is the preferred one. */
function ConsentButtons({ locale }: { locale: LegalLocale }) {
  return (
    <div className="mt-4 grid max-w-md grid-cols-[repeat(auto-fit,minmax(7rem,1fr))] gap-3">
      {(["denied", "granted"] as const).map((decision) => (
        <button
          key={decision}
          type="button"
          onClick={() => applyDecision(decision)}
          className="min-h-11 rounded-xl bg-blue-700 px-3 py-2 text-sm font-semibold text-white"
        >
          {decision === "denied" ? COPY[locale].decline : COPY[locale].accept}
        </button>
      ))}
    </div>
  );
}

export function AnalyticsConsentBanner() {
  const pathname = usePathname();
  const { decision, ready } = useDecision();
  if (
    !ready ||
    !browserAnalyticsConfigured() ||
    decision !== "unset" ||
    pathname === "/account/reset-password"
  ) {
    return null;
  }
  const locale = consentLocale(pathname, navigator.language);
  const copy = COPY[locale];

  return (
    <aside
      lang={locale}
      dir="ltr"
      aria-label={copy.label}
      className="fixed inset-x-4 bottom-4 z-[100] mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
    >
      <h2 className="text-base font-bold text-slate-950">{copy.title}</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">{copy.text}</p>
      <ConsentButtons locale={locale} />
      <Link
        href={legalPagePath("privacy", locale)}
        className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-blue-700 underline underline-offset-4"
      >
        {legalLinkLabel(copy.privacy, locale)}
      </Link>
    </aside>
  );
}

export function AnalyticsConsentPreferences({ locale = "en" }: { locale?: LegalLocale }) {
  const { decision, ready } = useDecision();
  if (!ready) return null;
  const copy = COPY[locale];

  if (!browserAnalyticsConfigured()) {
    return <p className="text-sm leading-6 text-slate-600">{copy.notConfigured}</p>;
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
      <p className="text-sm text-slate-700">
        {copy.current} <strong>{copy[decision]}</strong>.
      </p>
      <ConsentButtons locale={locale} />
    </div>
  );
}
