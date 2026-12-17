import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";

import { loadPhonePreview } from "@/lib/admin/preview/phonePreview.server";

export const metadata: Metadata = {
  title: "CITYWALK draft preview",
  robots: { index: false, follow: false, noarchive: true, nocache: true },
  referrer: "no-referrer",
};

const KIND_LABEL = { place: "Place", tour: "Walk", city: "City" } as const;

/** Phone preview of one draft, reached only through a signed, 15-minute link (#516). */
export default async function PhonePreviewPage({ params }: PageProps<"/preview/[token]">) {
  await connection();
  await headers();
  const { token } = await params;
  const preview = await loadPhonePreview(token);

  if (!preview) {
    return (
      <main className="mx-auto max-w-md px-5 py-16 text-center">
        <h1 className="text-xl font-bold">This preview link has expired</h1>
        <p className="mt-3 text-text-secondary">Preview links work for 15 minutes. Open the record in CITYWALK Admin and scan a new code.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-5 pb-16 pt-4">
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900" role="status">
        Draft preview — not visible to travelers ({preview.status.replace("_", " ")})
      </div>
      <p className="mt-6 text-[11px] font-bold uppercase tracking-[0.16em] text-text-secondary">
        CITYWALK · {preview.cityName ?? "City"} · {KIND_LABEL[preview.kind]}
      </p>
      <h1 className="mt-2 text-3xl font-bold leading-tight">{preview.title}</h1>
      {preview.shortDescription ? <p className="mt-3 text-lg text-text-secondary">{preview.shortDescription}</p> : null}
      {preview.stops.length ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold">{preview.stops.length} stops</h2>
          <ol className="mt-3 space-y-2">
            {preview.stops.map((name, index) => (
              <li className="flex items-center gap-3 rounded-xl bg-slate-50 p-3" key={`${index}-${name}`}>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white text-xs font-bold">{index + 1}</span>
                <span className="font-semibold">{name}</span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      {preview.sections.map(({ heading, body }) => (
        <section className="mt-8" key={heading}>
          <h2 className="text-lg font-bold">{heading}</h2>
          <p className="mt-2 whitespace-pre-line leading-relaxed">{body}</p>
        </section>
      ))}
    </main>
  );
}
