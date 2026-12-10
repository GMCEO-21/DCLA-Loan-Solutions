import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import RequestErrorAlert from "@components/common/RequestErrorAlert";
import { getApiErrorMessage } from "@utils/apiError";
import { formatRecordedTimestamp } from "@utils/dateTime";
import { getValidUntil } from "../coverage";
import {
  useApproveInsuranceRequest,
  useRejectInsuranceRequest,
} from "../hooks/useInsurance";
import type { InsuranceRequest } from "../types";
import {
  formatCoverageDate,
  formatRecordedPremium,
  requestKindLabels,
} from "./insuranceRequestDisplay";

type Decision = "approve" | "reject";

interface InsuranceRequestReviewDialogProps {
  request: InsuranceRequest;
  canApprove: boolean;
  onClose: () => void;
  onDecided: (decision: Decision) => void;
}

export function InsuranceRequestReviewDialog({
  request,
  canApprove,
  onClose,
  onDecided,
}: InsuranceRequestReviewDialogProps) {
  const [decision, setDecision] = useState<Decision | null>(null);
  const approve = useApproveInsuranceRequest();
  const reject = useRejectInsuranceRequest();
  const processing = approve.isLoading || reject.isLoading;
  const activeMutation = decision === "approve" ? approve : reject;
  const term = request.expectedTerm;
  const membershipNumber =
    request.existingMembershipNumber ?? request.membershipNumber;
  const validUntil =
    request.existingValidUntil ??
    (request.proposedOn ? getValidUntil(request.proposedOn) : "");

  const chooseDecision = (nextDecision: Decision | null) => {
    approve.reset();
    reject.reset();
    setDecision(nextDecision);
  };

  const confirm = () => {
    if (processing) return;
    if (decision === "approve" && canApprove && request.proposedOn) {
      approve.mutate(request.id, { onSuccess: () => onDecided("approve") });
    } else if (decision === "reject") {
      reject.mutate(request.id, { onSuccess: () => onDecided("reject") });
    }
  };

  return (
    <Dialog
      open
      onClose={processing ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      aria-labelledby="insurance-request-review-title"
    >
      <DialogTitle id="insurance-request-review-title">
        {decision === "approve"
          ? "Confirm approval"
          : decision === "reject"
            ? "Confirm rejection"
            : "Review insurance request"}
      </DialogTitle>
      <DialogContent dividers>
        {decision && (
          <DialogContentText>
            {decision === "approve"
              ? `Approve the ${requestKindLabels[request.kind].toLowerCase()} for ${request.borrowerName}?`
              : `Reject the ${requestKindLabels[request.kind].toLowerCase()} for ${request.borrowerName}?`}
          </DialogContentText>
        )}
        <Box
          component="dl"
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "auto 1fr" },
            columnGap: 3,
            rowGap: 1,
            "& dt": { fontWeight: 600 },
            "& dd": { m: 0 },
          }}
        >
          <dt>Borrower</dt>
          <dd>{request.borrowerName}</dd>
          <dt>Center</dt>
          <dd>{request.centerName ?? "Unassigned"}</dd>
          <dt>Request type</dt>
          <dd>{requestKindLabels[request.kind]}</dd>
          {membershipNumber && (
            <>
              <dt>
                {request.existingMembershipNumber
                  ? "Membership number from Sheets"
                  : "Membership number"}
              </dt>
              <dd>{membershipNumber}</dd>
            </>
          )}
          <dt>
            {request.existingValidUntil
              ? "Enrollment date from Sheets"
              : "Coverage start date"}
          </dt>
          <dd>{formatCoverageDate(request.proposedOn)}</dd>
          {validUntil && (
            <>
              <dt>
                {request.existingValidUntil
                  ? "Valid until from Sheets"
                  : "Valid until"}
              </dt>
              <dd>{formatCoverageDate(validUntil)}</dd>
            </>
          )}
          <dt>Insurance payment</dt>
          <dd>{formatRecordedPremium(request.recordedPremium)}</dd>
          <dt>Submitted by</dt>
          <dd>{request.submittedByName}</dd>
          <dt>Submitted at</dt>
          <dd>{formatRecordedTimestamp(request.createdAt)}</dd>
          {term && (
            <>
              <dt>Previous term</dt>
              <dd>
                {formatCoverageDate(term.enrolledOn)} to{" "}
                {formatCoverageDate(term.validUntil)}
              </dd>
            </>
          )}
        </Box>
        {!request.proposedOn && (
          <Alert severity="warning">
            Reject this request and submit a new one with a coverage start date.
          </Alert>
        )}
        {request.existingMembershipNumber && !request.existingValidUntil && (
          <Alert severity="warning">
            Check the calculated expiry against the Sheets row before approval.
            If the dates differ, reject this request and enter the date from
            Sheets.
          </Alert>
        )}
        {!canApprove && (
          <Alert severity="info">
            A different reviewer must approve this request.
          </Alert>
        )}
        {activeMutation.isError && (
          <RequestErrorAlert
            message={getApiErrorMessage(activeMutation.error)}
          />
        )}
      </DialogContent>
      <DialogActions>
        {decision ? (
          <>
            <Button disabled={processing} onClick={() => chooseDecision(null)}>
              Back
            </Button>
            <Button
              disabled={processing}
              onClick={confirm}
              variant="contained"
              color={decision === "reject" ? "error" : "primary"}
            >
              {processing
                ? "Saving…"
                : decision === "approve"
                  ? "Confirm approval"
                  : "Confirm rejection"}
            </Button>
          </>
        ) : (
          <>
            <Button onClick={onClose}>Close</Button>
            <Button color="error" onClick={() => chooseDecision("reject")}>
              Reject
            </Button>
            <Button
              disabled={!canApprove || !request.proposedOn}
              onClick={() => chooseDecision("approve")}
              variant="contained"
            >
              Approve
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
