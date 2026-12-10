import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddInsuranceRequestExistingValidUntil1796922000000
  implements MigrationInterface
{
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "insurance_coverage_request"
      ADD COLUMN "existingValidUntil" date,
      ADD CONSTRAINT "CHK_insurance_request_existing_valid_until" CHECK (
        "existingValidUntil" IS NULL OR (
          "kind" = 'enrollment' AND "membershipNumber" IS NOT NULL
          AND "proposedOn" IS NOT NULL
          AND "existingValidUntil" BETWEEN "proposedOn" AND DATE '9999-12-31'
        )
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "insurance_coverage_request" DROP COLUMN "existingValidUntil"
    `);
  }
}
