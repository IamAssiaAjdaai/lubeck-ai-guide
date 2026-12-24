import { createHash } from "node:crypto";

import { formatMessage, t } from "@citywalk/i18n";

import { getDirection } from "@/lib/i18n";
import { LISTEN_SCRIPT } from "@/lib/listen/listenScript";
import { legalLinkLabel, legalPagePath } from "@/lib/legalPages";
import { languageLabel, type ListenStop } from "@/lib/listen/listenStop";
import { buildNativeAppHandoffPath } from "@/lib/nativeAppHandoff";

/**
 * Plain HTML on purpose (#493): visitors open it on a slow mobile network, and
 * a regular page of this app needs more than 400 KB before it can play audio.
 */
const STYLE = `
*{box-sizing:border-box}[hidden]{display:none!important}
body{margin:0;background:#f6f9fc;color:#082a5e;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}
main{max-width:34rem;margin:0 auto;padding:1.25rem 1.25rem 3rem}
.brand{display:flex;align-items:center;gap:.75rem;min-height:3.5rem}
.brand img{width:3.5rem;height:3.5rem;object-fit:contain;border-radius:.75rem;background:#fff}
.brand p{margin:0;font-weight:700;overflow-wrap:anywhere}
small{display:block;color:#61748c;font-weight:400;font-size:.8rem}
h1{font-size:clamp(1.75rem,8vw,2.5rem);line-height:1.1;margin:1.5rem 0 .75rem;overflow-wrap:anywhere}
.lead{margin:0;color:#4a5f78}
.card{margin-top:1.5rem;padding:1.25rem;background:#fff;border:1px solid #d9e4ef;border-radius:1.25rem}
audio{width:100%}
.row{display:flex;align-items:center;justify-content:center;gap:1rem;direction:ltr}
button,.langs a,.langs span,.app{font:inherit;font-weight:700;min-height:3rem;border-radius:1.5rem;border:1px solid #c5d5e6;background:#fff;color:#082a5e;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;padding:0 1rem;cursor:pointer}
#back,#forward{min-width:4rem}
#play{width:5rem;height:5rem;border-radius:50%;border:0;background:#0967c8;padding:0}
#play svg{width:2rem;height:2rem;fill:#fff}
#play[data-playing=true] .on,#play:not([data-playing=true]) .off{display:none}
#seek{width:100%;height:2.75rem;margin:.75rem 0 0;accent-color:#0967c8}
.meta{display:flex;align-items:center;justify-content:space-between;font-variant-numeric:tabular-nums}
#status{margin:.5rem 0 0;min-height:1.5rem;color:#4a5f78;text-align:center}
.langs{margin-top:1.5rem}.langs h2{font-size:.9rem;margin:0 0 .5rem}
.langs div{display:flex;flex-wrap:wrap;gap:.5rem}
.langs [aria-current]{background:#082a5e;border-color:#082a5e;color:#fff;cursor:default}
.app{width:100%;margin-top:1.5rem;background:#082a5e;border-color:#082a5e;color:#fff;text-align:center}
.legal{display:flex;flex-wrap:wrap;justify-content:center;gap:0 1.5rem;margin-top:1.5rem}.legal a{display:inline-flex;align-items:center;min-height:2.75rem;color:#4a5f78;font-size:.9rem}
:focus-visible{outline:3px solid #0967c8;outline-offset:3px}`;

const hash = (value: string) => `'sha256-${createHash("sha256").update(value).digest("base64")}'`;

export const LISTEN_HEADERS: Readonly<Record<string, string>> = {
  "Content-Type": "text/html; charset=utf-8",
  // The language depends on the phone, and an ended partnership must disappear at once.
  "Cache-Control": "private, no-store",
  "Content-Security-Policy": [
    "default-src 'none'", `script-src ${hash(LISTEN_SCRIPT)}`, `style-src ${hash(STYLE)}`,
    "img-src 'self' https:", "media-src 'self' https:", "connect-src 'self'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
  ].join("; "),
  "Referrer-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

export function renderListenPage(stop: ListenStop, options: Readonly<{ showLogo: boolean }>): string {
  const { audio, locale, partner } = stop;
  const e = escapeHtml;
  const label = (key: Parameters<typeof t>[1]) => e(t(locale, key));
  // Not "qr": the page already counted this scan, so the app must not count it again.
  const appPath = `${buildNativeAppHandoffPath({
    citySlug: stop.citySlug, marketingSlug: stop.tourSlug ?? stop.placeSlug,
    intent: stop.tourSlug ? "tour" : "place", attribution: { source: "qr_web" },
  })}&app=1`;
  const legalLocale = locale === "de" ? "de" : "en";
  const logo = options.showLogo ? partner.logo : undefined;
  const credit = logo?.attribution ? [logo.attribution.text, logo.attribution.creator].filter(Boolean).join(" · ") : "";
  const speed = e(formatMessage(t(locale, "place.audioSpeed"), { speed: "1×" }));

  return document(stop.title, locale, `
<body data-city="${e(stop.citySlug)}" data-place="${e(stop.placeSlug)}" data-locale="${e(locale)}">
<main>
<header class="brand">${logo ? `<img src="${e(logo.url)}" alt="">` : ""}<p>${e(partner.name)}<small>CITYWALK · ${label("place.audioGuide")}</small>${credit ? `<small>${e(credit)}</small>` : ""}</p></header>
<div lang="${e(stop.textLocale)}" dir="${getDirection(stop.textLocale)}"><h1>${e(stop.title)}</h1>
${stop.shortDescription ? `<p class="lead">${e(stop.shortDescription)}</p>` : ""}</div>
${audio ? `<section class="card" aria-label="${label("place.audioGuide")}">
<audio controls preload="none" src="${e(audio.url)}"${audio.durationSeconds ? ` data-duration="${Number(audio.durationSeconds)}"` : ""}></audio>
<div id="player" hidden>
<div class="row"><button id="back" type="button" aria-label="${label("place.skipBackAudio")}">−15</button>
<button id="play" type="button" aria-label="${label("place.playAudio")}"><svg class="on" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg><svg class="off" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg></button>
<button id="forward" type="button" aria-label="${label("place.skipForwardAudio")}">+15</button></div>
<div dir="ltr"><input id="seek" type="range" min="0" step="1" value="0" aria-label="${label("place.audioPosition")}">
<div class="meta"><span id="time"></span><button id="speed" type="button" aria-label="${speed}">1×</button></div></div>
<p id="status" role="status" data-play="${label("place.playAudio")}" data-pause="${label("place.pauseAudio")}" data-loading="${label("place.loadingAudio")}" data-error="${label("place.audioUnavailable")}" data-speed="${label("place.audioSpeed")}"></p>
</div></section>` : `<p class="card">${label("listen.noAudio")}</p>`}
${stop.audioLocales.length > 1 ? `<nav class="langs" aria-labelledby="langs"><h2 id="langs">${label("listen.audioLanguage")}</h2><div>${stop.audioLocales.map((code) =>
    code === locale
      ? `<span aria-current="true" lang="${code}">${e(languageLabel(code))}</span>`
      : `<a href="?lang=${code}" lang="${code}" hreflang="${code}">${e(languageLabel(code))}</a>`).join("")}</div></nav>` : ""}
<a class="app" href="${e(appPath)}">${label(stop.tourSlug ? "listen.fullTour" : "listen.moreInApp")}</a>
<footer class="legal"><a href="${legalPagePath("privacy", legalLocale)}">${legalLinkLabel(label("legal.privacy"), legalLocale)}</a><a href="${legalPagePath("imprint", legalLocale)}">${legalLinkLabel(label("legal.imprint"), legalLocale)}</a></footer>
</main>
<script>${LISTEN_SCRIPT}</script>
</body>`);
}

export function renderListenMessage(title: string, text: string): string {
  return document(title, "en", `\n<body><main><h1>${escapeHtml(title)}</h1><p class="lead">${escapeHtml(text)}</p><a class="app" href="/">CITYWALK</a></main></body>`);
}

function document(title: string, locale: ListenStop["locale"], body: string): string {
  return `<!doctype html>
<html lang="${escapeHtml(locale)}" dir="${getDirection(locale)}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} | CITYWALK</title><link rel="icon" href="/icon.svg"><style>${STYLE}</style></head>${body}
</html>`;
}
