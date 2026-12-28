import { describe, expect, it } from "vitest";

import exploreSource from "../src/app/city/[citySlug]/explore.tsx?raw";
import chromeSource from "../src/components/NativeChrome.tsx?raw";
import tabNavigationSource from "../src/lib/tabNavigation.tsx?raw";

describe("Explore P1 presentation", () => {
  it("routes the Explore tab to the dedicated city Explore root", () => {
    expect(chromeSource).toContain('pathname: "/city/[citySlug]/explore"');
    expect(chromeSource).toContain("`/city/${selectedCity}/explore`");
    expect(tabNavigationSource).toContain('/^\\/city\\/[^/]+\\/explore$/');
    expect(tabNavigationSource).toContain('route.name === "city/[citySlug]/explore"');
  });

  it("reuses the approved premium header on the virtualized Explore surface", () => {
    expect(exploreSource).toContain("<VirtualizedScreen");
    expect(exploreSource).toContain('brandVariant="city-hub"');
  });

  it("keeps Explore dense and routes search into the dedicated Search flow", () => {
    expect(exploreSource).toContain('pathname: "/city/[citySlug]/search"');
    expect(exploreSource).toContain('variant="chips"');
    expect(exploreSource).not.toContain('variant="segment"');
    expect(exploreSource).toContain("<NativeCityMap");
    expect(exploreSource).toContain("<WalkMembershipControl");
    expect(exploreSource).toContain("discoveryCard");
    expect(exploreSource).toContain("toggleSavedPlace");
  });
});
