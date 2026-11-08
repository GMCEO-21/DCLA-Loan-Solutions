import { QueryRunner } from 'typeorm';
import { AddRepaymentSavingsDeposit1794096000000 } from '../migrations/1794096000000-AddRepaymentSavingsDeposit';

describe('AddRepaymentSavingsDeposit1794096000000', () => {
  it('adds the repayment amount and savings event types', async () => {
    const query = jest.fn().mockResolvedValue(undefined);
    const migration = new AddRepaymentSavingsDeposit1794096000000();

    await migration.up({ query } as unknown as QueryRunner);

    const sql = query.mock.calls
      .map(([statement]) => String(statement))
      .join('\n');
    expect(sql).toContain('"savingsDepositAmount" numeric(12,2)');
    expect(sql).toContain("'repayment_deposit'");
    expect(sql).toContain("'repayment_deposit_reversal'");
  });

  it('validates rollback safety before executing destructive DDL', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ exists: false }])
      .mockResolvedValueOnce([{ exists: false }])
      .mockResolvedValueOnce([])
      .mockResolvedValue(undefined);
    const migration = new AddRepaymentSavingsDeposit1794096000000();

    await migration.down({ query } as unknown as QueryRunner);

    const statements = query.mock.calls.map(([statement]) => String(statement));
    expect(statements.slice(0, 3)).toEqual([
      expect.stringContaining('"savingsDepositAmount" <> 0'),
      expect.stringContaining("'repayment_deposit_reversal'"),
      expect.stringContaining('pg_describe_object'),
    ]);
    expect(statements[3]).toContain('DROP COLUMN "savingsDepositAmount"');
  });

  it('blocks rollback before DDL when repayment deposit data exists', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ exists: true }])
      .mockResolvedValueOnce([{ exists: false }]);
    const migration = new AddRepaymentSavingsDeposit1794096000000();

    await expect(
      migration.down({ query } as unknown as QueryRunner),
    ).rejects.toThrow(
      'Rollback blocked: repayment-linked savings deposit data exists.',
    );

    expect(query).toHaveBeenCalledTimes(2);
    expect(
      query.mock.calls.some(([statement]) =>
        /\b(?:ALTER|DROP|CREATE)\b/.test(String(statement)),
      ),
    ).toBe(false);
  });

  it('blocks rollback before DDL when unexpected enum dependencies exist', async () => {
    const query = jest
      .fn()
      .mockResolvedValueOnce([{ exists: false }])
      .mockResolvedValueOnce([{ exists: false }])
      .mockResolvedValueOnce([{ dependentObject: 'view savings_report' }]);
    const migration = new AddRepaymentSavingsDeposit1794096000000();

    await expect(
      migration.down({ query } as unknown as QueryRunner),
    ).rejects.toThrow('unexpected database dependencies');

    expect(query).toHaveBeenCalledTimes(3);
  });
});
