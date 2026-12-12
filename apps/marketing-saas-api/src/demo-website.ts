import type { WebsiteNetwork } from "./intake/network.server";
const testPages: Record<string, string> = {
  "glanz.example": "<title>Glanz Reinigung · synthetische Demo</title><h1>Glanz Reinigung</h1><p>Wir reinigen Büros in Düsseldorf.</p><p>Wir bieten Fensterreinigung an.</p>",
  "nordstich.example": "<title>Nordstich · fiktiver Testbetrieb</title><p>Wir bieten Änderungsarbeiten für Jacken an.</p><p>Eine Anfrage beginnt bei uns per E-Mail.</p><p>Bitte halte für die Anfrage die gewünschte Änderung bereit.</p>",
  "radpunkt.example": "<title>Radpunkt · fiktiver Testbetrieb</title><p>Wir reparieren Fahrräder.</p>",
};
export function isDemoWebsite(url: string) {
  return /^https:\/\/(?:glanz|nordstich|radpunkt)\.example\/?$/.test(url);
}

/** The local test pages pass through the same extractor and fact review. */
export const demoWebsite: WebsiteNetwork = {
  async resolve() {
    return [{ address: "93.184.216.34", family: 4 }];
  },
  async get(url) {
    return url.pathname === "/robots.txt"
      ? { status: 404, headers: {}, body: "" }
      : {
          status: 200,
          headers: { "content-type": "text/html" },
          body: testPages[url.hostname],
        };
  },
};
