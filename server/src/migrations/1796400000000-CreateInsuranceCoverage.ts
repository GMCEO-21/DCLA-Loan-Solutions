import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInsuranceCoverage1796400000000
  implements MigrationInterface
{
  name = 'CreateInsuranceCoverage1796400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "insurance_membership" (
        "memberId" uuid NOT NULL,
        "membershipNumber" text NOT NULL,
        CONSTRAINT "PK_insurance_membership_member" PRIMARY KEY ("memberId"),
        CONSTRAINT "FK_insurance_membership_member"
          FOREIGN KEY ("memberId") REFERENCES "member" ("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_insurance_membership_number"
          CHECK (btrim("membershipNumber") <> '')
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "insurance_coverage_term" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "memberId" uuid NOT NULL,
        "enrolledOn" date NOT NULL,
        "validUntil" date NOT NULL,
        "suspendedOn" date,
        "recordedPremium" numeric(12,2),
        "createdAt" timestamp NOT NULL DEFAULT now(),
        "updatedAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "PK_insurance_coverage_term_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_insurance_coverage_term_membership"
          FOREIGN KEY ("memberId") REFERENCES "insurance_membership" ("memberId")
          ON DELETE RESTRICT,
        CONSTRAINT "CHK_insurance_coverage_term_dates" CHECK (
          "enrolledOn" >= DATE '0001-01-01'
          AND "validUntil" BETWEEN "enrolledOn" AND DATE '9999-12-31'
          AND ("suspendedOn" IS NULL OR "suspendedOn" BETWEEN "enrolledOn" AND DATE '9999-12-31')
        ),
        CONSTRAINT "CHK_insurance_coverage_term_premium" CHECK (
          "recordedPremium" IS NULL
          OR ("recordedPremium" >= 0 AND "recordedPremium" <> 'NaN'::numeric)
        )
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_insurance_coverage_term_member_history"
        ON "insurance_coverage_term" ("memberId", "enrolledOn", "createdAt", "id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        LOCK TABLE "insurance_membership", "insurance_coverage_term"
          IN ACCESS EXCLUSIVE MODE;
        IF EXISTS (SELECT 1 FROM "insurance_membership") THEN
          RAISE EXCEPTION 'Cannot remove recorded insurance coverage.';
        END IF;
        DROP TABLE "insurance_coverage_term";
        DROP TABLE "insurance_membership";
      END
      $$;
    `);
  }
}
