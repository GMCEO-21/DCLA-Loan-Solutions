import type { QueryRunner } from 'typeorm';
import { AddPenaltyWaiverPresetMetadata1795996800000 } from '../migrations/1795996800000-AddPenaltyWaiverPresetMetadata';

describe('AddPenaltyWaiverPresetMetadata1795996800000', () => {
  const migration = new AddPenaltyWaiverPresetMetadata1795996800000();

  it('adds nullable metadata and protects preset request IDs and amounts', async () => {
    const query = jest
      .fn<Promise<void>, [string]>()
      .mockResolvedValue(undefined);

    await migration.up({ query } as unknown as QueryRunner);

    const [addColumns, addIndex] = query.mock.calls.map(([sql]) => sql);
    expect(addColumns).toMatch(/ADD COLUMN "requestId" uuid,/);
    expect(addColumns).toContain('"penaltyPercentage" IN (25, 50, 75, 100)');
    expect(addColumns).toContain('"penaltyWaived" <= "penaltyBasis"');
    expect(addColumns).toContain('"pastDueInterestWaived" = 0');
    expect(addIndex).toContain(
      'CREATE UNIQUE INDEX "UQ_loan_waiver_request_id"',
    );
    expect(addIndex).toContain('WHERE "requestId" IS NOT NULL');
  });

  it('locks the waiver table and checks for saved requests before dropping metadata', async () => {
    const query = jest
      .fn<Promise<void>, [string]>()
      .mockResolvedValue(undefined);

    await migration.down({ query } as unknown as QueryRunner);

    expect(query).toHaveBeenCalledTimes(1);
    const [[sql]] = query.mock.calls;
    expect(sql).toMatch(
      /ACCESS EXCLUSIVE MODE;\s+IF EXISTS \(SELECT 1 FROM "loan_waiver" WHERE "requestId" IS NOT NULL\) THEN\s+RAISE EXCEPTION[^;]+;\s+END IF;\s+DROP INDEX/,
    );
  });
});
