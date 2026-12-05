import { describe, expect, it } from "vitest";
import { getCoverageState, getValidUntil } from "./coverage";

const enrollment = {
  enrolledOn: "2026-12-04",
  validUntil: getValidUntil("2026-12-04"),
};

describe("insurance coverage dates", () => {
  it("covers enrollment through the inclusive six-month date", () => {
    expect(enrollment.validUntil).toBe("2027-06-04");
    expect(getCoverageState(enrollment, "2026-12-03").status).toBe("Upcoming");
    expect(getCoverageState(enrollment, "2026-12-04").status).toBe("Active");
    expect(getCoverageState(enrollment, "2027-06-04").status).toBe("Active");
    expect(getCoverageState(enrollment, "2027-06-05")).toEqual({
      status: "Expired",
      showRenewalReminder: false,
    });
  });

  it.each([
    ["2026-08-31", "2027-02-28"],
    ["2027-08-31", "2028-02-29"],
  ])("clamps %s to the last day of the target month", (start, expected) => {
    expect(getValidUntil(start)).toBe(expected);
  });

  it("flags active coverage at 59 days and leaves the reminder off at 60 days", () => {
    expect(getCoverageState(enrollment, "2027-04-05").showRenewalReminder).toBe(
      false,
    );
    expect(getCoverageState(enrollment, "2027-04-06").showRenewalReminder).toBe(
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
    expect(previousTerm.validUntil).toBe("2027-06-04");
    expect(renewedTerm.validUntil).toBe("2027-11-20");
    expect(getCoverageState(renewedTerm, renewalDate)).toEqual({
      status: "Active",
      showRenewalReminder: false,
    });
  });
});
