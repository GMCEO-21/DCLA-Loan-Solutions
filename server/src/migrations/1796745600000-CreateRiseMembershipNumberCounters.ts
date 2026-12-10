import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateRiseMembershipNumberCounters1796745600000
  implements MigrationInterface
{
  name = 'CreateRiseMembershipNumberCounters1796745600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "insurance_membership_number_counter" (
        "series" text NOT NULL,
        "lastIssued" integer NOT NULL,
        CONSTRAINT "PK_insurance_membership_number_counter_series"
          PRIMARY KEY ("series"),
        CONSTRAINT "CHK_insurance_membership_number_counter_bounds" CHECK (
          ("series" = '2026' AND "lastIssued" BETWEEN 228 AND 250)
          OR ("series" = 'dated' AND "lastIssued" >= 250)
        )
      )
    `);
    await queryRunner.query(`
      INSERT INTO "insurance_membership_number_counter" ("series", "lastIssued")
      VALUES ('2026', 228), ('dated', 250)
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "UQ_insurance_rise_membership_number"
        ON "insurance_membership" ("membershipNumber")
        WHERE "membershipNumber" ~ '^(RISE-M-2026-[0-9]{6}|[0-9]{4}-[0-9]{2}-[0-9]{2}-[1-9][0-9]*)$'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        LOCK TABLE "insurance_membership_number_counter" IN ACCESS EXCLUSIVE MODE;
        IF EXISTS (
          SELECT 1 FROM "insurance_membership_number_counter"
          WHERE ("series" = '2026' AND "lastIssued" > 228)
             OR ("series" = 'dated' AND "lastIssued" > 250)
        ) THEN
          RAISE EXCEPTION 'Cannot remove the RISE membership counters after allocating numbers.';
        END IF;
        DROP INDEX "UQ_insurance_rise_membership_number";
        DROP TABLE "insurance_membership_number_counter";
      END
      $$;
    `);
  }
}
