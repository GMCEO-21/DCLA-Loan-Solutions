import { Fragment, useEffect, useId, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  Typography,
} from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import {
  DCLA_DOCUMENT_LOGO,
  DCLA_DOCUMENT_WATERMARK,
  DCLA_DOCUMENT_WATERMARK_OPACITY,
  DCLA_INSURANCE_ISSUER,
  DCLA_INSURANCE_PROGRAM_NAME,
} from "@components/export/dclaDocumentBrand";
import { formatCoverageDate } from "./insuranceRequestDisplay";

type InsuranceCoverageProofProps = {
  borrowerName: string;
  membershipNumber: string;
  term: {
    enrolledOn: string;
    validUntil: string;
    suspendedOn: string | null;
  };
};

type ProofFields = ReadonlyArray<readonly [string, string]>;
type PrintableProof = "loading" | "error" | { url: string };

function getProofFields({
  borrowerName,
  membershipNumber,
  term,
}: InsuranceCoverageProofProps): ProofFields {
  const fields: [string, string][] = [
    ["Borrower", borrowerName],
    ["Membership number", membershipNumber],
    ["Enrollment date", formatCoverageDate(term.enrolledOn)],
    ["Valid until", formatCoverageDate(term.validUntil)],
  ];
  if (term.suspendedOn) {
    fields.push(["Suspension date", formatCoverageDate(term.suspendedOn)]);
  }
  return fields;
}

function InsuranceCoverageProofDialog({
  fields,
  onClose,
}: {
  fields: ProofFields;
  onClose: () => void;
}) {
  const titleId = useId();
  const [printable, setPrintable] = useState<PrintableProof>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let open = true;
    let url: string | undefined;

    import("./insuranceCoverageProofPdf")
      .then(({ generateInsuranceCoverageProofPdf }) =>
        generateInsuranceCoverageProofPdf(fields),
      )
      .then((blob) => {
        if (open) {
          url = URL.createObjectURL(blob);
          setPrintable({ url });
        }
      })
      .catch(() => {
        if (open) setPrintable("error");
      });

    return () => {
      open = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [attempt, fields]);

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth aria-labelledby={titleId}>
      <DialogContent sx={{ p: { xs: 2, sm: 3 }, bgcolor: "action.hover" }}>
        <Box
          component="article"
          sx={{
            position: "relative",
            overflow: "hidden",
            bgcolor: "#fff",
            color: "#0f172a",
            border: "1px solid #cbd5e1",
            borderRadius: 2,
            px: { xs: 2, sm: 3 },
            py: { xs: 2.5, sm: 3 },
          }}
        >
          <Typography
            aria-hidden="true"
            sx={{
              position: "absolute",
              top: "54%",
              left: "50%",
              transform: "translate(-50%, -50%) rotate(45deg)",
              width: "max-content",
              fontSize: "clamp(3rem, 18vw, 6.25rem)",
              fontWeight: 800,
              lineHeight: 1,
              whiteSpace: "nowrap",
              opacity: DCLA_DOCUMENT_WATERMARK_OPACITY,
              pointerEvents: "none",
              userSelect: "none",
            }}
          >
            {DCLA_DOCUMENT_WATERMARK}
          </Typography>
          <Box
            component="header"
            sx={{
              position: "relative",
              display: "flex",
              alignItems: "center",
              gap: { xs: 1.25, sm: 2 },
              mb: 2.5,
            }}
          >
            <Box
              component="img"
              src={DCLA_DOCUMENT_LOGO}
              alt="DCLA logo"
              width={84}
              height={63}
              sx={{ width: { xs: 64, sm: 84 }, height: "auto", flexShrink: 0 }}
            />
            <Box sx={{ minWidth: 0 }}>
              <Typography
                component="p"
                variant="overline"
                sx={{ display: "block", fontWeight: 700, letterSpacing: "0.11em" }}
              >
                {DCLA_INSURANCE_ISSUER}
              </Typography>
              <Typography component="p" variant="body2" sx={{ color: "#475569", mb: 0.5 }}>
                {DCLA_INSURANCE_PROGRAM_NAME}
              </Typography>
              <Typography
                component="h2"
                id={titleId}
                variant="h5"
                sx={{ fontWeight: 700, fontSize: { xs: "1.125rem", sm: "1.5rem" } }}
              >
                Insurance coverage proof
              </Typography>
            </Box>
          </Box>
          <Box
            component="dl"
            sx={{
              position: "relative",
              display: "grid",
              gridTemplateColumns: { xs: "minmax(0, 45%) minmax(0, 1fr)", sm: "10.5rem minmax(0, 1fr)" },
              borderTop: "1px solid #cbd5e1",
              m: 0,
              "& dt, & dd": { m: 0, py: 1, borderBottom: "1px solid #cbd5e1" },
              "& dt": { fontWeight: 600, pr: 1.5 },
              "& dd": { overflowWrap: "anywhere" },
            }}
          >
            {fields.map(([label, value]) => (
              <Fragment key={label}>
                <Typography component="dt" variant="body2">{label}</Typography>
                <Typography component="dd" variant="body2">{value}</Typography>
              </Fragment>
            ))}
          </Box>
        </Box>
        {printable === "error" && (
          <Alert
            severity="error"
            sx={{ mt: 2 }}
            action={
              <Button
                color="inherit"
                onClick={() => {
                  setPrintable("loading");
                  setAttempt((value) => value + 1);
                }}
              >
                Retry PDF
              </Button>
            }
          >
            The printable PDF could not be prepared.
          </Alert>
        )}
      </DialogContent>
      <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 1.5 }}>
        <Button autoFocus onClick={onClose}>Close</Button>
        {typeof printable === "object" ? (
          <Button
            variant="contained"
            href={printable.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Print or save PDF (opens in a new tab)"
            endIcon={<OpenInNewIcon fontSize="small" />}
          >
            Print or save PDF
          </Button>
        ) : (
          <Button variant="contained" disabled>
            {printable === "loading" ? "Preparing PDF…" : "Print or save PDF"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

export function InsuranceCoverageProofButton(props: InsuranceCoverageProofProps) {
  const [fields, setFields] = useState<ProofFields | null>(null);

  return (
    <>
      <Button
        size="small"
        aria-label={`View proof for ${props.borrowerName}, ${props.term.enrolledOn}`}
        onClick={() => setFields(getProofFields(props))}
      >
        View proof
      </Button>
      {fields && (
        <InsuranceCoverageProofDialog fields={fields} onClose={() => setFields(null)} />
      )}
    </>
  );
}
