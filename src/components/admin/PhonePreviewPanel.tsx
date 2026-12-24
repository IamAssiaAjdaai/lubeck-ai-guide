import { Smartphone } from "lucide-react";

import type { PreviewEntity } from "@/lib/admin/preview/previewToken";
import { issuePhonePreview } from "@/lib/admin/preview/phonePreview.server";

/** "Preview on phone": a QR code for a signed, 15-minute, single-record link (#516). */
export async function PhonePreviewPanel({ entity, id }: Readonly<{ entity: PreviewEntity; id: number }>) {
  let preview: Awaited<ReturnType<typeof issuePhonePreview>> | null = null;
  try {
    preview = await issuePhonePreview(entity, id);
  } catch {
    preview = null;
  }
  return (
    <details className="mt-5 rounded-2xl border border-border p-4">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-semibold">
        <Smartphone aria-hidden="true" size={18} /> Preview on phone
      </summary>
      {preview ? (
        <div className="mt-3 flex flex-col items-start gap-4 sm:flex-row">
          <div
            aria-label="QR code that opens this draft on your phone"
            className="size-44 shrink-0 rounded-xl border border-border bg-white p-2 [&>svg]:size-full"
            dangerouslySetInnerHTML={{ __html: preview.svg }}
            role="img"
          />
          <div className="min-w-0 text-sm">
            <p>Scan with your phone camera to see this draft as travelers would.</p>
            <p className="mt-2 text-text-secondary">
              The link works for {preview.expiresInMinutes} minutes and only for this record. Reload this page for a new code. Don&apos;t share it outside the team.
            </p>
            <a className="mt-3 inline-block break-all font-semibold text-primary hover:underline" href={preview.url} rel="noreferrer" target="_blank">
              Open preview link
            </a>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-sm text-text-secondary">Phone preview is not available right now.</p>
      )}
    </details>
  );
}
