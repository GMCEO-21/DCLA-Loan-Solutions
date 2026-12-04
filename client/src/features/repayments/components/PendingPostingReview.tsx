import {
  Box,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { formatRecordedTimestamp } from "@utils/dateTime";
import {
  getRepaymentBorrowerName,
  getApprovalEntryPresentation,
  getRepaymentReviewIssue,
  type RepaymentReviewEntry,
} from "../approvalReview";

const currency = (value: number | string) =>
  `₱${Number(value).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const displayAmount = (value: number | string | null | undefined) =>
  value == null ? "—" : currency(value);

type PostingAmounts = {
  loanPayment: number;
  savingsDebit: number | null;
  savingsDeposit: number;
  totalCashReceived: number;
  loanBalance: number | string | null;
  penalty: number | null;
  pastDueInterest: number | null;
  appliedToLoan: number | null;
};

function getPostingAmounts(entry: RepaymentReviewEntry): PostingAmounts {
  const { repayment, preview } = entry;
  const issue = getRepaymentReviewIssue(entry);
  const reversal = repayment.operationType === "reversal";
  const allocation = !issue && !reversal ? preview?.allocation : null;
  const savingsDeposit = Number(repayment.savingsDepositAmount ?? 0);
  const loanPayment = Number(repayment.amount);

  return {
    loanPayment,
    savingsDebit: allocation?.savingsUsed ?? null,
    savingsDeposit,
    totalCashReceived: loanPayment + savingsDeposit,
    loanBalance: repayment.loan?.balance ?? null,
    penalty: allocation?.penalty.amount ?? null,
    pastDueInterest: allocation?.pastDueInterest.amount ?? null,
    appliedToLoan: allocation?.contractual.amount ?? null,
  };
}

function PostingIdentity({ entry }: { entry: RepaymentReviewEntry }) {
  const { repayment } = entry;
  const issue = getRepaymentReviewIssue(entry);

  return (
    <>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        {getRepaymentBorrowerName(repayment)}
      </Typography>
      <Chip
        label={`Loan: ${repayment.loan?.status ?? "Unavailable"}`}
        size="small"
        color={issue ? "warning" : "default"}
        variant="outlined"
        sx={{ my: 0.75 }}
      />
      <Typography
        variant="caption"
        component="div"
        color="text.secondary"
        sx={{ overflowWrap: "anywhere" }}
      >
        Posting ref: {repayment.id}
      </Typography>
      <Typography
        variant="caption"
        component="div"
        color="text.secondary"
        sx={{ overflowWrap: "anywhere" }}
      >
        Loan ref: {repayment.loan?.id ?? "Unavailable"}
      </Typography>
      <Typography variant="caption" component="div" color="text.secondary">
        Posted: {formatRecordedTimestamp(repayment.createdAt)}
      </Typography>
      {repayment.notes && (
        <Typography variant="caption" component="div">
          Notes: {repayment.notes}
        </Typography>
      )}
      {issue && (
        <Box
          role="alert"
          sx={{ mt: 1, color: "warning.dark", overflowWrap: "anywhere" }}
        >
          <Typography variant="body2">Needs review: {issue}</Typography>
        </Box>
      )}
    </>
  );
}

function EntryTypeChip({ operationType }: { operationType?: string | null }) {
  const entry = getApprovalEntryPresentation(operationType);

  return (
    <Chip
      label={entry.label}
      size="small"
      color={entry.kind === "reversal" ? "warning" : "default"}
      variant="outlined"
      data-testid={`entry-type-${entry.kind}`}
      sx={{
        flexShrink: 0,
        bgcolor: "background.paper",
        "& .MuiChip-label": {
          whiteSpace: "nowrap",
          wordBreak: "normal",
          overflowWrap: "normal",
        },
      }}
    />
  );
}

function AmountMetric({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: number | string | null | undefined;
  emphasis?: boolean;
}) {
  return (
    <Box component="div" sx={{ minWidth: 0 }}>
      <Typography
        component="dt"
        variant="caption"
        color="text.secondary"
        sx={{ mb: 0.25 }}
      >
        {label}
      </Typography>
      <Typography
        component="dd"
        variant="body2"
        sx={{
          m: 0,
          fontWeight: emphasis ? 700 : 600,
          fontVariantNumeric: "tabular-nums",
          whiteSpace: "nowrap",
        }}
      >
        {displayAmount(value)}
      </Typography>
    </Box>
  );
}

function DesktopReview({ entries }: { entries: RepaymentReviewEntry[] }) {
  return (
    <TableContainer
      component={Paper}
      variant="outlined"
      data-testid="pending-postings-desktop"
      sx={{ mt: 2, overflow: "hidden" }}
    >
      <Table size="small" aria-label="Pending postings for review">
        <TableHead>
          <TableRow>
            <TableCell sx={{ width: "28%", minWidth: 220 }}>
              Borrower and posting
            </TableCell>
            <TableCell
              data-testid="entry-column-header"
              sx={{
                width: 112,
                minWidth: 112,
                whiteSpace: "nowrap",
                wordBreak: "normal",
                overflowWrap: "normal",
              }}
            >
              Entry
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
              Loan Payment
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
              Savings Debit
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
              Savings Deposit
            </TableCell>
            <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
              Total Cash Received
            </TableCell>
          </TableRow>
        </TableHead>
        {entries.map((entry) => {
          const { repayment } = entry;
          const amounts = getPostingAmounts(entry);

          return (
            <TableBody
              key={repayment.id}
              data-testid={`posting-${repayment.id}`}
            >
              <TableRow>
                <TableCell
                  sx={{
                    verticalAlign: "top",
                    maxWidth: 300,
                    overflowWrap: "anywhere",
                    borderBottom: 0,
                  }}
                >
                  <PostingIdentity entry={entry} />
                </TableCell>
                <TableCell
                  sx={{
                    width: 112,
                    minWidth: 112,
                    verticalAlign: "top",
                    borderBottom: 0,
                    whiteSpace: "nowrap",
                    wordBreak: "normal",
                    overflowWrap: "normal",
                  }}
                >
                  <EntryTypeChip operationType={repayment.operationType} />
                </TableCell>
                {[
                  amounts.loanPayment,
                  amounts.savingsDebit,
                  amounts.savingsDeposit,
                  amounts.totalCashReceived,
                ].map((amount, index) => (
                  <TableCell
                    key={index}
                    align="right"
                    sx={{
                      verticalAlign: "top",
                      borderBottom: 0,
                      whiteSpace: "nowrap",
                      fontWeight: index === 0 || index === 3 ? 700 : 600,
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {displayAmount(amount)}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell colSpan={6} sx={{ pt: 0, pb: 1.5 }}>
                  <Box
                    component="dl"
                    aria-label={`${getRepaymentBorrowerName(repayment)} additional allocation details`}
                    sx={{
                      display: "grid",
                      gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                      gap: 2,
                      m: 0,
                      p: 1.5,
                      bgcolor: "action.hover",
                      borderRadius: 1,
                    }}
                  >
                    <AmountMetric
                      label="Loan Balance"
                      value={amounts.loanBalance}
                    />
                    <AmountMetric label="Penalty" value={amounts.penalty} />
                    <AmountMetric
                      label="Past-due Interest"
                      value={amounts.pastDueInterest}
                    />
                    <AmountMetric
                      label="Applied to Loan"
                      value={amounts.appliedToLoan}
                    />
                  </Box>
                </TableCell>
              </TableRow>
            </TableBody>
          );
        })}
      </Table>
    </TableContainer>
  );
}

function CompactReview({ entries }: { entries: RepaymentReviewEntry[] }) {
  return (
    <Box
      data-testid="pending-postings-mobile"
      aria-label="Pending postings for review"
      sx={{ display: "grid", gap: 1.5, mt: 2 }}
    >
      {entries.map((entry) => {
        const { repayment } = entry;
        const amounts = getPostingAmounts(entry);

        return (
          <Paper
            key={repayment.id}
            component="article"
            variant="outlined"
            data-testid={`posting-${repayment.id}`}
            sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 1 }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 1,
                mb: 1.5,
              }}
            >
              <Box sx={{ flex: "1 1 220px", minWidth: 0 }}>
                <PostingIdentity entry={entry} />
              </Box>
              <EntryTypeChip operationType={repayment.operationType} />
            </Box>

            <Box
              component="dl"
              aria-label="Primary payment amounts"
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 1.5,
                m: 0,
                p: 1.5,
                bgcolor: "action.hover",
                borderRadius: 1,
              }}
            >
              <AmountMetric
                label="Loan Payment"
                value={amounts.loanPayment}
                emphasis
              />
              <AmountMetric
                label="Savings Debit"
                value={amounts.savingsDebit}
              />
              <AmountMetric
                label="Savings Deposit"
                value={amounts.savingsDeposit}
              />
              <AmountMetric
                label="Total Cash Received"
                value={amounts.totalCashReceived}
                emphasis
              />
            </Box>

            <Typography
              variant="overline"
              component="h4"
              color="text.secondary"
              sx={{ display: "block", mt: 1.5, mb: 0.75 }}
            >
              Additional details
            </Typography>
            <Box
              component="dl"
              aria-label="Additional loan and allocation details"
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 1.5,
                m: 0,
              }}
            >
              <AmountMetric label="Loan Balance" value={amounts.loanBalance} />
              <AmountMetric label="Penalty" value={amounts.penalty} />
              <AmountMetric
                label="Past-due Interest"
                value={amounts.pastDueInterest}
              />
              <AmountMetric
                label="Applied to Loan"
                value={amounts.appliedToLoan}
              />
            </Box>
          </Paper>
        );
      })}
    </Box>
  );
}

export default function PendingPostingReview({
  entries,
}: {
  entries: RepaymentReviewEntry[];
}) {
  const theme = useTheme();
  const compact = useMediaQuery(theme.breakpoints.down("lg"));

  return compact ? (
    <CompactReview entries={entries} />
  ) : (
    <DesktopReview entries={entries} />
  );
}
