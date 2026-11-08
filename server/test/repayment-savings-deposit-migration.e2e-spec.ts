import { randomUUID } from 'node:crypto';
import { DataSource, MigrationExecutor, QueryRunner } from 'typeorm';
import * as dotenv from 'dotenv';
import { AddRepaymentSavingsDeposit1794096000000 } from '../src/migrations/1794096000000-AddRepaymentSavingsDeposit';

jest.setTimeout(30_000);

// Load protected target names for comparison only. Connections always use the
// explicitly configured TEST_DATABASE_URL below.
dotenv.config({ quiet: true });

const DISPOSABLE_CONFIRMATION =
  'repayment-savings-migration-test-database-is-disposable';
const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const runRequested =
  process.env.RUN_REPAYMENT_SAVINGS_MIGRATION_TESTS === 'true';

interface IsolationAssessment {
  safe: boolean;
  reason: string;
}

function normalizedTarget(value: string): string {
  const url = new URL(value);
  const port = url.port || '5432';
  return [
    url.protocol,
    url.username,
    url.hostname.toLowerCase(),
    port,
    url.pathname.replace(/\/+$/, ''),
  ].join('|');
}

function assessIsolation(): IsolationAssessment {
  if (!runRequested) {
    return { safe: false, reason: 'explicit run flag is not enabled' };
  }
  if (!testDatabaseUrl) {
    return { safe: false, reason: 'TEST_DATABASE_URL is not configured' };
  }
  if (process.env.NODE_ENV === 'production') {
    return { safe: false, reason: 'NODE_ENV is production' };
  }
  if (
    process.env.TEST_DATABASE_DISPOSABLE_CONFIRMATION !==
    DISPOSABLE_CONFIRMATION
  ) {
    return {
      safe: false,
      reason: 'the disposable-database confirmation is missing',
    };
  }

  let testTarget: string;
  let testHostname: string;
  try {
    const parsed = new URL(testDatabaseUrl);
    testTarget = normalizedTarget(testDatabaseUrl);
    testHostname = parsed.hostname.toLowerCase();
  } catch {
    return { safe: false, reason: 'TEST_DATABASE_URL is invalid' };
  }

  const protectedUrls = [
    process.env.DATABASE_URL,
    process.env.SHARED_DATABASE_URL,
    process.env.PRODUCTION_DATABASE_URL,
  ].filter((value): value is string => Boolean(value?.trim()));

  for (const protectedUrl of protectedUrls) {
    try {
      if (normalizedTarget(protectedUrl) === testTarget) {
        return {
          safe: false,
          reason: 'TEST_DATABASE_URL matches a protected database target',
        };
      }
    } catch {
      return {
        safe: false,
        reason: 'a protected database URL is invalid and cannot be compared',
      };
    }
  }

  const localTarget = ['localhost', '127.0.0.1', '::1'].includes(testHostname);
  if (!localTarget && process.env.TEST_DATABASE_REMOTE_ISOLATED !== 'true') {
    return {
      safe: false,
      reason: 'remote test databases require explicit isolation confirmation',
    };
  }

  return { safe: true, reason: 'isolated disposable target confirmed' };
}

const isolation = assessIsolation();
if (runRequested && !isolation.safe) {
  console.warn(
    `Skipping repayment savings migration integration tests: ${isolation.reason}.`,
  );
}

const describeWithPostgres = isolation.safe ? describe : describe.skip;

describeWithPostgres(
  'AddRepaymentSavingsDeposit migration against isolated PostgreSQL',
  () => {
    let dataSource: DataSource;

    beforeAll(async () => {
      dataSource = new DataSource({
        type: 'postgres',
        url: testDatabaseUrl!,
        synchronize: false,
        migrationsRun: false,
      });
      await dataSource.initialize();
    });

    afterAll(async () => {
      if (dataSource?.isInitialized) {
        await dataSource.destroy();
      }
    });

    async function withIsolatedSchema(
      test: (queryRunner: QueryRunner, schema: string) => Promise<void>,
    ): Promise<void> {
      const schema = `repayment_savings_migration_${Date.now()}_${randomUUID()
        .replaceAll('-', '')
        .slice(0, 12)}`;
      if (!/^repayment_savings_migration_\d+_[a-f0-9]{12}$/.test(schema)) {
        throw new Error('Unsafe generated test schema name');
      }

      const queryRunner = dataSource.createQueryRunner();
      await queryRunner.connect();
      try {
        await queryRunner.query(`CREATE SCHEMA "${schema}"`);
        await queryRunner.query(`SET search_path TO "${schema}"`);
        await createBaselineSchema(queryRunner);
        await test(queryRunner, schema);
      } finally {
        await queryRunner.query('SET search_path TO public');
        await queryRunner.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
        await queryRunner.release();
      }
    }

    it('adds the exact column and enum values without changing existing repayment data', async () => {
      await withIsolatedSchema(async (queryRunner, schema) => {
        const repaymentId = randomUUID();
        const loanId = randomUUID();
        const memberId = randomUUID();
        const centerId = randomUUID();
        await queryRunner.query(
          `INSERT INTO "repayment"
            ("id", "amount", "status", "loanId", "memberId", "centerId")
           VALUES ($1, 1250.50, 'pending', $2, $3, $4)`,
          [repaymentId, loanId, memberId, centerId],
        );

        await new AddRepaymentSavingsDeposit1794096000000().up(queryRunner);

        const [column] = (await queryRunner.query(
          `SELECT "data_type", "numeric_precision", "numeric_scale",
                  "is_nullable", "column_default"
           FROM "information_schema"."columns"
           WHERE "table_schema" = $1
             AND "table_name" = 'repayment'
             AND "column_name" = 'savingsDepositAmount'`,
          [schema],
        )) as Array<{
          data_type: string;
          numeric_precision: number;
          numeric_scale: number;
          is_nullable: string;
          column_default: string;
        }>;
        expect(column).toEqual(
          expect.objectContaining({
            data_type: 'numeric',
            numeric_precision: 12,
            numeric_scale: 2,
            is_nullable: 'NO',
          }),
        );
        expect(column.column_default).toContain('0');

        const [repayment] = (await queryRunner.query(
          `SELECT "amount"::text AS "amount", "status", "loanId",
                  "memberId", "centerId",
                  "savingsDepositAmount"::text AS "savingsDepositAmount"
           FROM "repayment" WHERE "id" = $1`,
          [repaymentId],
        )) as Array<Record<string, string>>;
        expect(repayment).toEqual({
          amount: '1250.50',
          status: 'pending',
          loanId,
          memberId,
          centerId,
          savingsDepositAmount: '0.00',
        });
        await expectNewEnumValues(queryRunner);
      });
    });

    it('rolls back cleanly when repayment-linked deposit data does not exist', async () => {
      await withIsolatedSchema(async (queryRunner, schema) => {
        const migration = new AddRepaymentSavingsDeposit1794096000000();
        await migration.up(queryRunner);
        await migration.down(queryRunner);

        const columns = (await queryRunner.query(
          `SELECT 1 FROM "information_schema"."columns"
           WHERE "table_schema" = $1
             AND "table_name" = 'repayment'
             AND "column_name" = 'savingsDepositAmount'`,
          [schema],
        )) as unknown[];
        expect(columns).toHaveLength(0);
        await queryRunner.query(
          `INSERT INTO "savings" ("id", "amount", "eventType")
           VALUES ($1, 100, 'manual_deposit')`,
          [randomUUID()],
        );
      });
    });

    it('blocks rollback and preserves a pending repayment deposit', async () => {
      await withIsolatedSchema(async (queryRunner, schema) => {
        const migration = new AddRepaymentSavingsDeposit1794096000000();
        await migration.up(queryRunner);
        const repaymentId = randomUUID();
        await queryRunner.query(
          `INSERT INTO "repayment"
            ("id", "amount", "status", "savingsDepositAmount")
           VALUES ($1, 1000, 'pending', 200)`,
          [repaymentId],
        );

        await expect(migration.down(queryRunner)).rejects.toThrow(
          'Rollback blocked: repayment-linked savings deposit data exists.',
        );
        await expectDepositColumn(queryRunner, schema);
        const [repayment] = (await queryRunner.query(
          `SELECT "status", "savingsDepositAmount"::text AS "deposit"
           FROM "repayment" WHERE "id" = $1`,
          [repaymentId],
        )) as Array<{ status: string; deposit: string }>;
        expect(repayment).toEqual({ status: 'pending', deposit: '200.00' });
      });
    });

    it.each(['repayment_deposit', 'repayment_deposit_reversal'])(
      'blocks rollback and preserves a %s ledger entry',
      async (eventType) => {
        await withIsolatedSchema(async (queryRunner, schema) => {
          const migration = new AddRepaymentSavingsDeposit1794096000000();
          await migration.up(queryRunner);
          const savingsId = randomUUID();
          await queryRunner.query(
            `INSERT INTO "savings" ("id", "amount", "eventType")
             VALUES ($1, $2, $3)`,
            [
              savingsId,
              eventType === 'repayment_deposit' ? 200 : -200,
              eventType,
            ],
          );

          await expect(migration.down(queryRunner)).rejects.toThrow(
            'Rollback blocked: repayment-linked savings deposit data exists.',
          );
          await expectDepositColumn(queryRunner, schema);
          const [entry] = (await queryRunner.query(
            `SELECT "eventType"::text AS "eventType", "amount"::text AS "amount"
             FROM "savings" WHERE "id" = $1`,
            [savingsId],
          )) as Array<{ eventType: string; amount: string }>;
          expect(entry).toEqual({
            eventType,
            amount: eventType === 'repayment_deposit' ? '200.00' : '-200.00',
          });
        });
      },
    );

    it('blocks rollback before DDL when a view depends on the enum column', async () => {
      await withIsolatedSchema(async (queryRunner, schema) => {
        const migration = new AddRepaymentSavingsDeposit1794096000000();
        await migration.up(queryRunner);
        await queryRunner.query(
          `CREATE VIEW "savings_event_report" AS
           SELECT "eventType" FROM "savings"`,
        );

        await expect(migration.down(queryRunner)).rejects.toThrow(
          'unexpected database dependencies',
        );
        await expectDepositColumn(queryRunner, schema);
        const views = (await queryRunner.query(
          `SELECT 1 FROM "information_schema"."views"
           WHERE "table_schema" = $1
             AND "table_name" = 'savings_event_report'`,
          [schema],
        )) as unknown[];
        expect(views).toHaveLength(1);
      });
    });

    it('records the migration once and skips normal sequential re-execution', async () => {
      await withIsolatedSchema(async (_queryRunner, schema) => {
        const migrationDataSource = new DataSource({
          type: 'postgres',
          url: testDatabaseUrl!,
          schema,
          synchronize: false,
          migrationsRun: false,
          migrations: [AddRepaymentSavingsDeposit1794096000000],
        });
        await migrationDataSource.initialize();
        const migrationRunner = migrationDataSource.createQueryRunner();
        await migrationRunner.connect();
        await migrationRunner.query(`SET search_path TO "${schema}"`);
        try {
          const executor = new MigrationExecutor(
            migrationDataSource,
            migrationRunner,
          );
          const firstRun = await executor.executePendingMigrations();
          const secondRun = await executor.executePendingMigrations();
          expect(firstRun).toHaveLength(1);
          expect(secondRun).toHaveLength(0);

          const [{ count }] = (await migrationRunner.query(
            `SELECT count(*)::int AS "count" FROM "${schema}"."migrations"
             WHERE "name" = 'AddRepaymentSavingsDeposit1794096000000'`,
          )) as Array<{ count: number }>;
          expect(count).toBe(1);
        } finally {
          await migrationRunner.release();
          await migrationDataSource.destroy();
        }
      });
    });
  },
);

async function createBaselineSchema(queryRunner: QueryRunner): Promise<void> {
  await queryRunner.query(`
    CREATE TYPE "savings_event_type_enum" AS ENUM (
      'opening_balance',
      'loan_origination_contribution',
      'reloan_contribution',
      'manual_deposit',
      'manual_withdrawal',
      'repayment_debit',
      'repayment_reversal_credit'
    )
  `);
  await queryRunner.query(`
    CREATE TABLE "repayment" (
      "id" uuid PRIMARY KEY,
      "amount" numeric(12,2) NOT NULL,
      "status" character varying NOT NULL,
      "loanId" uuid,
      "memberId" uuid,
      "centerId" uuid
    )
  `);
  await queryRunner.query(`
    CREATE TABLE "savings" (
      "id" uuid PRIMARY KEY,
      "amount" numeric(12,2) NOT NULL,
      "eventType" "savings_event_type_enum"
    )
  `);
}

async function expectNewEnumValues(queryRunner: QueryRunner): Promise<void> {
  const rows = (await queryRunner.query(`
    SELECT "enumlabel"
    FROM "pg_enum"
    WHERE "enumtypid" = 'savings_event_type_enum'::regtype
      AND "enumlabel" IN (
        'repayment_deposit',
        'repayment_deposit_reversal'
      )
    ORDER BY "enumsortorder"
  `)) as Array<{ enumlabel: string }>;
  expect(rows.map(({ enumlabel }) => enumlabel)).toEqual([
    'repayment_deposit',
    'repayment_deposit_reversal',
  ]);
}

async function expectDepositColumn(
  queryRunner: QueryRunner,
  schema: string,
): Promise<void> {
  const rows = (await queryRunner.query(
    `SELECT 1 FROM "information_schema"."columns"
     WHERE "table_schema" = $1
       AND "table_name" = 'repayment'
       AND "column_name" = 'savingsDepositAmount'`,
    [schema],
  )) as unknown[];
  expect(rows).toHaveLength(1);
}
