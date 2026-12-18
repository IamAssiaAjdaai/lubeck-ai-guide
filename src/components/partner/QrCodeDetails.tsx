import type { ContentQrCode } from "@/lib/partners/qrCodes.server";

export function QrCodeDetails({ code, kind, name }: Readonly<{ code: ContentQrCode | undefined; kind: "place" | "tour"; name: string }>) {
  if (!code) return null;
  const image = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(code.svg)}`;
  return <details className="w-full">
    <summary aria-label={`QR code for ${name}`} className="inline-flex min-h-11 cursor-pointer items-center font-bold text-primary underline underline-offset-4">QR code</summary>
    <div className="mt-2 flex flex-wrap items-center gap-4">
      {/* eslint-disable-next-line @next/next/no-img-element -- generated SVG, nothing to optimize */}
      <img alt={`QR code that opens ${name} in the CITYWALK app`} className="h-40 w-40 rounded-xl border border-border bg-white" src={image} />
      <div className="min-w-0 flex-1">
        <a className="button-secondary min-h-11 px-4" download={code.fileName} href={image}>Download for print</a>
        <p className="mt-3 text-xs text-text-secondary">Scan it with a phone before you print it. It opens in the app. {kind === "place" ? "Without the app, it opens a web page where visitors can listen right away." : "Without the app, it opens a web page about getting CITYWALK."}</p>
        <p className="mt-2 text-xs break-all text-text-secondary">{code.url}</p>
      </div>
    </div>
  </details>;
}
