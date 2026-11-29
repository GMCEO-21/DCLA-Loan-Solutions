import { afterEach, describe, expect, it, vi } from "vitest";
import { isChristmasSeason } from "./season";

const manila = (isoDate: string, time = "12:00:00") =>
  new Date(`${isoDate}T${time}+08:00`);

describe("isChristmasSeason", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is off on November 30", () => {
    vi.stubEnv("VITE_FORCE_CHRISTMAS", "");
    expect(isChristmasSeason(manila("2026-11-30"))).toBe(false);
    expect(isChristmasSeason(manila("2026-11-30", "23:59:59"))).toBe(false);
  });

  it("starts on December 1 in Manila time", () => {
    vi.stubEnv("VITE_FORCE_CHRISTMAS", "");
    expect(isChristmasSeason(manila("2026-12-01", "00:00:00"))).toBe(true);
    // 16:30 UTC on Nov 30 is already Dec 1 in Manila.
    expect(isChristmasSeason(new Date("2026-11-30T16:30:00Z"))).toBe(true);
  });

  it("includes January 6 and ends on January 7", () => {
    vi.stubEnv("VITE_FORCE_CHRISTMAS", "");
    expect(isChristmasSeason(manila("2027-01-06", "23:59:59"))).toBe(true);
    expect(isChristmasSeason(manila("2027-01-07", "00:00:00"))).toBe(false);
  });

  it("can be forced on or off with VITE_FORCE_CHRISTMAS", () => {
    vi.stubEnv("VITE_FORCE_CHRISTMAS", "on");
    expect(isChristmasSeason(manila("2026-07-15"))).toBe(true);

    vi.stubEnv("VITE_FORCE_CHRISTMAS", "off");
    expect(isChristmasSeason(manila("2026-12-25"))).toBe(false);
  });
});
