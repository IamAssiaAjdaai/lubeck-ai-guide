import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const chrome = readFileSync(new URL("../src/components/NativeChrome.tsx", import.meta.url), "utf8");

// The bottom bar floats as a rounded pill while keeping the same five tabs.
describe("floating bottom bar", () => {
  it("lifts the bar off the screen edge as a rounded pill with a shadow", () => {
    const bar = chrome.slice(chrome.indexOf("  navigation: {"), chrome.indexOf("  tab: {"));
    expect(bar).toContain("borderRadius: 34");
    expect(bar).toContain("shadowOpacity");
    expect(bar).toContain("elevation");
    expect(bar).not.toContain("borderTopWidth");
  });
  it("marks the selected tab with a soft pill and keeps the accessibility state", () => {
    expect(chrome).toContain("tabActive: { backgroundColor: colors.primarySoft }");
    expect(chrome).toContain("active === item.key && styles.tabActive");
    expect(chrome).toContain("accessibilityState={{ selected: active === item.key }}");
  });
  it("keeps all five tabs", () => {
    for (const key of ["home", "map", "guide", "saved", "profile"]) expect(chrome).toContain(`key: "${key}"`);
  });
});
