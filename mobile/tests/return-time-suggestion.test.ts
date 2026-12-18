import { describe, expect, it, vi } from "vitest";
vi.mock("@expo/ui/swift-ui", () => ({ Host: () => null, DatePicker: () => null }));
vi.mock("react-native", () => ({ Modal: () => null, Platform: { OS: "ios" }, StyleSheet: { create: (s: unknown) => s }, View: () => null }));
vi.mock("../src/components/ui", () => ({ AppText: () => null, PressableSurface: () => null }));
vi.mock("../src/components/NativeIcon", () => ({ NativeIcon: () => null }));
vi.mock("../src/components/WalkControls", () => ({ WalkInput: () => null }));
vi.mock("../src/localization/LocaleProvider", () => ({ useNativeLocale: () => ({ locale: "en" }) }));
import { deadlineForToday } from "@citywalk/traveler-core/walkPlanner";
import { suggestedReturnTime } from "../src/components/ReturnByTimePicker";

const clock = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

describe("[C4] suggested return time", () => {
  it("opens on now + the selected duration, rounded up to 5 minutes", () => {
    const now = new Date(2026, 11, 18, 10, 2, 30);
    expect(clock(suggestedReturnTime(now, 120))).toBe("12:05");
    expect(clock(suggestedReturnTime(now, 60))).toBe("11:05");
    expect(clock(suggestedReturnTime(new Date(2026, 11, 18, 10, 55), 60))).toBe("11:55");
  });

  it("accepting the suggestion is always a valid future return time today", () => {
    for (const minutes of [30, 60, 90, 120, 180, 240]) {
      for (const hour of [6, 9, 12, 15, 18]) {
        const now = new Date(2026, 11, 18, hour, 17);
        const deadline = deadlineForToday(clock(suggestedReturnTime(now, minutes)), now);
        expect(deadline).toBeDefined();
        expect(deadline!).toBeGreaterThanOrEqual(now.getTime() + minutes * 60_000);
      }
    }
  });

  it("never suggests a time past midnight, which would be read as already passed", () => {
    const now = new Date(2026, 11, 18, 22, 30);
    expect(clock(suggestedReturnTime(now, 120))).toBe("23:59");
    expect(deadlineForToday("23:59", now)).toBeDefined();
  });
});
