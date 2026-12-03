import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPenaltyWaiverPresetMetadata1795996800000
  implements MigrationInterface
{
  name = 'AddPenaltyWaiverPresetMetadata1795996800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "loan_waiver"
        ADD COLUMN "requestId" uuid,
        ADD COLUMN "penaltyPercentage" smallint,
        ADD COLUMN "penaltyBasis" numeric(12,2),
        ADD CONSTRAINT "CHK_loan_waiver_preset_metadata" CHECK (
          (
            "requestId" IS NULL AND "penaltyPercentage" IS NULL
            AND "penaltyBasis" IS NULL
          ) OR (
            "requestId" IS NOT NULL AND "penaltyPercentage" IS NOT NULL
            AND "penaltyPercentage" IN (25, 50, 75, 100)
            AND "penaltyBasis" IS NOT NULL AND "penaltyBasis" > 0
            AND "penaltyWaived" > 0 AND "penaltyWaived" <= "penaltyBasis"
            AND "pastDueInterestWaived" = 0
          )
        )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_loan_waiver_request_id"
        ON "loan_waiver" ("requestId") WHERE "requestId" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        LOCK TABLE "loan_waiver" IN ACCESS EXCLUSIVE MODE;
        IF EXISTS (SELECT 1 FROM "loan_waiver" WHERE "requestId" IS NOT NULL) THEN
          RAISE EXCEPTION 'Cannot remove metadata for confirmed penalty waivers.';
        END IF;
        DROP INDEX "UQ_loan_waiver_request_id";
        ALTER TABLE "loan_waiver"
          DROP CONSTRAINT "CHK_loan_waiver_preset_metadata",
          DROP COLUMN "penaltyBasis",
          DROP COLUMN "penaltyPercentage",
          DROP COLUMN "requestId";
      END;
      $$;
    `);
  }
}
