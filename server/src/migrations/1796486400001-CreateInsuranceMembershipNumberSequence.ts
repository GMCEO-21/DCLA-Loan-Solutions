import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateInsuranceMembershipNumberSequence1796486400001
  implements MigrationInterface
{
  name = 'CreateInsuranceMembershipNumberSequence1796486400001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE SEQUENCE "insurance_membership_number_seq" AS bigint
    `);
    await queryRunner.query(`
      CREATE INDEX "IDX_insurance_membership_number"
        ON "insurance_membership" ("membershipNumber")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        LOCK TABLE "insurance_membership" IN ACCESS EXCLUSIVE MODE;
        IF (SELECT is_called FROM "insurance_membership_number_seq") THEN
          RAISE EXCEPTION 'Cannot remove an insurance membership number sequence after allocating numbers.';
        END IF;
        DROP INDEX "IDX_insurance_membership_number";
        DROP SEQUENCE "insurance_membership_number_seq";
      END
      $$;
    `);
  }
}
