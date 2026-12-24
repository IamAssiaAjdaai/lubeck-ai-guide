import type { ReactNode } from "react";

import type { PartnerRow } from "@/db/schema";
import { formatOpeningHours } from "@/lib/content/practicalInfo";
import { PARTNER_TYPES } from "@/lib/partners/types";

const inputClass = "min-h-11 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm font-normal outline-none focus:border-primary focus:ring-2 focus:ring-blue-100";

export function PartnerFields({ cities, logoOptions, partner }: Readonly<{
  cities: readonly Readonly<{ id: number; name: string }>[];
  logoOptions?: readonly Readonly<{ id: number; filename: string }>[];
  partner?: PartnerRow;
}>) {
  const contact = partner?.contact;
  return <>
    {partner ? <>
      <input name="expectedUpdatedAt" type="hidden" value={partner.updatedAt.toISOString()} />
      <input name="cityId" type="hidden" value={partner.cityId} />
    </> : (
      <Field label="City">
        <select className={inputClass} defaultValue={cities.length === 1 ? cities[0]!.id : ""} name="cityId" required>
          <option disabled value="">Choose a city</option>
          {cities.map((city) => <option key={city.id} value={city.id}>{city.name}</option>)}
        </select>
      </Field>
    )}
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Partner name">
        <input autoComplete="off" className={inputClass} defaultValue={partner?.name} maxLength={120} name="name" required />
      </Field>
      <Field label="Type">
        <select className={inputClass} defaultValue={partner?.type ?? "museum"} name="type">
          {PARTNER_TYPES.map((type) => <option key={type} value={type}>{type[0]!.toUpperCase() + type.slice(1)}</option>)}
        </select>
      </Field>
    </div>
    <Field label="Slug">
      <input className={inputClass} defaultValue={partner?.slug} maxLength={100} name="slug" pattern="[a-z0-9]+(?:-[a-z0-9]+)*" readOnly={Boolean(partner?.publishedProfile)} required />
    </Field>
    {partner ? (
      <Field label="Logo">
        <select className={inputClass} defaultValue={partner.logoMediaAssetId ?? ""} name="logoMediaAssetId">
          <option value="">No logo</option>
          {logoOptions?.map((asset) => <option key={asset.id} value={asset.id}>{asset.filename}</option>)}
        </select>
        <span className="text-xs font-normal text-text-secondary">Upload the logo in Media first. It appears here once it is approved and public. Record its usage rights there too.</span>
      </Field>
    ) : null}
    <fieldset className="grid gap-5 rounded-xl border border-border p-4 sm:grid-cols-2">
      <legend className="px-1 text-sm font-bold">Contact and hours (optional)</legend>
      <Field label="Address"><input autoComplete="off" className={inputClass} defaultValue={contact?.address} maxLength={300} name="address" /></Field>
      <Field label="Phone"><input autoComplete="off" className={inputClass} defaultValue={contact?.phone} maxLength={30} name="phone" type="tel" /></Field>
      <Field label="Website"><input className={inputClass} defaultValue={contact?.website} maxLength={500} name="website" placeholder="https://" type="url" /></Field>
      <Field label="Opening hours note"><input className={inputClass} defaultValue={contact?.openingHoursNote} maxLength={500} name="openingHoursNote" placeholder="Closed on public holidays" /></Field>
      <Field label="Opening hours (one line per day or range)">
        <textarea className={`${inputClass} min-h-24 font-mono text-sm`} defaultValue={formatOpeningHours(contact?.openingHours)} name="openingHours" placeholder={"Mon-Fri 10:00-18:00\nSat 10:00-13:00, 14:00-17:00"} />
      </Field>
    </fieldset>
  </>;
}

function Field({ children, label }: Readonly<{ children: ReactNode; label: string }>) {
  return <label className="grid content-start gap-2 text-sm font-semibold">{label}{children}</label>;
}
