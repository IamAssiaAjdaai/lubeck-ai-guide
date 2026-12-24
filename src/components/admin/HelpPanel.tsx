import { BookOpen } from "lucide-react";
import Link from "next/link";

import {
  MIN_IMAGE_HEIGHT,
  MIN_IMAGE_WIDTH,
  MIN_PLACE_DESCRIPTION,
  MIN_SHORT_DESCRIPTION,
  MIN_TOUR_DESCRIPTION,
} from "@/lib/admin/content/checklist";

const STEPS = [
  ["City", "Add the city, its languages and a cover image.", "/admin/cities"],
  ["Places", "Write each place, attach approved images and link a source.", "/admin/places"],
  ["Walks", "Pick places in order; the builder estimates distance and time.", "/admin/tours"],
  ["Review", "Send for review; a reviewer approves and publishes.", "/admin/publishing"],
] as const;

/** "How CITYWALK Admin works" (#517). Rules come from the pre-publish checklist (#513). */
export function HelpPanel({ defaultOpen = false }: Readonly<{ defaultOpen?: boolean }>) {
  return (
    <details className="group rounded-2xl border border-border bg-white p-5" open={defaultOpen}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 [&::-webkit-details-marker]:hidden">
        <BookOpen aria-hidden="true" className="text-primary" size={20} />
        <span className="flex-1">
          <span className="block font-extrabold">How CITYWALK Admin works</span>
          <span className="block text-sm text-text-secondary">Steps, quality rules and how content reaches the app</span>
        </span>
        <span aria-hidden="true" className="text-sm font-semibold text-primary group-open:hidden">Show</span>
        <span aria-hidden="true" className="hidden text-sm font-semibold text-primary group-open:inline">Hide</span>
      </summary>

      <div className="mt-5 grid gap-6 lg:grid-cols-3">
        <section>
          <h3 className="text-sm font-bold">How content reaches travelers</h3>
          <p className="mt-2 text-sm leading-relaxed text-text-secondary">
            Travelers use the iOS and Android apps. They only ever see <strong>published</strong> content: drafts, items in review and
            archived items stay in Admin. Publishing does not make a text a trusted AI source; that is reviewed separately.
          </p>
        </section>
        <section>
          <h3 className="text-sm font-bold">Step by step</h3>
          <ol className="mt-2 space-y-2">
            {STEPS.map(([title, text, href], index) => (
              <li className="flex gap-3 text-sm" key={title}>
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-bold text-primary">{index + 1}</span>
                <span><Link className="font-semibold text-primary hover:underline" href={href}>{title}</Link> — <span className="text-text-secondary">{text}</span></span>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h3 className="text-sm font-bold">Quality rules before review</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-text-secondary">
            <li>Place name and short description ({MIN_SHORT_DESCRIPTION}+ characters) in every language you add.</li>
            <li>A full place description of {MIN_PLACE_DESCRIPTION}+ characters in at least one language.</li>
            <li>At least one approved image; landscape about 4:3, {MIN_IMAGE_WIDTH}×{MIN_IMAGE_HEIGHT} or larger is recommended.</li>
            <li>Author, credit and licence verified for every image.</li>
            <li>At least one source for factual text.</li>
            <li>Walks: a description of {MIN_TOUR_DESCRIPTION}+ characters and at least 2 stops.</li>
            <li>Audio is per language: never use English audio for another language.</li>
          </ul>
        </section>
      </div>
    </details>
  );
}
