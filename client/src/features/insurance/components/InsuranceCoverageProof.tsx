import { useState } from "react";
import { Alert, Button } from "@mui/material";

type InsuranceCoverageProofProps = {
  borrowerName: string;
  membershipNumber: string;
  term: {
    enrolledOn: string;
    validUntil: string;
    suspendedOn: string | null;
  };
};

const proofStyles = `
  * { box-sizing: border-box; }
  body { margin: 0; color: #000; background: #fff; font: 11pt/1.4 Arial, sans-serif; }
  main { max-width: 118mm; margin: 24px auto; padding: 0 12px; }
  article { border: 1px solid #000; padding: 12px 16px; break-inside: avoid; }
  h1 { font-size: 14pt; margin: 0 0 12px; }
  p { margin: 0 0 4px; }
  dl { display: grid; grid-template-columns: 10em minmax(0, 1fr); gap: 4px 8px; margin: 0; }
  dt { font-weight: bold; }
  dd { margin: 0; overflow-wrap: anywhere; }
  button { margin-bottom: 12px; padding: 6px 12px; font: inherit; color: inherit; background: #fff; border: 1px solid #000; cursor: pointer; }
  @page { margin: 12mm; }
  @media print {
    main { margin: 0; padding: 0; }
    button { display: none; }
  }
`;

function writeProof(
  proofWindow: Window,
  { borrowerName, membershipNumber, term }: InsuranceCoverageProofProps,
) {
  const document = proofWindow.document;
  document.title = "Insurance coverage proof";
  document.documentElement.lang = "en";
  const style = document.createElement("style");
  style.textContent = proofStyles;
  document.head.append(style);

  const title = document.createElement("h1");
  title.textContent = "Insurance coverage proof";
  const issuer = document.createElement("p");
  issuer.textContent = "DCLA Loan Solutions";
  const details = document.createElement("dl");
  const fields = [
    ["Borrower", borrowerName],
    ["Membership number", membershipNumber],
    ["Enrollment date", term.enrolledOn],
    ["Valid until", term.validUntil],
  ];
  if (term.suspendedOn) fields.push(["Suspension date", term.suspendedOn]);
  for (const [label, value] of fields) {
    const name = document.createElement("dt");
    name.textContent = label;
    const entry = document.createElement("dd");
    entry.textContent = value;
    details.append(name, entry);
  }
  const proof = document.createElement("article");
  proof.append(issuer, title, details);

  const print = document.createElement("button");
  print.type = "button";
  print.textContent = "Print or save PDF";
  print.addEventListener("click", () => proofWindow.print());
  const main = document.createElement("main");
  main.append(print, proof);
  document.body.replaceChildren(main);
}

export function InsuranceCoverageProofButton(
  props: InsuranceCoverageProofProps,
) {
  const [error, setError] = useState(false);

  const openProof = () => {
    const proofWindow = window.open("", "_blank");
    if (!proofWindow) {
      setError(true);
      return;
    }
    proofWindow.opener = null;
    writeProof(proofWindow, props);
    setError(false);
  };

  return (
    <>
      <Button
        size="small"
        aria-label={`View proof for ${props.borrowerName}, ${props.term.enrolledOn} (opens in a new tab)`}
        onClick={openProof}
      >
        View proof
      </Button>
      {error && (
        <Alert severity="warning">
          Allow pop-ups for this site and try opening the coverage proof again.
        </Alert>
      )}
    </>
  );
}
