import { describe, expect, it } from "vitest";
import { getCoverageState, getValidUntil } from "./coverage";

const enrollment = {
  enrolledOn: "2026-12-04",
  validUntil: getValidUntil("2026-12-04"),
};

describe("insurance coverage dates", () => {
  it.each([
    ["2026-07-22", "2027-01-18"],
    ["2026-07-23", "2027-01-19"],
    ["2026-12-01", "2027-05-30"],
    ["2027-09-01", "2028-02-28"],
    ["", ""],
    ["2027-02-30", ""],
    ["9999-12-31", ""],
  ])("uses a 180-day expiry for %s", (start, end) => {
    expect(getValidUntil(start)).toBe(end);
  });

  it("covers enrollment through the inclusive 180-day expiry", () => {
    expect(enrollment.validUntil).toBe("2027-06-02");
    expect(getCoverageState(enrollment, "2026-12-03").status).toBe("Upcoming");
    expect(getCoverageState(enrollment, "2026-12-04").status).toBe("Active");
    expect(getCoverageState(enrollment, "2027-06-02").status).toBe("Active");
    expect(getCoverageState(enrollment, "2027-06-03")).toEqual({
      status: "Expired",
      showRenewalReminder: false,
    });
  });

  it.each([
    ["2026-08-31", "2027-02-27"],
    ["2027-08-31", "2028-02-27"],
  ])("adds 180 days across February for %s", (start, expected) => {
    expect(getValidUntil(start)).toBe(expected);
  });

  it("flags active coverage at 59 days and leaves the reminder off at 60 days", () => {
    expect(getCoverageState(enrollment, "2027-04-03").showRenewalReminder).toBe(
      false,
    );
    expect(getCoverageState(enrollment, "2027-04-04").showRenewalReminder).toBe(
      true,
    );
  });

  it("starts the new term on the renewal date and clears the suspended term's reminder", () => {
    const renewalDate = "2027-05-20";
    const previousTerm = { ...enrollment, suspendedOn: renewalDate };
    const renewedTerm = {
      enrolledOn: renewalDate,
      validUntil: getValidUntil(renewalDate),
    };

    expect(
      getCoverageState(previousTerm, "2027-05-19").showRenewalReminder,
    ).toBe(true);
    expect(getCoverageState(previousTerm, renewalDate)).toEqual({
      status: "Suspended",
      showRenewalReminder: false,
    });
    expect(previousTerm.validUntil).toBe("2027-06-02");
    expect(renewedTerm.validUntil).toBe("2027-11-16");
    expect(getCoverageState(renewedTerm, renewalDate)).toEqual({
      status: "Active",
      showRenewalReminder: false,
    });
  });
});
