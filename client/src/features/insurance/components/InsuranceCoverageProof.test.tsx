import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { InsuranceCoverageProofButton } from "./InsuranceCoverageProof";

const term = {
  enrolledOn: "2026-12-04",
  validUntil: "2027-06-04",
  suspendedOn: "2027-05-20",
};

describe("Insurance coverage proof", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens a historical proof and prints only when the proof's print button is pressed", () => {
    const proof = document.implementation.createHTMLDocument();
    const print = vi.fn();
    const popup = { document: proof, print, opener: window };
    vi.spyOn(window, "open").mockReturnValue(popup as unknown as Window);
    const borrowerName = '<img src="x" onerror="alert(1)">';
    const membershipNumber = "<b>INS-2026-25</b>";

    render(
      <InsuranceCoverageProofButton
        borrowerName={borrowerName}
        membershipNumber={membershipNumber}
        term={term}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /view proof/i }));

    expect(popup.opener).toBeNull();
    expect(print).not.toHaveBeenCalled();
    expect(proof.querySelectorAll("img, b")).toHaveLength(0);
    expect(
      Array.from(proof.querySelectorAll("dt, dd"), (item) => item.textContent),
    ).toEqual([
      "Borrower",
      borrowerName,
      "Membership number",
      membershipNumber,
      "Enrollment date",
      "2026-12-04",
      "Valid until",
      "2027-06-04",
      "Suspension date",
      "2027-05-20",
    ]);
    const printButton = proof.querySelector("button");
    expect(printButton?.textContent).toBe("Print or save PDF");
    printButton?.click();
    expect(print).toHaveBeenCalledOnce();
  });

  it("explains how to retry when the browser blocks the proof tab", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    render(
      <InsuranceCoverageProofButton
        borrowerName="Fictional Borrower"
        membershipNumber="INS-2026-25"
        term={{ ...term, suspendedOn: null }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /view proof/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(/allow pop-ups/i);
  });
});
