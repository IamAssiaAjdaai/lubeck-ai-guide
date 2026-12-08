import { describe, expect, it } from "vitest";

import { adminPlaceName } from "./adminPlaceName";

describe("administrative place labels", () => {
  it("uses the original Lübeck name even when another translation is first", () => {
    expect(adminPlaceName({ slug: "holstentor", localizations: [
      { locale: "ar", name: "بوابة هولشتن" },
      { locale: "de", name: "German draft name" },
      { locale: "en", name: "Holsten Gate" },
    ] }, "lubeck")).toBe("Holstentor");
  });

  it("falls back to German, then English, then the stable slug", () => {
    const localizations = [
      { locale: "fr", name: "French" },
      { locale: "en", name: "English" },
      { locale: "de", name: "German" },
    ];
    expect(adminPlaceName({ slug: "new-place", localizations }, "lubeck")).toBe("German");
    expect(adminPlaceName({ slug: "new-place", localizations: localizations.slice(0, 2) }, "lubeck")).toBe("English");
    expect(adminPlaceName({ slug: "new-place", localizations: localizations.slice(0, 1) }, "lubeck")).toBe("new-place");
    expect(adminPlaceName({ slug: "holstentor", localizations }, "different-city")).toBe("German");
  });
});
