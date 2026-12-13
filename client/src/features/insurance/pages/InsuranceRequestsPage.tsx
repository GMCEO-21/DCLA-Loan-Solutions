import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  MenuItem,
  Paper,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import PageHeader from "@components/common/PageHeader";
import RequestErrorAlert from "@components/common/RequestErrorAlert";
import DashboardLayout from "@components/layout/PrivateLayout";
import { canSubmitInsuranceRequests } from "@features/auth/access";
import { useAuthStore } from "@features/auth/authStore";
import { getApiErrorMessage } from "@utils/apiError";
import { formatRecordedTimestamp } from "@utils/dateTime";
import { InsuranceCoverageProofButton } from "../components/InsuranceCoverageProof";
import {
  InsuranceListPagination,
  InsuranceSortHeader,
  InsuranceStatusChip,
  InsuranceTableHead,
} from "../components/InsuranceListControls";
import { InsuranceRequestReviewDialog } from "../components/InsuranceRequestReviewDialog";
import { InsuranceRequestSubmitDialog } from "../components/InsuranceRequestSubmitDialog";
import {
  formatCoverageDate,
  formatRecordedPremium,
  requestKindLabels,
  requestStatusLabels,
} from "../components/insuranceRequestDisplay";
import { useInsuranceRequests } from "../hooks/useInsurance";
import type {
  InsuranceRequest,
  InsuranceRequestSortField,
  InsuranceRequestStatus,
  InsuranceSort,
} from "../types";

const PAGE_SIZE = 10;
const STATUSES: InsuranceRequestStatus[] = ["pending", "approved", "rejected"];
const requestStatusColors = {
  pending: "warning",
  approved: "success",
  rejected: "error",
} as const satisfies Record<InsuranceRequestStatus, string>;

export default function InsuranceRequestsPage() {
  const viewer = useAuthStore((state) => state.user);
  const role = viewer?.role;
  const canSubmit = canSubmitInsuranceRequests(role);
  const canReview = role === "admin" || role === "manager";
  const [status, setStatus] = useState<InsuranceRequestStatus | "">("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [sort, setSort] = useState<InsuranceSort<InsuranceRequestSortField>>({
    sortBy: "createdAt",
    sortDirection: "desc",
  });
  const [submissionOpen, setSubmissionOpen] = useState(false);
  const [review, setReview] = useState<InsuranceRequest | null>(null);
  const [notice, setNotice] = useState("");

  const requests = useInsuranceRequests(
    { ...sort, page, limit: pageSize, status: status || undefined },
    canSubmit || canReview,
  );
  const data = requests.isError ? undefined : requests.data;
  const lastPage = data?.totalPages;
  useEffect(() => {
    if (lastPage !== undefined && page > lastPage) setPage(lastPage);
  }, [lastPage, page]);

  const changeSort = (nextSort: InsuranceSort<InsuranceRequestSortField>) => {
    setSort(nextSort);
    setPage(1);
  };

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
        <Paper variant="outlined" sx={{ overflow: "hidden" }}>
          <TableContainer>
            <Table
              size="small"
              aria-label="Insurance requests"
              sx={{ minWidth: 850 }}
            >
              <InsuranceTableHead>
                <InsuranceSortHeader
                  label="Borrower"
                  field="borrower"
                  sort={sort}
                  onSort={changeSort}
                />
                <TableCell>Status</TableCell>
                <TableCell>Request type</TableCell>
                <InsuranceSortHeader
                  label="Coverage start date"
                  field="proposedOn"
                  sort={sort}
                  onSort={changeSort}
                />
                <TableCell align="right">Insurance payment</TableCell>
                <InsuranceSortHeader
                  label="Submitted"
                  field="createdAt"
                  sort={sort}
                  onSort={changeSort}
                  defaultDirection="desc"
                />
                <TableCell align="right">Actions</TableCell>
              </InsuranceTableHead>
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
                    <TableCell
                      component="th"
                      scope="row"
                      sx={{ fontWeight: 600 }}
                    >
                      {request.borrowerName}
                      <Typography
                        display="block"
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontWeight: 400 }}
                      >
                        {request.centerName ?? "Unassigned"}
                        {request.membershipNumber &&
                          ` · ${request.membershipNumber}`}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <InsuranceStatusChip
                        label={requestStatusLabels[request.status]}
                        color={requestStatusColors[request.status]}
                      />
                      {request.decidedByName && request.decidedAt && (
                        <Typography
                          display="block"
                          variant="caption"
                          color="text.secondary"
                          sx={{ mt: 0.5 }}
                        >
                          {request.decidedByName} ·{" "}
                          {formatRecordedTimestamp(request.decidedAt)}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{requestKindLabels[request.kind]}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {formatCoverageDate(request.proposedOn)}
                    </TableCell>
                    <TableCell
                      align="right"
                      sx={{ fontVariantNumeric: "tabular-nums" }}
                    >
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
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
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
          {data && (
            <InsuranceListPagination
              label="Insurance request pagination"
              result={data}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          )}
        </Paper>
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
