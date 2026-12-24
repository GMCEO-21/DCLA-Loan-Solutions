import { Box, Divider, Grid, Paper, Typography } from "@mui/material";
import type { LoanBalanceSummary } from "../types";
import { formatCurrency } from "../utils/loanCalculations";

interface LoanBalanceBreakdownProps {
  summary?: LoanBalanceSummary;
  fallbackBalance: number;
  loading?: boolean;
  asOf?: string;
  formatAmount?: (amount: number) => string;
}

export default function LoanBalanceBreakdown({
  summary,
  fallbackBalance,
  loading = false,
  asOf,
  formatAmount = formatCurrency,
}: LoanBalanceBreakdownProps) {
  const fields = [
    {
      label: "Regular loan balance",
      amount: summary?.loanBalance ?? fallbackBalance,
    },
    {
      label: "Unpaid penalties",
      amount: summary?.penaltyOutstanding,
      detail: summary?.eligible
        ? `${formatAmount(summary.penaltyAccrued)} accrued in total`
        : undefined,
      isCharge: true,
    },
    {
      label: "Unpaid past-due interest",
      amount: summary?.pastDueInterestOutstanding,
      isCharge: true,
    },
  ];

  return (
    <Paper
      component="section"
      aria-label="Loan balance breakdown"
      variant="outlined"
      sx={{ p: { xs: 2, sm: 2.5 }, bgcolor: "background.paper" }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: { xs: "flex-start", sm: "center" },
          flexDirection: { xs: "column", sm: "row" },
          justifyContent: "space-between",
          gap: 0.5,
          mb: 2,
        }}
      >
        <Box>
          <Typography variant="body2" color="text.secondary">
            Total payable
          </Typography>
          <Typography
            variant="h4"
            color="primary.main"
            sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}
          >
            {summary ? formatAmount(summary.totalPayable) : "—"}
          </Typography>
        </Box>
        <Typography variant="caption" color="text.secondary">
          {asOf ? `Calculated as of ${asOf}` : "Recorded amounts"}
        </Typography>
      </Box>
      <Divider sx={{ mb: 2 }} />
      <Grid container spacing={2}>
        {fields.map(({ label, amount, detail, isCharge }) => (
          <Grid item xs={12} sm={4} key={label}>
            <Typography variant="body2" color="text.secondary">
              {label}
            </Typography>
            <Typography
              variant="body1"
              color={
                isCharge && (amount ?? 0) > 0 ? "error.dark" : "text.primary"
              }
              sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}
            >
              {amount === undefined ? "—" : formatAmount(amount)}
            </Typography>
            {detail && (
              <Typography variant="caption" color="text.secondary">
                {detail}
              </Typography>
            )}
          </Grid>
        ))}
      </Grid>
      {!summary && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>
          {loading
            ? "Loading charge breakdown…"
            : "Charge breakdown unavailable."}
        </Typography>
      )}
      {summary && !summary.eligible && (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mt: 1.5 }}
        >
          Overdue charge policy: Not applicable
        </Typography>
      )}
    </Paper>
  );
}
