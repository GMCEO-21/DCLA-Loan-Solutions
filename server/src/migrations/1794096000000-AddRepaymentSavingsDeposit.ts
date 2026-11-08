import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRepaymentSavingsDeposit1794096000000
  implements MigrationInterface
{
  name = 'AddRepaymentSavingsDeposit1794096000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "repayment" ADD "savingsDepositAmount" numeric(12,2) NOT NULL DEFAULT '0'`,
    );
    await queryRunner.query(
      `ALTER TYPE "savings_event_type_enum" ADD VALUE IF NOT EXISTS 'repayment_deposit'`,
    );
    await queryRunner.query(
      `ALTER TYPE "savings_event_type_enum" ADD VALUE IF NOT EXISTS 'repayment_deposit_reversal'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    const [repaymentData] = (await queryRunner.query(`
      SELECT EXISTS (
        SELECT 1
        FROM "repayment"
        WHERE "savingsDepositAmount" <> 0
      ) AS "exists"
    `)) as Array<{ exists: boolean }>;
    const [ledgerData] = (await queryRunner.query(`
      SELECT EXISTS (
        SELECT 1
        FROM "savings"
        WHERE "eventType"::text IN (
          'repayment_deposit',
          'repayment_deposit_reversal'
        )
      ) AS "exists"
    `)) as Array<{ exists: boolean }>;

    if (repaymentData.exists || ledgerData.exists) {
      throw new Error(
        'Rollback blocked: repayment-linked savings deposit data exists. Reverting would cause financial data loss.',
      );
    }

    const enumDependencies = (await queryRunner.query(`
      WITH target_type AS (
        SELECT "oid", "typarray"
        FROM "pg_type"
        WHERE "oid" = to_regtype('savings_event_type_enum')::oid
      ), target_column AS (
        SELECT "attnum"
        FROM "pg_attribute"
        WHERE "attrelid" = 'savings'::regclass
          AND "attname" = 'eventType'
          AND NOT "attisdropped"
      ), type_dependencies AS (
        SELECT dependency."classid", dependency."objid", dependency."objsubid"
        FROM "pg_depend" dependency
        CROSS JOIN target_type
        WHERE dependency."refclassid" = 'pg_type'::regclass
          AND dependency."refobjid" = target_type."oid"
          AND NOT (
            dependency."classid" = 'pg_type'::regclass
            AND dependency."objid" = target_type."typarray"
            AND dependency."objsubid" = 0
            AND dependency."deptype" = 'i'
          )
          AND NOT (
            dependency."classid" = 'pg_class'::regclass
            AND dependency."objid" = 'savings'::regclass
            AND dependency."objsubid" = (SELECT "attnum" FROM target_column)
          )
      ), column_dependencies AS (
        SELECT dependency."classid", dependency."objid", dependency."objsubid"
        FROM "pg_depend" dependency
        CROSS JOIN target_column
        LEFT JOIN "pg_class" dependent_relation
          ON dependency."classid" = 'pg_class'::regclass
          AND dependent_relation."oid" = dependency."objid"
        WHERE dependency."refclassid" = 'pg_class'::regclass
          AND dependency."refobjid" = 'savings'::regclass
          AND dependency."refobjsubid" = target_column."attnum"
          AND NOT (
            dependency."classid" = 'pg_class'::regclass
            AND dependent_relation."relkind" IN ('i', 'I')
          )
          AND dependency."classid" <> 'pg_constraint'::regclass
      ), unsafe_dependencies AS (
        SELECT * FROM type_dependencies
        UNION
        SELECT * FROM column_dependencies
      )
      SELECT pg_describe_object(
        dependency."classid",
        dependency."objid",
        dependency."objsubid"
      ) AS "dependentObject"
      FROM unsafe_dependencies dependency
      ORDER BY "dependentObject"
    `)) as Array<{ dependentObject: string }>;

    if (enumDependencies.length > 0) {
      throw new Error(
        `Rollback blocked: savings event enum has unexpected database dependencies: ${enumDependencies
          .map(({ dependentObject }) => dependentObject)
          .join(', ')}.`,
      );
    }

    await queryRunner.query(
      `ALTER TABLE "repayment" DROP COLUMN "savingsDepositAmount"`,
    );
    await queryRunner.query(
      `ALTER TABLE "savings" ALTER COLUMN "eventType" TYPE varchar USING "eventType"::text`,
    );
    await queryRunner.query(`DROP TYPE "savings_event_type_enum"`);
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
    await queryRunner.query(
      `ALTER TABLE "savings" ALTER COLUMN "eventType" TYPE "savings_event_type_enum" USING "eventType"::"savings_event_type_enum"`,
    );
  }
}
