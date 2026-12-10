import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InsuranceCoverageProofButton } from "./InsuranceCoverageProof";
import { generateInsuranceCoverageProofPdf } from "./insuranceCoverageProofPdf";

vi.mock("./insuranceCoverageProofPdf", () => ({
  generateInsuranceCoverageProofPdf: vi.fn(),
}));

const term = {
  enrolledOn: "2026-12-04",
  validUntil: "2027-06-04",
  suspendedOn: "2027-05-20",
};
const pdf = new Blob(["PDF"], { type: "application/pdf" });
const pdfUrl = "blob:http://localhost/coverage-proof";
const generatePdf = vi.mocked(generateInsuranceCoverageProofPdf);

describe("insurance coverage proof", () => {
  const createObjectURL = vi.fn(() => pdfUrl);
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    generatePdf.mockReset();
    generatePdf.mockResolvedValue(pdf);
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    vi.stubGlobal("URL", class extends URL {
      static createObjectURL = createObjectURL;
      static revokeObjectURL = revokeObjectURL;
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("previews historical dates in the app and prepares the same data for printing", async () => {
    const open = vi.spyOn(window, "open");
    const print = vi.spyOn(window, "print");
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

    const dialog = screen.getByRole("dialog", { name: "Insurance coverage proof" });
    expect(dialog.querySelectorAll("img, b")).toHaveLength(1);
    expect(within(dialog).getByRole("img", { name: "DCLA logo" })).toHaveAttribute(
      "src",
      expect.stringContaining("dcla-logo.png"),
    );
    expect(within(dialog).getByText("DCLA RISE")).toBeInTheDocument();
    expect(
      within(dialog).getByText("Responsible Installment Security Enrollment"),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("DCLA", { exact: true })).toHaveAttribute("aria-hidden", "true");
    const fields = [
      ["Borrower", borrowerName],
      ["Membership number", membershipNumber],
      ["Enrollment date", "Dec 4, 2026"],
      ["Valid until", "Jun 4, 2027"],
      ["Suspension date", "May 20, 2027"],
    ];
    expect(Array.from(dialog.querySelectorAll("dt, dd"), (item) => item.textContent))
      .toEqual(fields.flat());
    const link = await within(dialog).findByRole("link", { name: /print or save pdf/i });
    expect(link).toHaveAttribute("href", pdfUrl);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(generatePdf).toHaveBeenCalledWith(fields);
    expect(createObjectURL).toHaveBeenCalledWith(pdf);
    expect(open).not.toHaveBeenCalled();
    expect(print).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(revokeObjectURL).toHaveBeenCalledWith(pdfUrl);
  });

  it("keeps the proof visible and supports retry when PDF preparation fails", async () => {
    generatePdf.mockRejectedValueOnce(new Error("PDF failed"));
    render(
      <InsuranceCoverageProofButton
        borrowerName="Fictional Borrower"
        membershipNumber="INS-2026-25"
        term={{ ...term, suspendedOn: null }}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /view proof/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/PDF could not be prepared/i);
    expect(screen.getByText("Fictional Borrower")).toBeInTheDocument();
    expect(screen.queryByText("Suspension date")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry PDF" }));

    await screen.findByRole("link", { name: /print or save pdf/i });
    expect(generatePdf).toHaveBeenCalledTimes(2);
  });

  it("discards a PDF that finishes after the proof dialog closes", async () => {
    let finishPdf: (blob: Blob) => void = () => {};
    generatePdf.mockReturnValueOnce(new Promise((resolve) => {
      finishPdf = resolve;
    }));
    render(
      <InsuranceCoverageProofButton
        borrowerName="Fictional Borrower"
        membershipNumber="INS-2026-25"
        term={term}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /view proof/i }));
    await waitFor(() => expect(generatePdf).toHaveBeenCalledOnce());

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await act(async () => finishPdf(pdf));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(createObjectURL).not.toHaveBeenCalled();
  });
});
