import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInsuranceCoverageRequests1796486400000
  implements MigrationInterface
{
  name = 'CreateInsuranceCoverageRequests1796486400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "insurance_coverage_request" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "memberId" uuid NOT NULL,
        "kind" text NOT NULL,
        "status" text NOT NULL DEFAULT 'pending',
        "proposedOn" date,
        "membershipNumber" text,
        "recordedPremium" numeric(12,2),
        "expectedTermId" uuid,
        "submittedById" uuid NOT NULL,
        "createdAt" timestamptz NOT NULL DEFAULT now(),
        "decidedById" uuid,
        "decidedAt" timestamptz,
        "approvedTermId" uuid,
        CONSTRAINT "PK_insurance_request_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_insurance_request_member"
          FOREIGN KEY ("memberId") REFERENCES "member" ("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_insurance_request_submitter"
          FOREIGN KEY ("submittedById") REFERENCES "user" ("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_insurance_request_decider"
          FOREIGN KEY ("decidedById") REFERENCES "user" ("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_insurance_request_expected_term"
          FOREIGN KEY ("expectedTermId") REFERENCES "insurance_coverage_term" ("id") ON DELETE RESTRICT,
        CONSTRAINT "FK_insurance_request_approved_term"
          FOREIGN KEY ("approvedTermId") REFERENCES "insurance_coverage_term" ("id") ON DELETE RESTRICT,
        CONSTRAINT "CHK_insurance_request_kind" CHECK (
          ("kind" = 'enrollment' AND "expectedTermId" IS NULL)
          OR ("kind" = 'renewal' AND "expectedTermId" IS NOT NULL AND "membershipNumber" IS NULL)
        ),
        CONSTRAINT "CHK_insurance_request_decision" CHECK (
          ("status" = 'pending' AND "decidedById" IS NULL AND "decidedAt" IS NULL AND "approvedTermId" IS NULL)
          OR ("status" = 'approved' AND "decidedById" IS NOT NULL AND "decidedAt" IS NOT NULL AND "approvedTermId" IS NOT NULL)
          OR ("status" = 'rejected' AND "decidedById" IS NOT NULL AND "decidedAt" IS NOT NULL AND "approvedTermId" IS NULL)
        ),
        CONSTRAINT "CHK_insurance_request_proposed_on" CHECK (
          "proposedOn" BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'
        ),
        CONSTRAINT "CHK_insurance_request_number" CHECK (btrim("membershipNumber") <> ''),
        CONSTRAINT "CHK_insurance_request_premium" CHECK (
          "recordedPremium" >= 0 AND "recordedPremium" <> 'NaN'::numeric
        )
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_insurance_request_member" ON "insurance_coverage_request" ("memberId")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_insurance_request_approved_term"
        ON "insurance_coverage_request" ("approvedTermId") WHERE "approvedTermId" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        LOCK TABLE "insurance_coverage_request" IN ACCESS EXCLUSIVE MODE;
        IF EXISTS (SELECT 1 FROM "insurance_coverage_request") THEN
          RAISE EXCEPTION 'Cannot remove recorded insurance requests.';
        END IF;
        DROP TABLE "insurance_coverage_request";
      END
      $$;
    `);
  }
}
