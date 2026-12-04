# DCLA Project Handoff: MacBook Development

Prepared November 28, 2026. Repository snapshot: `bc26a41` on
`feature/penalty-waiver-presets`.

## 1. Start Here

This is a context transfer, not authorization to deploy, modify production,
run migrations, or create database fixtures automatically.

The developer is learning the project as a junior full-stack engineer.
Explain the existing flow, propose one small step, let them implement it,
and review their changes before advancing. Do not implement the whole feature
autonomously unless they explicitly change that instruction.

**Immediate priority:** percentage presets for outstanding, unpaid penalties.
**Next planned feature:** in-house insurance monitoring, currently parked.
**Explicitly deferred:** correcting or reallocating already-paid penalties.

The percentage feature has been scoped and its existing implementation audited,
but **no percentage-presets application code has been implemented in the
verified branch**. Branch creation is not feature completion.

### Evidence and freshness

- Git, source code, package manifests, and documentation were inspected locally
  for this handoff. The working tree was clean before this document was added.
- No database connection, database write, application startup, migration,
  production action, or test run was performed to prepare this document.
- No `git fetch` was performed. Remote-tracking refs below are locally cached,
  not a guarantee of the latest GitHub state.
- Production observations below come from the user's earlier screenshots and
  confirmations, mainly November 15. They are not live November 28 checks.
- On the Mac, inspect the actual checkout before assuming it still matches.

## 2. Task Inventory and Priority

| Priority/status | Task | Verified position | Next action |
| --- | --- | --- | --- |
| 1 — active | Percentage waivers for outstanding penalties | Scope agreed; `feature/penalty-waiver-presets` exists; no feature implementation yet | Resume guided design, then backend tests and implementation, frontend, QA |
| 2 — parked | DCLA in-house insurance monitoring | `feature/DCLA-inhouse-insurance` contains an assessment document only | Finish waiver task first; then confirm insurance date rules and narrow scope |
| Deferred | Paid-penalty correction due to staff-side late posting | Discussed, not implemented; client chose remaining unpaid charges for now | Do not refund, reallocate, or edit paid penalties as part of presets |
| Coordination needed; priority unconfirmed | DCLA-08 accounting/waiver ledger work | Unmerged branch with code and a migration, absent from current release branch | Ask developer/co-developer about ownership and intended status before any integration |
| Operational follow-up, not a new feature | Existing penalty/PDI automation | Client authorized enabling it; a successful scheduled run was shown November 15 | Monitor as needed; do not repeat activation or reset enrollment dates |

Other observations, **not automatically approved implementation tasks**:

- Savings opening-balance cutover is documented as a separate maintenance
  operation. Its production completion is not established by this conversation.
  Verify with the owner if relevant; do not run it during Mac setup.
- Whole-collection approval can partially succeed before a later posting fails.
  Per-posting rejection UI is not implemented. Neither is in the waiver scope.
- The cashier payment dialog still labels the contractual balance as
  `Outstanding Balance`, while its maximum cash limit can include charges.
  Consider a separately scoped clarity improvement; do not confuse it with the
  newer approval-window breakdown that already exists.
- A historical backend test-compilation blocker is documented in section 11.
- AI/n8n ideas were exploratory, not an approved delivery task.

### Git findings

| Ref | Commit | Comparison with local `v2.0.0` |
| --- | --- | --- |
| `feature/penalty-waiver-presets` | `bc26a41` | Identical: zero commits ahead or behind |
| `v2.0.0` / cached `origin/v2.0.0` | `bc26a41` | Current inspected release baseline |
| `feature/DCLA-inhouse-insurance` | `cdd370b` | One additional commit, assessment document only |
| `feature/DCLA-08` / cached remote counterpart | `8c29961` | 72 release-only commits and one accounting-only commit |

There is no locally cached `origin/feature/penalty-waiver-presets` or
`origin/feature/DCLA-inhouse-insurance` ref. Do not assume either branch is
published. Check the remote explicitly before moving machines.

`origin/HEAD` points to `origin/master`, not `v2.0.0`. A default clone may open
the wrong branch for this work. Inspect rather than resetting or overwriting it.

#### DCLA-08 is an additional discovery, not a confirmed active assignment

Its unique commit is:

`8c29961 feature(accounting): dual-write loan waivers to ledger and expose them in transaction history`

It introduces `server/src/loan-accounting/`, `loan_ledger_entry`, transaction
history changes, and migration
`1762600000000-CreateLoanLedgerEntry.ts`. This is a different ledger from the
current `loan_charge_ledger`.

Do not merge or cherry-pick it into presets without review. It diverged before
many finance changes, touches `LoansService.applyWaiver`, and may conflict with
the current financial model and any new waiver migration. The existing timestamp
also predates later applied migrations, so migration ordering needs review.

Other unmerged historical refs exist. An unmerged branch is not proof of an
unfinished client task: some are superseded, discarded, or documentation-only.
In particular, do not restore the original high-impact
`feature/penalty-past-due` implementation. The safer v2 behavior is in the
release baseline.

## 3. Read These Files First

1. This handoff.
2. `ARCHITECTURE.md` and `COLLECTIONS_FLOW.md` for the financial pipeline.
3. The current waiver files listed in section 5.
4. `DEPLOYMENT.md`, `netlify.toml`, and actual environment/bootstrap code.
5. `CASHIER_PAYMENT_VALIDATION_QA.md` for prior regression scenarios and caveats.
6. `DCLA_06_QA_ROLLOUT.md`, `DCLA_06_MANUAL_QA_CHECKLIST.md`, and
   `DCLA_06_QA_EXECUTION_REPORT.md` as historical charge-feature context.

**Source code overrides outdated prose.** In particular:

- Parts of `ARCHITECTURE.md` describe an old admin-only-user-management model.
  Current code separates `superadmin` account administration from operational
  `admin` access.
- `DEPLOYMENT.md` describes a generic SPA fallback, but current `netlify.toml`
  has explicit internal routes to `/internal.html` and a final 404 fallback.
  New internal routes need matching hosting configuration.
- Older charge rollout instructions intentionally disable the scheduler during
  initial activation. They are not instructions to disable the already-enabled
  production scheduler today.
- Database TLS handling has a Render-internal-host exception in current code;
  do not assume every deployment uses the historical Supabase setup.

Some older conversation documents are not versioned in this checkout:
`APPROVAL_REVIEW_MANUAL_QA.md`, `APPROVAL_RECONCILIATION_2026-10-28.md`, and the
cashier-savings QA/result files. Do not claim they are available after cloning.

The historical `DCLA_06_ACTIVATION_HANDOFF.md` and
`DCLA_06_PRODUCTION_DEPLOYMENT_NOTES.md` can be inspected from
`feature/penalty-past-due-v2`, if that ref is available. Their activation-era
status must not override the later November 15 evidence.

## 4. System Overview and Financial Boundaries

### Stack and deployment

- Frontend: React 18, TypeScript, MUI, Vite; package in `client/`.
- Backend: NestJS 11, TypeORM, PostgreSQL; package in `server/`.
- Auth: JWT access/refresh tokens; global authentication and role guards.
- Money helpers: `server/src/common/money.ts`, Decimal.js, two decimal places,
  `ROUND_HALF_UP`. Reuse these rather than raw floating-point arithmetic.
- Business dates: date-only helpers and Asia/Manila financial business dates.
  Do not let the new machine's timezone change contractual date calculations.
- API routes normally start with `/api`; health endpoints do not.
- Production frontend last identified as `https://dclasolutions.com`.
- Backend last identified as `https://dcla-loan-solutions-nl1d.onrender.com`.
- Readiness URL: `https://dcla-loan-solutions-nl1d.onrender.com/health/ready`.
  It executes a database check; `/health` is only liveness.
- Netlify hosts the frontend; Render hosts the API. Local development uses a
  separate Supabase development database identified by the user as dummy data.
  Hosting the API on Render does not establish which database a local URL uses.

### Roles — inspect code, not just button visibility

- `superadmin`: account administration; not a universal business-role override.
- `admin`: operational business access, including waivers and approvals.
- `manager`: approvals, portfolio/dashboard, and waivers.
- `cashier`: collection/payment entry, reversal requests, savings operations.
- `loan processor`: member, center, and loan setup; relevant read access.

Source of truth:

- `server/src/auth/roles.constants.ts`
- `server/src/auth/roles.guard.ts`
- `client/src/features/auth/access.ts`

Waiver routes require manager access; the backend's operational-admin override
also permits admins. Cashiers must not gain waiver, borrower-creation,
loan-creation, or center-creation permissions through this change.

### Data flow

```text
Cashier posts payment
  -> pending repayment + collection batch
  -> authorized approval
  -> charge allocation + contractual repayment allocation
  -> loan/schedule/savings updates and derived collection summaries
```

Key records:

- `repayment`: payment/reversal events with approval metadata.
- `collection_batch`: center/date approval grouping.
- `collection`: member/day read model, not authoritative payment history.
- `loan_repayment_schedule` and `loan_repayment_allocation`: installment dues
  and the exact approved contractual allocations.
- `savings`: savings event history and reversal provenance.
- `loan_charge_ledger`: charge accrual/payment/payment-reversal history.
- `LoanWaiver` / `loan_waiver`: waiver records used by reconciliation.

Non-negotiable rules:

1. Pending/rejected repayments must not post money to balances or schedules.
2. Approval allocates enrolled-loan money to penalty, then PDI, then the
   contractual loan. Savings components follow their existing separate rules.
3. Contractual `loan.balance` and `loan.amountPaid` exclude charge money.
4. A waiver is not a cash receipt, repayment, refund, or savings transaction.
5. Reversals reference the original approved payment and undo its actual
   allocations. Do not bypass this by editing counters directly.
6. Preserve legacy-loan isolation and immutable policy enrollment.
7. Keep financial updates and their audit records in one transaction under
   the relevant loan lock. Locking alone is not request idempotency.
8. Do not delete financial history or manually alter production paid/accrued
   amounts to make a screen look correct.

## 5. Active Feature: Percentage Waivers for Outstanding Penalties

### Why this task exists

The client initially asked about staff-side late-posting penalties, including
paid penalties. We explained the difference between waiving unpaid charges
and correcting already-paid allocations. The client chose remaining unpaid
charges for this increment and requested 25%, 50%, 75%, and full waiver options.

Paid-penalty correction remains deferred, not solved by these presets.

### Locked scope

Include:

- 25%, 50%, 75%, and Full/100% penalty presets.
- Base the calculation on the current unpaid penalty:
  `max(0, penaltyAccrued - penaltyPaid - penaltyWaived)`.
- Preview current penalty outstanding, amount to waive, and remaining penalty.
- Authorized manager/admin confirmation with a recorded reason and history.
- Protection against stale previews, duplicate clicks, and request retries.
- Existing API compatibility and existing PDI waiver functionality.

Exclude:

- Paid-penalty refunds, reallocations, or automatic credits to regular payments.
- Editing payment dates, approved repayment history, or collection dates.
- Penalty/PDI formulas, scheduler behavior, or eligibility changes.
- Automatically including PDI in Full penalty waiver.
- Insurance, accounting-branch integration, and unrelated finance refactors.

The UI must say **Full penalty waiver**, not imply that the entire debt or PDI
will be waived. Existing separate PDI waiver behavior must continue to work.

### Acceptance example

```text
Penalty accrued:           PHP 400.00
Already paid:              PHP 200.00
Previously waived:         PHP   0.00
Current unpaid penalty:   PHP 200.00
Selected percentage:             50%
New waiver:               PHP 100.00
Remaining unpaid penalty: PHP 100.00
```

Afterward: accrued remains 400, paid remains 200, waived becomes 100.
Contractual balance, amount paid, repayments, and savings do not change.
PDI does not change unless an explicit separate PDI waiver was requested.

### Existing implementation, verified at this snapshot

Read in this order:

1. `client/src/features/loans/pages/LoanWaiversPage.tsx`
   - `openWaiverDialog` captures a selected candidate snapshot.
   - `handleApplyWaiver` parses manually entered amounts and calls the API.
   - Existing inputs: PDI amount, penalty amount, optional reason.
   - `submitting` disables confirmation while a request is in progress.
2. `client/src/features/loans/api.ts` and `types.ts`.
3. `server/src/loans/loans.controller.ts`.
4. `server/src/loans/dto/apply-loan-waiver.dto.ts`.
5. `server/src/loans/loans.service.ts`:
   `getOutstandingWaiverBuckets`, `getWaiverCandidates`, `applyWaiver`, and
   `applyWaiverWithinTransaction`.
6. `server/src/loans/entities/loan-waiver.entity.ts`.
7. `server/src/loans/loan-charges.service.ts`, especially `reconcile`.

Current API:

```text
GET  /api/loans/waivers/candidates
GET  /api/loans/:id/waivers
POST /api/loans/:id/waivers
```

Existing request contract:

```json
{
  "penaltyWaiver": 100,
  "pastDueInterestWaiver": 0,
  "reason": "Authorized adjustment"
}
```

Both monetary fields and reason are optional in the current DTO, but at least
one positive amount is required by the service. The DTO caps reason length at
1,000 characters. Preserve existing callers while defining any new fields.

The service already uses a transaction and pessimistic loan write lock, reloads
the loan, requires active/eligible status, validates amounts against current
outstanding buckets, updates waived counters, and saves a `LoanWaiver` row.
History includes actor, timestamp, reason, component amounts, and before/after
balances. Those before/after balances combine contractual balance plus charges;
they are not penalty-only bases.

It may mark the loan paid when contractual balance and all remaining charges
are zero. Preserve this legitimate completion behavior.

`LoanWaiver` currently has no percentage, penalty-basis, or durable request-key
fields. Current reconciliation sums waiver rows separately from charge-ledger
events. Do not invent a charge-ledger event type without reviewing every reader,
database constraint, reversal path, and reconciliation branch.

### Safety gaps the new implementation must address

- **Stale preview:** 50% of PHP 200 previews PHP 100. If another operation makes
  outstanding PHP 150, accepting the old PHP 100 amount is no longer the approved
  50%. The current simple maximum check would still accept it.
- **Duplicate partial waiver:** two PHP 50 requests against PHP 200 can both pass
  under a lock. The lock serializes them; it does not identify a retry.
- Frontend-only presets and disabled buttons cannot protect API callers,
  multiple tabs, concurrent managers, timeouts, or retries.

### Design decisions to make together before coding

1. Make the server authoritative for percentage calculation using Decimal.js.
2. Define an additive request/preview contract with the selected percentage,
   reviewed balance/version information, and a stable operation identifier.
   These are proposed concepts, not already implemented field names.
3. Re-read and validate under the existing loan lock. Reject a stale preview
   clearly, refresh it, and require fresh confirmation; do not silently substitute
   a different amount.
4. Persist duplicate-request protection with a database uniqueness guarantee or
   another reviewed durable design. A retry must not apply another waiver;
   reusing a key with different intent must not silently succeed.
5. Assess a nullable, additive migration for idempotency and percentage/basis
   audit metadata. **Do not promise that no migration is required.** Preserve
   historical rows and legacy request compatibility.
6. Require a meaningful reason for the new percentage flow without accidentally
   breaking existing PDI/manual callers. Decide the validation explicitly.
7. Handle a rounded-zero waiver without creating a meaningless history row.
   Use existing half-up cent rounding consistently in preview and persistence.
8. Coordinate with the owner of DCLA-08 before integration if that work is still
   intended. Do not expand this task into a general accounting rewrite.

### Exact teaching checkpoint where we stopped

No code was assigned for implementation yet. The last guided exercise was to
trace UI -> API -> controller/DTO/guards -> service transaction -> history.

The learner was asked:

1. Where does today's waiver amount come from, and where is outstanding checked?
2. Why is submitting an old PHP 100 preview unsafe if a 50% base changed from
   PHP 200 to PHP 150?

Clarify that today's amount is manually entered in the UI; the backend already
calculates the authoritative outstanding bucket and validates that amount.
There is no existing percentage calculation to reuse.

Next: discuss the request contract and migration tradeoffs, then add focused
backend tests before introducing the UI buttons.

### Required verification and release work

- Each percentage, including Full; prior paid and prior waived amounts.
- Cent boundaries and zero outstanding; reject invalid percentages/amounts.
- Manager/admin success; cashier/loan-processor rejection through the API.
- Separate PDI-only and combined explicit requests retain existing behavior.
- Full penalty leaves unrequested PDI untouched.
- Stale quote after payment, waiver, or accrual; no silent recomputation.
- Duplicate clicks, retries, conflicting-key payloads, and concurrent managers.
- Transaction rollback produces neither partial counters nor orphaned audit rows.
- Old API requests and historical waiver rows remain compatible.
- Reconciliation matches; paid/accrued amounts and unrelated records unchanged.
- Completion/reloan checks retain existing settlement rules.

Create new development-only fixtures separately for 25%, 50%, 75%, and Full,
plus stale/zero/rounding/PDI cases. Keep manual and automated fixtures separate,
use synthetic identities, record IDs and expected values, and do not recycle
previously consumed fixture scripts blindly.

Run targeted tests, relevant regression tests, full suites with honest blocker
reporting, both builds, and lint. Provide a manual QA guide and demonstration.
Get client confirmation of the demonstrated behavior, then open/review a PR
into `v2.0.0` before merging or deploying.

Suggested feature commit:
`feat(waivers): add percentage presets for outstanding penalties`.

## 6. Parked Feature: In-House Insurance Monitoring

Branch: `feature/DCLA-inhouse-insurance` at `cdd370b`.
Its only additional file is `INSURANCE_MONITORING_IMPACT_ASSESSMENT.md`.
There are no insurance tables, migrations, endpoints, or UI in that commit.
The full assessment is not present on the presets branch; this section retains
the important context without requiring a branch switch.

Client intent:

- Existing loan members are the insured clients.
- Replace fragmented Google Sheets viewing with one monitoring view.
- Record enrollment, premium/payment information, expiry, and renewals.
- Described as a six-month term with 60-day contestability.
- Display a renewal reminder, including during reloan when appropriate.
- General viewing requested; cashier may encode enrollments/renewals subject
  to authorized confirmation. Exact role matrix is not finalized.
- Budget discussed was PHP 6,000. Treat that as a constraint for a lean
  monitoring MVP, not approval for every idea in the earlier assessment.

The supplied sheet screenshot showed membership number, name, center, payment
(examples PHP 400), enrollment date, valid-until date, and status. No live Sheet
or formulas were accessed.

Important unresolved date issue: examples appear to be **180 days**, not six
calendar months: July 22, 2026 -> January 18, 2027; August 31 -> February 27.
Confirm the formula and inclusive expiry boundary before implementation.

Also confirm:

1. What 60-day contestability means and whether it resets on renewal/lapse.
2. Early/late renewal start dates and duplicate/overlap rules.
3. Whether premiums are information-only logs or actual money collection.
   Recommend logs only for the first version; no automatic deductions.
4. Cashier submission, approver roles, and whether self-confirmation is allowed.
5. Whether “new member” means insurance enrollment for an existing borrower,
   not permission for a cashier to create a new lending member.
6. Membership-number assignment and continuity on renewal.
7. Whether historical import is included; if so obtain an export, mapping, and
   reviewed dry run. An ACTIVE spreadsheet cell is not approval provenance.

Recommended architecture, still a proposal:

- Member-linked enrollment/coverage terms, not an expiry column on each loan.
- Renewals preserve prior terms; pending renewal does not replace valid coverage.
- Additive schema with appropriate constraints and recorded confirmation history.
- Restricted existing-member lookup for cashier; do not expose borrower creation.
- Date-derived monitoring status on read, separate from approval state. No
  background scheduler is needed merely to show an expired date.
- Non-blocking insurance reminder during reloan. Do not change loan eligibility,
  balances, savings, net release, penalties, or allocation.
- No claims, benefit decisions, automatic renewal, SMS, AI, or automatic premium
  accounting unless separately agreed. Limit personal information to monitoring.
- Add React and Netlify internal-route configuration together.

Regression must prove insurance activity does not mutate lending finances.
Keep this work separate from the waiver PR.

## 7. Deferred: Paid-Penalty Corrections

The client reported staff-side late posting and asked about reversing paid
penalties as well as accrued amounts. An unpaid waiver does not transfer past
penalty payments into the regular loan.

A future correction flow would need verified receipt dates, affected accounts,
allocation preview, authorization, an auditable compensating operation, and
idempotency. It must address closed loans, later repayments, and savings effects.

The current repayment reversal undoes the original payment as a whole, including
its actual contractual/savings/charge effects. It is not a paid-penalty-only
correction tool. Do not edit paid counters or payment dates directly in SQL.

The client's choice to handle remaining unpaid charges first does not establish
that all historical charge allocations were correct. It only defers that work.

## 8. Already Implemented Work — Do Not Rebuild It

| Area | Existing baseline evidence |
| --- | --- |
| New-loan penalty/PDI enrollment, ledger, sweep, waivers | DCLA-06 v2 source and migration `1789344000000-AddLoanChargePolicyAndLedger.ts` |
| Cashier savings access in Collections | `bf1afe0`; uses the existing savings dialog for deposits/withdrawals without granting Members-page access |
| Borrower identity and invalid-posting review before approval | `b677677`; names, posting/loan references, status/balance warnings, CSV, disabled invalid approval |
| Excess payment prevention with valid advances preserved | `4b618da`; API-authoritative cash limit and pending reservations, plus cashier validation |
| Combined savings use and savings deposit in a repayment | `f3f1946`; includes migration `1794096000000-AddRepaymentSavingsDeposit.ts` |
| Improved approval breakdown | `bc26a41`; current inspected HEAD |

The newer combined-savings changes are part of this baseline. Do not revert them
by copying an older payment-dialog implementation or relying solely on older QA
counts. Migration presence in source does not prove application to any database.

Cashier advance/double payments are allowed up to the server's remaining payable
capacity, not artificially capped at one weekly installment. Final payment must
not exceed that capacity. Legitimate charges can make it exceed contractual
balance; pending postings reserve capacity. The payment-limit GET projects
charges and rolls back that projection rather than persisting an accrual.

The original production approval incident involved a pending payment against an
already-paid loan and incorrect amounts. The UI/validation improvements prevent
or reveal those cases; they do not repair existing historical postings. Do not
repost against a settled loan without reconciling what actually happened.

## 9. Production Charge Policy and Automation Context

Client-approved original activation date: **October 11, 2026**. Enrollment is
server-stamped for qualifying newly released loans/reloans; existing null-policy
loans stay Legacy / Not Applicable. Each enrolled loan has its own release-based
effective date, not necessarily October 11.

Confirmed business rules to preserve:

- Installment unpaid or partially paid at its Friday cutoff incurs a weekly
  penalty; a full installment is required to avoid it.
- Weekly tier: below PHP 1,000 -> PHP 50; PHP 1,000 to below PHP 2,000 -> PHP 100;
  PHP 2,000 and above -> PHP 200.
- Code treats Friday as the cutoff date and assesses after it has passed.
  Preserve date-only boundary behavior rather than reinterpreting midnight.
- Weekly penalties stop at maturity. Starting the day after final scheduled due
  date: one-time 30% remaining-principal penalty plus daily simple PDI at
  `remaining principal * 10% / 30`.
- PDI does not compound; its principal basis decreases after approved principal
  payments. All penalty/PDI settlement rules remain unchanged by presets.
- The client said actual on-time receipts posted late by staff should not incur
  charges. Existing historical paid corrections for this are not solved by the
  new presets; see section 7.

### November 15 operational incident and resolution

The production scheduler was still disabled after the earlier controlled rollout.
The client noticed missing charges on an enrolled loan. A manual catch-up sweep
shown in Render logs reported:

```text
source=manual scanned=46 processed=46 charges=20 failed=0
```

The page then showed 14 loans with outstanding charges. Sample histories were
reviewed: PHP 50 for one missed installment below PHP 1,000; PHP 300 for three
eligible missed PHP 1,970 installments. These counts are historical snapshots,
not today's expected population. The Waivers page lists affected loans, not a
list of only the member first reported by the client.

After explicit client authorization, the user enabled
`LOAN_CHARGE_SCHEDULER_ENABLED=true` and redeployed Render. Screenshots showed:

```text
source=scheduler scanned=46 processed=46 charges=0 failed=0
/health/ready -> {"status":"ok"}
```

Zero new charges on that run was consistent with the prior catch-up, not proof
of a failure. Do not rerun activation as if it were still pending. Current
production state must be rechecked if needed, without modifying it implicitly.

The worker normally polls at one-hour intervals, coordinates through a
PostgreSQL advisory lock, and uses deterministic ledger keys. Manual sweeps
can post charges even with the scheduler disabled; repayment approval can also
catch up due charges. The scheduler flag is **not** a universal financial-write
kill switch.

UI distinctions:

- Waivers -> History is waiver history.
- Members -> View Loan -> loan history shows charge events and schedule.
- Ledger reconciliation: Matched compares stored counters to underlying records;
  it does not prove every possible due charge was assessed or that receipt dates
  were correct.
- Waivers Total Outstanding is outstanding charges, not contractual balance plus
  charges. Never infer a payoff total from that column alone.

## 10. MacBook Setup and Development Database Access

### Transfer what Git does not contain

On the Windows checkout, `server/.env` exists and is ignored. `client/.env` does
not exist; development currently has a localhost API fallback. Transfer the
development environment privately, not through Git, chat, screenshots, or this
handoff. Do not reuse Render production secrets.

Temporary QA scripts/state/credentials are also ignored:

- `node_modules/.cache/dcla-cashier-limit-qa/`
- `node_modules/.cache/dcla-approval-manual-qa/`

They do not arrive with a clone, and reinstalling dependencies may remove them.
Do not copy Windows `node_modules` to macOS. Recreate reviewed, portable fixture
helpers if needed; keep credentials and consumed fixture state private.

Both local feature branches may need publishing or a separate Git bundle before
switching machines. The new handoff itself must also be committed/pushed or
copied securely; an untracked Markdown file will not appear in a clone.

### Inspect the checkout first

```bash
pwd
git status --short
git branch -avv
git log -5 --oneline
node --version
npm --version
```

After authorized remote access, fetch refs and verify that the intended feature
branch is available. Do not force-reset, discard local work, merge a stale
branch, or change `v2.0.0` merely to get a clean tree.

Use Node **>=20.19.0 and <21**, as both package manifests require. If already
using nvm, select Node 20; this is not an instruction to install a second Node
manager. Windows used a cached Node binary because its default Node was newer;
that Windows absolute path has no relevance on the Mac.

Install dependencies separately:

```bash
(cd server && npm ci)
(cd client && npm ci)
```

The root package is not a combined application launcher. Run server/client
commands in their own directories. Check for applicable `AGENTS.md` files on
the Mac; none were found in this inspected repository snapshot.

### Configure a controlled local process before starting it

Keep these values development-only, alongside privately supplied database/JWT
configuration:

```env
NODE_ENV=development
PORT=3000
CLIENT_URL=http://localhost:5173,http://127.0.0.1:5173
TYPEORM_SYNC=false
TYPEORM_RUN_MIGRATIONS=false
LOAN_CHARGE_SCHEDULER_ENABLED=false
SMS_ENABLED=false
SMS_WORKER_ENABLED=false
```

Check effective shell variables as well as the file; existing shell variables
can override dotenv values. Disable workers before application startup, not
after. These local settings are not instructions to change Render.

Enrolled-loan fixtures later require both
`NEW_LOAN_OVERDUE_CHARGE_POLICY_VERSION=DCLA_2026_V1` and a deliberate valid
development `OVERDUE_CHARGE_POLICY_ACTIVATION_DATE`. Configure the pair together
when planning fixtures. Do not copy/reset the production activation date.

### How the earlier session accessed Supabase

```text
Terminal -> Node.js helper -> pg driver -> development PostgreSQL
                         -> authenticated local NestJS API for normal operations
```

The old cashier QA helper parsed `server/.env` with `dotenv`, used `pg.Client`
with `DATABASE_URL`, provisioned dedicated development test accounts, created
members/loans/payments through the local API, then queried persisted records.
It did not require a special Supabase MCP connection or a service-role API key.

The Mac needs the real development credentials, installed dependencies, terminal
execution, and network access to the configured endpoint. A prompt cannot grant
missing permissions or invent the database password.

Before writes:

1. Confirm the database project's identity with the developer using non-secret
   metadata. `NODE_ENV=development` alone does not prove database isolation;
   neither does a shared Supabase pooler hostname.
2. Resolve `.env` explicitly from the intended checkout and inspect the project's
   connection/TLS configuration, not guessed sample URLs.
3. Test connectivity using a minimal SELECT-only query with a timeout, preferably
   in a read-only transaction. Close the client afterward.
4. Report sanitized errors: missing configuration/package, sandbox/network denial,
   DNS failure, authentication, TLS, or insufficient privileges.
5. Do not print a full connection string, disable certificate verification,
   reset credentials, or start workers as a connectivity workaround.
6. Stop before fixture creation until the target and fixture plan are approved.

Database configuration files:

- `server/src/config/database.config.ts`
- `server/src/config/environment.ts`
- `server/src/data-source.ts`

### Starting the local application

After confirming the development target and worker settings:

```bash
cd server
npm run build
npm run migration:show
```

`migration:show` reads migration state using the compiled data source. Review
pending migrations first. Do not automatically run `migration:run`; it writes
schema/data and needs a reviewed target and plan.

Then, in separate terminals:

```bash
# Backend, from server/
npm run start:dev

# Frontend, from client/
npm run dev
```

Local readiness: `http://localhost:3000/health/ready`.
Development frontend default: `http://localhost:5173`.
The development API defaults to `http://localhost:3000/api`. If using a different
backend port, set public `VITE_API_URL` in the client environment and ensure the
backend allows that frontend origin. Never put database/JWT secrets in Vite env.

Earlier isolated QA processes used 3001/5175 or 3002/5176. Those are historical
choices, not servers guaranteed to exist on the Mac. Helper URLs and browser
configuration must match the processes actually started.

## 11. QA Evidence, Test Commands, and Limitations

Historical, not freshly rerun:

- DCLA-06 October 7 report: 184 frontend tests and 260 backend behavioral tests,
  with an unrelated backend test compilation failure documented separately.
- Cashier validation guide: 295 frontend tests across 55 files; 370 backend tests
  across 55 suites passed, but the full backend command still exited nonzero
  because `server/src/common/pagination-limits.spec.ts:16` had TS2769.
- That guide records actual Chrome, development API, concurrency, persistence,
  savings, and stale-quote checks, not just mocked unit tests.
- The later combined-savings and approval-breakdown commits postdate parts of
  that evidence. Old counts are not a green baseline for today's checkout or
  proof that percentage waivers work.

Reproduce the baseline on the Mac and report exact current results. Do not
silently fix unrelated tests or report the full suite as passing when a suite
failed to compile. Do not call the application flawless or zero-risk.

Useful existing tests:

- `server/src/loans/loans.service.spec.ts`
- `server/src/loans/loans.controller.spec.ts`
- `server/src/loans/loan-charges.service.spec.ts`
- `server/src/loans/loan-charge-calculations.spec.ts`
- `server/src/loans/loan-charge-policy.service.spec.ts`
- `server/src/loans/loan-charge-sweep.service.spec.ts`
- `server/src/auth/roles.guard.spec.ts`
- `server/src/repayments/repayment-submission.service.spec.ts`
- `server/src/repayments/repayment-savings-deposit.service.spec.ts`
- `client/src/features/collections/components/PaymentDialog.test.tsx`
- `client/src/features/collections/components/CashierSavings.test.tsx`
- `client/src/features/repayments/approvalReview.test.ts`
- `client/src/features/repayments/pages/RepaymentApprovalsPage.test.tsx`

There is no `LoanWaiversPage.test.tsx` in this snapshot. Add appropriate tests
alongside existing frontend patterns; do not assume it is covered already.

Examples, after dependencies and configuration are ready:

```bash
# Targeted backend, from server/
npm test -- --runInBand src/loans/loans.service.spec.ts src/loans/loans.controller.spec.ts src/loans/loan-charges.service.spec.ts src/auth/roles.guard.spec.ts

# Full backend and build, from server/
npm test -- --runInBand
npm run build

# Full frontend, from client/
npm test -- --maxWorkers=2
npm run lint

# Build-only validation, from client/: no real API is contacted by this URL
VITE_API_URL=https://example.invalid/api npm run build
```

For local interactive development, use the actual local API URL, not the
build-only placeholder. Production builds require an HTTPS API URL ending `/api`.

Backend `npm run lint` includes `--fix`, so it can modify unrelated files.
Prefer `npx eslint <changed-paths>` first and review any formatter diff.

Real-PostgreSQL e2e tests use explicit opt-ins and `TEST_DATABASE_URL`. Read each
test's guards before running it. Use an isolated disposable test database/schema,
not production or an unreviewed shared development target. A skipped database
suite is not proof that persistence/concurrency passed.

Old fixtures: `QA CASHIER LIMIT 1029 - MANUAL` used October 29, 2026 and synthetic
members Alma QA Final, Ben QA Advance, Cora QA Savings, Dino QA Pending, and
Grace QA Charges. Automated fixtures were separate and consumed. Current balances
and charge quotes may have changed; do not assert original values or rerun seed
mutations without inspecting state. Create fresh waiver-specific fixtures instead.

## 12. Deployment and Production Safety

- Feature work stays on its own branch. Target PR is `v2.0.0`; do not commit,
  push, merge, or deploy without the developer's explicit instruction.
- Render/Netlify previously deployed release changes automatically. Verify their
  current connected branch, build filters, and auto-deploy settings. A frontend-only
  change does not prove Render will or will not deploy.
- Render build is documented as `npm ci --include=dev && npm run build`,
  pre-deploy `npm run migration:run`, start `npm run start:prod`.
- Keep production schema synchronization/startup migrations disabled. Review a
  new additive waiver migration before promising a configuration-free release.
- Source includes both charge migration `1789344000000` and later repayment
  savings-deposit migration `1794096000000`. Confirm actual target migration state;
  this handoff did not query either database.
- Review backup/restore readiness before production schema changes. A historical
  development QA snapshot is not a current production backup.
- Client approval of the intended scope is not approval of unseen implementation.
  Demonstrate percentage behavior and obtain confirmation before release.
- Preserve production activation/enrollment settings. Do not turn the scheduler
  off/on merely because an older runbook says to do so for initial rollout.
- Verify readiness, errors, permissions, legacy/enrolled isolation, waiver history,
  and reconciliation after an authorized deployment. Do not post dummy financial
  transactions in production as a smoke test.
- An emergency scheduler stop does not undo posted charges or stop every other
  charge-writing path. Preserve history and use a reviewed recovery plan.
- Never run migration `down` on populated financial-ledger tables as an ad hoc
  rollback. Application rollback must remain schema-compatible.

## 13. Transfer Checklist Before Leaving Windows

- [ ] Review this document for accuracy and omissions.
- [ ] Commit/push this document on the feature branch, or transfer the file
      directly. Nothing has been committed or pushed by the handoff preparation.
- [ ] Confirm both feature branches are available remotely, or export a Git
      bundle through an approved private channel. Do not rely on local branch names.
- [ ] Transfer development `.env` privately; verify it points to the intended
      development database. Never place it in Git or in a Codex prompt.
- [ ] Decide whether old private QA helper/state files need secure transfer.
      Prefer fresh, portable fixtures for the new task; do not transfer dependencies.
- [ ] Ensure the Mac checks out the intended feature branch rather than default
      `master`, installs Node/dependencies, and disables local workers before start.
- [ ] Feed the new conversation the prompt below and this document.

To inspect remote branch availability without pushing:

```bash
git ls-remote --heads origin feature/penalty-waiver-presets feature/DCLA-inhouse-insurance
```

If the developer elects to publish, review/stage this document and commit it on
the current feature branch, then push that branch. Publish the insurance branch
separately if needed. Do not merge either into the release just to transfer it.

## 14. Ready-to-Paste Prompt for the New Codex Conversation

```text
We are continuing DCLA-Loan-Solutions on a MacBook. Read
DCLA_PROJECT_HANDOFF_2026-11-28.md completely, then inspect the current checkout
and relevant source. Treat the document's Git and production facts as dated
evidence, not as current live state.

I am learning as a junior full-stack engineer. Teach one small step at a time,
let me implement changes, and review them before proceeding. Do not implement
the entire feature autonomously, create/switch branches, overwrite work, commit,
push, run migrations, seed data, or deploy without my explicit instruction.

Our active task is feature/penalty-waiver-presets: 25%, 50%, 75%, and Full
waivers of current unpaid penalties only, with preview, manager/admin authority,
reason/history, stale-preview protection, and durable duplicate protection.
Preserve existing API compatibility and separate PDI waiver behavior. Full penalty
does not include PDI. Paid-penalty correction and insurance are deferred.

The last verified branch matched v2.0.0 at bc26a41 and had no percentage feature
implementation yet. Recheck actual Git/source status before assuming that holds.
The next teaching step was to design the backend request/preview contract and
assess migration/idempotency needs, not simply add frontend percentage buttons.

Also flag the unmerged DCLA-08 accounting branch for ownership/status clarification;
do not cherry-pick or merge it. Insurance has an assessment-only branch and still
needs business-date/scope clarification when we return to it.

First report the branch, working-tree state, implementation status, missing
prerequisites, and the next small learning step. Inspect applicable AGENTS.md.
Read architecture/collections docs, but use current role, routing, database,
and financial code where prose is outdated.

For database setup, inspect server/.env privately and verify the intended
development project before any connection or writes. Never print secrets.
Use the existing pg/dotenv/TypeORM tooling; no special Supabase MCP is required.
Old QA helpers under ignored node_modules/.cache do not arrive through Git.
Keep local SMS workers, the charge scheduler, schema sync, and automatic
migrations disabled. Respect actual execution/network permissions and report
sanitized blockers rather than guessing credentials or weakening TLS.

Production automatic charges were enabled with client approval on November 15;
do not repeat initial activation or change that system's settings. Do not claim
tests passed or production is safe based only on historical QA reports.
```
