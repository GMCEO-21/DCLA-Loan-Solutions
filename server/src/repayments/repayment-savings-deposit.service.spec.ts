/* eslint-disable @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/require-await, @typescript-eslint/unbound-method */
import { EntityManager, Repository } from 'typeorm';
import { Center } from '../centers/entities/center.entity';
import { Collection } from '../collections/entities/collection.entity';
import { Loan } from '../loans/loan.entity';
import { LoanChargesService } from '../loans/loan-charges.service';
import { LoansService } from '../loans/loans.service';
import { Member } from '../members/entities/member.entity';
import { Savings } from '../savings/savings.entity';
import { SavingsService } from '../savings/savings.service';
import { CollectionBatch } from './entities/collection-batch.entity';
import { LoanRepaymentAllocation } from './entities/loan-repayment-allocation.entity';
import { LoanRepaymentSchedule } from './entities/loan-repayment-schedule.entity';
import {
  Repayment,
  RepaymentOperationType,
  RepaymentStatus,
} from './repayment.entity';
import { RepaymentsService } from './repayments.service';

function createHarness(depositAmount: number, useSavings = false) {
  const center = { id: 'center-1' } as Center;
  const member = { id: 'member-1', center } as Member;
  const loan = {
    id: 'loan-1',
    borrower: member,
    savings: useSavings ? 1540 : 500,
    weeklyPaymentAmount: useSavings ? 1630 : 100,
  } as Loan;
  const repayment = {
    id: '10000000-0000-4000-8000-000000000001',
    member,
    center,
    loan,
    amount: useSavings ? 1000 : 100,
    savingsDepositAmount: depositAmount,
    useSavings,
    status: RepaymentStatus.PENDING,
    operationType: RepaymentOperationType.PAYMENT,
    collectionDate: '2026-11-08',
    createdAt: new Date('2026-11-08T00:00:00.000Z'),
  } as Repayment;
  const manager = {
    getRepository: jest.fn((entity) => {
      if (entity === Loan) {
        return { findOne: jest.fn(async () => loan) };
      }
      throw new Error('Unexpected repository');
    }),
  } as unknown as EntityManager;
  const postingOrder: string[] = [];
  const loansService = {
    applyRepaymentWithAllocation: jest.fn().mockImplementation(async () => {
      postingOrder.push('repayment-debit');
      if (useSavings) loan.savings = 910;
      return {
        allocation: {
          contractual: {
            amount: useSavings ? 1630 : 100,
            cashPortion: useSavings ? 1000 : 100,
            savingsPortion: useSavings ? 630 : 0,
          },
        },
      };
    }),
  } as unknown as LoansService;
  const loanChargesService = {
    postDueChargesForLoan: jest.fn().mockResolvedValue(undefined),
  } as unknown as LoanChargesService;
  const savingsService = {
    depositForApprovedRepayment: jest.fn().mockImplementation(async () => {
      postingOrder.push('repayment-deposit');
      return {};
    }),
  } as unknown as SavingsService;
  const service = new RepaymentsService(
    {} as Repository<Repayment>,
    {} as Repository<Loan>,
    {} as Repository<Member>,
    {} as Repository<Center>,
    {} as Repository<Collection>,
    {} as Repository<LoanRepaymentSchedule>,
    {} as Repository<LoanRepaymentAllocation>,
    {} as Repository<Savings>,
    {} as Repository<CollectionBatch>,
    loansService,
    loanChargesService,
    savingsService,
  );
  jest.spyOn(service as any, 'ensureLoanSchedule').mockResolvedValue([]);
  jest.spyOn(service as any, 'applyRepaymentToSchedule').mockResolvedValue([]);
  const recordCollectionEntry = jest
    .spyOn(service as any, 'recordCollectionEntry')
    .mockResolvedValue({});
  jest
    .spyOn(service as any, 'markRepaymentApproved')
    .mockImplementation(async (value: Repayment) => {
      value.status = RepaymentStatus.APPROVED;
      return value;
    });

  return {
    service,
    repayment,
    loan,
    member,
    manager,
    loansService,
    savingsService,
    recordCollectionEntry,
    postingOrder,
  };
}

describe('RepaymentsService approved savings deposits', () => {
  it('posts the deposit through the same manager after loan allocation', async () => {
    const harness = createHarness(250);

    await (harness.service as any).approvePaymentRepayment(
      harness.repayment,
      harness.loan,
      harness.manager,
      '2026-11-08',
      '20000000-0000-4000-8000-000000000001',
    );

    expect(
      harness.savingsService.depositForApprovedRepayment,
    ).toHaveBeenCalledWith({
      manager: harness.manager,
      member: harness.member,
      loan: harness.loan,
      amount: 250,
      repaymentId: harness.repayment.id,
      businessDate: '2026-11-08',
      actorId: '20000000-0000-4000-8000-000000000001',
    });
    expect(harness.recordCollectionEntry).toHaveBeenCalledWith(
      expect.objectContaining({ amountApplied: 100 }),
      harness.manager,
    );
  });

  it('debits pre-existing savings before posting a separate deposit', async () => {
    const harness = createHarness(200, true);

    await (harness.service as any).approvePaymentRepayment(
      harness.repayment,
      harness.loan,
      harness.manager,
      '2026-11-08',
      '20000000-0000-4000-8000-000000000001',
    );

    expect(harness.postingOrder).toEqual([
      'repayment-debit',
      'repayment-deposit',
    ]);
    expect(
      harness.savingsService.depositForApprovedRepayment,
    ).toHaveBeenCalledWith({
      manager: harness.manager,
      member: harness.member,
      loan: harness.loan,
      amount: 200,
      repaymentId: harness.repayment.id,
      businessDate: '2026-11-08',
      actorId: '20000000-0000-4000-8000-000000000001',
    });
    expect(harness.loan.savings).toBe(910);
    expect(harness.recordCollectionEntry).toHaveBeenCalledWith(
      expect.objectContaining({ amountApplied: 1630 }),
      harness.manager,
    );
  });

  it('does not let the new deposit satisfy an insufficient starting savings balance', async () => {
    const harness = createHarness(200, true);
    jest
      .mocked(harness.loansService.applyRepaymentWithAllocation)
      .mockRejectedValueOnce(
        new Error('No savings available to cover the payment shortfall'),
      );

    await expect(
      (harness.service as any).approvePaymentRepayment(
        harness.repayment,
        harness.loan,
        harness.manager,
        '2026-11-08',
      ),
    ).rejects.toThrow('No savings available');

    expect(
      harness.savingsService.depositForApprovedRepayment,
    ).not.toHaveBeenCalled();
    expect(harness.repayment.status).toBe(RepaymentStatus.PENDING);
  });

  it('preserves repayment-only approval when the deposit is zero', async () => {
    const harness = createHarness(0);

    await (harness.service as any).approvePaymentRepayment(
      harness.repayment,
      harness.loan,
      harness.manager,
      '2026-11-08',
    );

    expect(
      harness.savingsService.depositForApprovedRepayment,
    ).not.toHaveBeenCalled();
  });

  it('propagates deposit failure so the surrounding approval transaction rolls back', async () => {
    const harness = createHarness(250);
    jest
      .mocked(harness.savingsService.depositForApprovedRepayment)
      .mockRejectedValueOnce(new Error('deposit failed'));

    await expect(
      (harness.service as any).approvePaymentRepayment(
        harness.repayment,
        harness.loan,
        harness.manager,
        '2026-11-08',
      ),
    ).rejects.toThrow('deposit failed');
    expect(harness.repayment.status).toBe(RepaymentStatus.PENDING);
  });
});
