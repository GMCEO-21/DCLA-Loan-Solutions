import { useEffect, useState } from "react";
import {
  Alert,
  Box,
  Button,
  MenuItem,
  Pagination,
  Paper,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import PageHeader from "@components/common/PageHeader";
import RequestErrorAlert from "@components/common/RequestErrorAlert";
import DashboardLayout from "@components/layout/PrivateLayout";
import { useAuthStore } from "@features/auth/authStore";
import { getApiErrorMessage } from "@utils/apiError";
import { formatRecordedTimestamp } from "@utils/dateTime";
import { InsuranceCoverageProofButton } from "../components/InsuranceCoverageProof";
import { InsuranceRequestReviewDialog } from "../components/InsuranceRequestReviewDialog";
import { InsuranceRequestSubmitDialog } from "../components/InsuranceRequestSubmitDialog";
import {
  formatCoverageDate,
  formatRecordedPremium,
  requestKindLabels,
  requestStatusLabels,
} from "../components/insuranceRequestDisplay";
import { useInsuranceRequests } from "../hooks/useInsurance";
import type { InsuranceRequest, InsuranceRequestStatus } from "../types";

const PAGE_SIZE = 10;
const STATUSES: InsuranceRequestStatus[] = ["pending", "approved", "rejected"];

export default function InsuranceRequestsPage() {
  const viewer = useAuthStore((state) => state.user);
  const role = viewer?.role;
  const canSubmit = role === "admin" || role === "cashier";
  const canReview = role === "admin" || role === "manager";
  const [status, setStatus] = useState<InsuranceRequestStatus | "">("");
  const [page, setPage] = useState(1);
  const [submissionOpen, setSubmissionOpen] = useState(false);
  const [review, setReview] = useState<InsuranceRequest | null>(null);
  const [notice, setNotice] = useState("");

  const requests = useInsuranceRequests(
    { page, limit: PAGE_SIZE, status: status || undefined },
    canSubmit || canReview,
  );
  const data = requests.isError ? undefined : requests.data;
  const lastPage = data?.totalPages;
  useEffect(() => {
    if (lastPage !== undefined && page > lastPage) setPage(lastPage);
  }, [lastPage, page]);

  return (
    <DashboardLayout>
      <PageHeader
        title="Insurance Requests"
        actions={
          canSubmit && (
            <Button variant="contained" onClick={() => setSubmissionOpen(true)}>
              New insurance request
            </Button>
          )
        }
      />
      <TextField
        id="insurance-request-status-filter"
        label="Request status"
        size="small"
        select
        SelectProps={{ displayEmpty: true }}
        InputLabelProps={{ shrink: true }}
        value={status}
        onChange={(event) => {
          setPage(1);
          setStatus(event.target.value as InsuranceRequestStatus | "");
        }}
        sx={{ mb: 2, width: { xs: "100%", sm: 240 } }}
      >
        <MenuItem value="">All statuses</MenuItem>
        {STATUSES.map((value) => (
          <MenuItem key={value} value={value}>
            {requestStatusLabels[value]}
          </MenuItem>
        ))}
      </TextField>

      {requests.isError ? (
        <RequestErrorAlert
          message={`Unable to load insurance requests. ${getApiErrorMessage(requests.error)}`}
          onRetry={() => requests.refetch()}
        />
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table
            size="small"
            aria-label="Insurance requests"
            sx={{ minWidth: 850 }}
          >
            <TableHead>
              <TableRow>
                <TableCell>Borrower</TableCell>
                <TableCell>Request type</TableCell>
                <TableCell>Coverage start date</TableCell>
                <TableCell align="right">Insurance payment</TableCell>
                <TableCell>Submitted</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {requests.isLoading && (
                <TableRow>
                  <TableCell align="center" colSpan={7}>
                    <Typography role="status">
                      Loading insurance requests…
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {data?.items.length === 0 && (
                <TableRow>
                  <TableCell align="center" colSpan={7}>
                    {status
                      ? "No requests match this status."
                      : "No insurance requests."}
                  </TableCell>
                </TableRow>
              )}
              {data?.items.map((request) => (
                <TableRow hover key={request.id}>
                  <TableCell component="th" scope="row">
                    {request.borrowerName}
                    <Typography
                      display="block"
                      variant="caption"
                      color="text.secondary"
                    >
                      {request.centerName ?? "Unassigned"}
                      {request.membershipNumber &&
                        ` · ${request.membershipNumber}`}
                    </Typography>
                  </TableCell>
                  <TableCell>{requestKindLabels[request.kind]}</TableCell>
                  <TableCell>
                    {formatCoverageDate(request.proposedOn)}
                  </TableCell>
                  <TableCell align="right">
                    {formatRecordedPremium(request.recordedPremium)}
                  </TableCell>
                  <TableCell>
                    {request.submittedByName}
                    <Typography
                      display="block"
                      variant="caption"
                      color="text.secondary"
                    >
                      {formatRecordedTimestamp(request.createdAt)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {requestStatusLabels[request.status]}
                    {request.decidedByName && request.decidedAt && (
                      <Typography
                        display="block"
                        variant="caption"
                        color="text.secondary"
                      >
                        {request.decidedByName} ·{" "}
                        {formatRecordedTimestamp(request.decidedAt)}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell align="right">
                    {canReview && request.status === "pending" && (
                      <Button
                        size="small"
                        aria-label={`Review request for ${request.borrowerName}`}
                        onClick={() => setReview(request)}
                      >
                        Review
                      </Button>
                    )}
                    {request.status === "approved" &&
                      request.membershipNumber &&
                      request.approvedTerm && (
                        <InsuranceCoverageProofButton
                          borrowerName={request.borrowerName}
                          membershipNumber={request.membershipNumber}
                          term={request.approvedTerm}
                        />
                      )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {data && data.totalPages > 1 && (
        <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
          <Pagination
            aria-label="Insurance request pagination"
            page={Math.min(page, data.totalPages)}
            count={data.totalPages}
            onChange={(_, value) => setPage(value)}
            color="primary"
          />
        </Box>
      )}

      {canSubmit && submissionOpen && (
        <InsuranceRequestSubmitDialog
          onClose={() => setSubmissionOpen(false)}
          onSubmitted={() => {
            setSubmissionOpen(false);
            setStatus("pending");
            setPage(1);
            setNotice("Insurance request submitted for confirmation.");
          }}
        />
      )}
      {canReview && review && (
        <InsuranceRequestReviewDialog
          key={review.id}
          request={review}
          canApprove={role === "admin" || viewer?.id !== review.submittedById}
          onClose={() => setReview(null)}
          onDecided={(decision) => {
            setReview(null);
            setNotice(
              decision === "approve"
                ? "Insurance request approved."
                : "Insurance request rejected.",
            );
          }}
        />
      )}
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={5000}
        onClose={() => setNotice("")}
      >
        <Alert severity="success" onClose={() => setNotice("")}>
          {notice}
        </Alert>
      </Snackbar>
    </DashboardLayout>
  );
}
