import { PortalField, portalInputClass } from "@/components/partner/PartnerPortalUi";
import { PLACE_CATEGORIES, PLACE_ENVIRONMENTS, PLACE_PRICING } from "@/data/places";
import type { PlaceLocalizationRow, PlaceRow } from "@/db/schema";
import { formatOpeningHours } from "@/lib/content/practicalInfo";
import type { Locale } from "@/lib/i18n";

const LABELS: Readonly<Record<string, string>> = {
  see: "See", eat: "Eat and drink", fun: "Fun", indoor: "Indoor", outdoor: "Outdoor", mixed: "Both", free: "Free", paid: "Paid", unknown: "Not sure",
};

export function PartnerPlaceFields({ locale, localization, place }: Readonly<{
  locale: Locale;
  localization?: PlaceLocalizationRow;
  place?: Omit<PlaceRow, "tags">;
}>) {
  const info = place?.practicalInfo;
  const options = (values: readonly string[], mixed = "Both") => values.map((value) => <option key={value} value={value}>{value === "mixed" ? mixed : LABELS[value]}</option>);
  return <>
    {place ? <input name="expectedUpdatedAt" type="hidden" value={place.updatedAt.toISOString()} /> : null}
    <input name="locale" type="hidden" value={locale} />
    <PortalField label="Name"><input className={portalInputClass} defaultValue={localization?.name} maxLength={200} name="name" required /></PortalField>
    <PortalField hint="One or two sentences for the place card, at least 40 characters." label="Short description">
      <textarea className={`${portalInputClass} min-h-20`} defaultValue={localization?.shortDescription ?? ""} maxLength={1000} name="shortDescription" required />
    </PortalField>
    <PortalField hint="What travelers read on the place page, at least 150 characters." label="Full description">
      <textarea className={`${portalInputClass} min-h-40`} defaultValue={localization?.description ?? ""} maxLength={20000} name="description" />
    </PortalField>
    <PortalField label="Story (optional)">
      <textarea className={`${portalInputClass} min-h-24`} defaultValue={localization?.story ?? ""} maxLength={20000} name="story" />
    </PortalField>
    <div className="grid gap-5 sm:grid-cols-2">
      <PortalField label="Category"><select className={portalInputClass} defaultValue={place?.category ?? "see"} name="category">{options(PLACE_CATEGORIES)}</select></PortalField>
      <PortalField label="Visit length in minutes"><input className={portalInputClass} defaultValue={place?.durationMinutes} min={1} name="durationMinutes" required type="number" /></PortalField>
      <PortalField label="Indoor or outdoor"><select className={portalInputClass} defaultValue={place?.environment ?? "indoor"} name="environment">{options(PLACE_ENVIRONMENTS)}</select></PortalField>
      <PortalField label="Admission"><select className={portalInputClass} defaultValue={place?.pricing ?? "paid"} name="pricing">{options(PLACE_PRICING, "Partly free")}</select></PortalField>
    </div>
    <PortalField hint="Copy it from a map app: press and hold the entrance, then copy the two numbers. Example: 53.8662, 10.6797" label="Location">
      <input autoComplete="off" className={portalInputClass} defaultValue={place ? `${place.latitude}, ${place.longitude}` : undefined} name="coordinates" required />
    </PortalField>
    <fieldset className="grid gap-5 rounded-xl border border-border p-4 sm:grid-cols-2">
      <legend className="px-1 text-sm font-bold">Practical details (optional)</legend>
      <PortalField label="Address"><input autoComplete="off" className={portalInputClass} defaultValue={info?.address} maxLength={300} name="address" /></PortalField>
      <PortalField label="Phone"><input autoComplete="off" className={portalInputClass} defaultValue={info?.phone} maxLength={30} name="phone" type="tel" /></PortalField>
      <PortalField label="Website"><input className={portalInputClass} defaultValue={info?.website} maxLength={500} name="website" placeholder="https://" type="url" /></PortalField>
      <PortalField label="Admission price"><input className={portalInputClass} defaultValue={info?.admissionPrice} name="admissionPrice" /></PortalField>
      <PortalField label="Opening hours (one line per day or range)">
        <textarea className={`${portalInputClass} min-h-24 font-mono`} defaultValue={formatOpeningHours(info?.openingHours)} name="openingHours" placeholder={"Mon-Fri 10:00-18:00\nSat 10:00-13:00"} />
      </PortalField>
      <PortalField label="Opening hours note"><input className={portalInputClass} defaultValue={info?.openingHoursNote} maxLength={500} name="openingHoursNote" /></PortalField>
    </fieldset>
  </>;
}
