/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return, @typescript-eslint/require-await */
import { Test, TestingModule } from '@nestjs/testing';
import { LoansService } from './loans.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Loan } from './loan.entity';
import { Member } from '../members/entities/member.entity';
import { Collection } from '../collections/entities/collection.entity';
import { Savings } from '../savings/savings.entity';
import { LoanRepaymentSchedule } from '../repayments/entities/loan-repayment-schedule.entity';
import { LoanWaiver } from './entities/loan-waiver.entity';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { EntityManager, QueryFailedError, Repository } from 'typeorm';
import { SavingsEventType } from '../savings/savings.entity';
import { LoanChargePolicyService } from './loan-charge-policy.service';
import { LoanChargesService } from './loan-charges.service';

function createLoanWriterHarness(
  seedLoans: Loan[] = [],
  enrollment: {
    version: 'DCLA_2026_V1';
    effectiveDate: string;
  } | null = null,
  policyEligible = false,
) {
  const member = { id: 'member-1' } as Member;
  const loans = seedLoans.map((loan) => ({ ...loan, borrower: member }));
  const entries: Savings[] = [];
  const waivers: LoanWaiver[] = [];
  let nextLoanId = loans.length + 1;

  const queryBuilder: any = {
    setLock: jest.fn(() => queryBuilder),
    where: jest.fn(() => queryBuilder),
    getOne: jest.fn(async () => null),
  };
  const loanRepository = {
    manager: {
      transaction: jest.fn(
        <T>(
          isolationOrWork:
            | 'READ COMMITTED'
            | ((manager: EntityManager) => Promise<T>),
          work?: (manager: EntityManager) => Promise<T>,
        ) =>
          (typeof isolationOrWork === 'function' ? isolationOrWork : work!)(
            manager,
          ),
      ),
    },
    find: jest.fn(async (options: any) => {
      const status = options?.where?.status;
      return loans
        .filter((loan) => !status || loan.status === status)
        .sort((a, b) => {
          const byDate = b.createdAt.getTime() - a.createdAt.getTime();
          return byDate || b.id.localeCompare(a.id);
        })
        .slice(0, options?.take);
    }),
    findOne: jest.fn(async (options: any) => {
      const id = options?.where?.id;
      return loans.find((loan) => loan.id === id) ?? null;
    }),
    create: jest.fn((value: Partial<Loan>) => value as Loan),
    save: jest.fn(async (loan: Loan) => {
      const existingIndex = loans.findIndex((item) => item.id === loan.id);
      if (existingIndex >= 0) {
        loans[existingIndex] = loan;
        return loan;
      }
      loan.id = `loan-${nextLoanId++}`;
      loan.createdAt ??= new Date(`2026-09-0${nextLoanId}T00:00:00.000Z`);
      loans.push(loan);
      return loan;
    }),
    update: jest.fn(async (id: string, value: Partial<Loan>) => {
      const loan = loans.find((item) => item.id === id);
      if (loan) Object.assign(loan, value);
      return { affected: loan ? 1 : 0 };
    }),
    createQueryBuilder: jest.fn(() => queryBuilder),
  };
  const savingsRepository = {
    create: jest.fn((value: Partial<Savings>) => value as Savings),
    save: jest.fn(async (entry: Savings) => {
      entry.id = `entry-${entries.length + 1}`;
      entries.push(entry);
      return entry;
    }),
  };
  const collectionRepository = { update: jest.fn().mockResolvedValue({}) };
  const waiverRepository = {
    findOne: jest.fn(
      async ({ where }: { where: { requestId: string } }) =>
        waivers.find((waiver) => waiver.requestId === where.requestId) ?? null,
    ),
    create: jest.fn((value: Partial<LoanWaiver>) => value as LoanWaiver),
    save: jest.fn(async (waiver: LoanWaiver) => {
      const saved = { ...waiver, id: `waiver-${waivers.length + 1}` };
      waivers.push(saved);
      return saved;
    }),
  };
  const scheduleRepository = {
    delete: jest.fn().mockResolvedValue({ affected: 0 }),
    create: jest.fn(
      (value: Partial<LoanRepaymentSchedule>) => value as LoanRepaymentSchedule,
    ),
    save: jest.fn(async (value: LoanRepaymentSchedule[]) => value),
  };
  const manager = {
    getRepository: jest.fn((entity) => {
      if (entity === Loan) return loanRepository;
      if (entity === Member) {
        return { findOne: jest.fn().mockResolvedValue(member) };
      }
      if (entity === Collection) return collectionRepository;
      if (entity === Savings) return savingsRepository;
      if (entity === LoanWaiver) return waiverRepository;
      if (entity === LoanRepaymentSchedule) return scheduleRepository;
      throw new Error('Unexpected repository');
    }),
  } as unknown as EntityManager;

  const loanChargesService = {
    isEligible: jest.fn().mockReturnValue(policyEligible),
    previewPaymentAllocation: jest.fn().mockReturnValue({
      eligible: policyEligible,
      cashReceived: 300,
      savingsUsed: 0,
      totalApplied: 300,
      penalty: { amount: 100, cashPortion: 100, savingsPortion: 0 },
      pastDueInterest: { amount: 20, cashPortion: 20, savingsPortion: 0 },
      contractual: { amount: 180, cashPortion: 180, savingsPortion: 0 },
      unapplied: 0,
    }),
    recordPaymentAllocation: jest.fn(async (loan: Loan) => {
      loan.penaltyPaid = 100;
      loan.pastDueInterestPaid = 20;
    }),
    getOutstanding: jest.fn().mockImplementation((loan: Loan) => ({
      penaltyOutstanding: Math.max(
        0,
        Number(loan.penaltyAccrued || 0) - Number(loan.penaltyPaid || 0),
      ),
      pastDueInterestOutstanding: Math.max(
        0,
        Number(loan.pastDueInterestAccrued || 0) -
          Number(loan.pastDueInterestPaid || 0),
      ),
      totalOutstanding: Math.max(
        0,
        Number(loan.penaltyAccrued || 0) -
          Number(loan.penaltyPaid || 0) +
          Number(loan.pastDueInterestAccrued || 0) -
          Number(loan.pastDueInterestPaid || 0),
      ),
    })),
  };
  const service = new LoansService(
    loanRepository as unknown as Repository<Loan>,
    {} as Repository<Member>,
    collectionRepository as unknown as Repository<Collection>,
    savingsRepository as unknown as Repository<Savings>,
    scheduleRepository as unknown as Repository<LoanRepaymentSchedule>,
    waiverRepository as unknown as Repository<LoanWaiver>,
    {
      resolveEnrollment: jest.fn().mockReturnValue(enrollment),
      isEligible: jest.fn().mockReturnValue(policyEligible),
    } as unknown as LoanChargePolicyService,
    loanChargesService as unknown as LoanChargesService,
  );

  return {
    service,
    loans,
    entries,
    waivers,
    loanRepository,
    waiverRepository,
    queryBuilder,
    manager,
    scheduleRepository,
    loanChargesService,
  };
}

describe('LoansService', () => {
  let service: LoansService;
  let loanRepository: {
    find: jest.Mock;
    findOne: jest.Mock;
    delete: jest.Mock;
    createQueryBuilder: jest.Mock;
  };

  const buildLoan = (
    id: string,
    status: Loan['status'],
    savings: number,
    createdAt: Date,
  ) =>
    ({
      id,
      status,
      savings,
      createdAt,
    }) as Loan;

  beforeEach(async () => {
    loanRepository = {
      find: jest.fn(),
      findOne: jest.fn(),
      delete: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LoansService,
        { provide: getRepositoryToken(Loan), useValue: loanRepository },
        { provide: getRepositoryToken(Member), useValue: {} },
        { provide: getRepositoryToken(Collection), useValue: {} },
        { provide: getRepositoryToken(Savings), useValue: {} },
        { provide: getRepositoryToken(LoanRepaymentSchedule), useValue: {} },
        { provide: getRepositoryToken(LoanWaiver), useValue: {} },
        {
          provide: LoanChargePolicyService,
          useValue: {
            resolveEnrollment: jest.fn().mockReturnValue(null),
            isEligible: jest.fn().mockReturnValue(false),
          },
        },
        {
          provide: LoanChargesService,
          useValue: {
            isEligible: jest.fn().mockReturnValue(false),
            getBalanceSummary: (loan: Loan) => ({
              eligible: false,
              loanBalance: loan.balance,
              penaltyAccrued: 0,
              penaltyOutstanding: 0,
              pastDueInterestOutstanding: 0,
              totalPayable: loan.balance,
            }),
          },
        },
      ],
    }).compile();

    service = module.get<LoansService>(LoansService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('includes the balance summary in the paginated member loans response', async () => {
    const loan = {
      ...buildLoan('loan-1', 'active', 200, new Date('2026-10-20')),
      balance: 5000,
    };
    const queryBuilder = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[loan], 1]),
    };
    loanRepository.createQueryBuilder.mockReturnValue(queryBuilder);

    expect(
      await service.findByMember('member-1', {
        status: 'active',
        page: 1,
        limit: 1,
      }),
    ).toEqual({
      items: [
        {
          ...loan,
          balanceSummary: {
            eligible: false,
            loanBalance: 5000,
            penaltyAccrued: 0,
            penaltyOutstanding: 0,
            pastDueInterestOutstanding: 0,
            totalPayable: 5000,
          },
        },
      ],
      total: 1,
      page: 1,
      limit: 1,
      totalPages: 1,
    });
  });

  describe('penalty waiver presets', () => {
    const request = {
      penaltyPercentage: 50 as const,
      expectedPenaltyOutstanding: 200,
      requestId: '8b5d1b45-2b44-4e4c-955b-03a193490db2',
      reason: 'Partial penalty relief',
    };
    const setup = (overrides: Partial<Loan> = {}, eligible = true) =>
      createLoanWriterHarness(
        [
          {
            id: 'loan-1',
            status: 'active',
            balance: 1000,
            amountPaid: 500,
            savings: 100,
            penaltyAccrued: 400,
            penaltyPaid: 180,
            penaltyWaived: 20,
            pastDueInterestAccrued: 90,
            pastDueInterestPaid: 10,
            pastDueInterestWaived: 10,
            ...overrides,
          } as Loan,
        ],
        null,
        eligible,
      );

    it.each([
      [25, 50],
      [50, 100],
      [75, 150],
      [100, 200],
    ] as const)(
      'previews and applies %i percent only to the unpaid penalty',
      async (penaltyPercentage, waiverAmount) => {
        const test = setup();
        const preview = await test.service.previewPenaltyWaiver(
          'loan-1',
          penaltyPercentage,
        );
        expect(preview).toEqual({
          penaltyPercentage,
          penaltyOutstanding: 200,
          waiverAmount,
          remainingPenalty: 200 - waiverAmount,
        });
        expect(test.loanRepository.save).not.toHaveBeenCalled();

        const result = await test.service.applyPenaltyWaiverPreset(
          'loan-1',
          { ...request, penaltyPercentage },
          'manager-1',
        );
        expect(result).toMatchObject(preview);
        expect(test.queryBuilder.setLock).toHaveBeenCalledWith(
          'pessimistic_write',
        );
        expect(test.loanRepository.manager.transaction).toHaveBeenCalledWith(
          'READ COMMITTED',
          expect.any(Function),
        );
        expect(test.loans[0]).toMatchObject({
          balance: 1000,
          amountPaid: 500,
          savings: 100,
          penaltyAccrued: 400,
          penaltyPaid: 180,
          penaltyWaived: 20 + waiverAmount,
          pastDueInterestPaid: 10,
          pastDueInterestWaived: 10,
        });
        expect(test.waivers).toEqual([
          expect.objectContaining({
            penaltyWaived: waiverAmount,
            pastDueInterestWaived: 0,
            penaltyBasis: 200,
            penaltyPercentage,
            requestId: request.requestId,
            reason: request.reason,
            waivedById: 'manager-1',
          }),
        ]);
      },
    );

    it.each([
      { penaltyPaid: 230 },
      { penaltyWaived: 70 },
      { penaltyAccrued: 450 },
    ])(
      'rejects a stale preview after a change in %j before either save',
      async (change) => {
        const test = setup(change);
        await expect(
          test.service.applyPenaltyWaiverPreset('loan-1', request, 'manager-1'),
        ).rejects.toMatchObject({
          status: 409,
          response: { code: 'PENALTY_WAIVER_PREVIEW_STALE' },
        });
        expect(test.loanRepository.save).not.toHaveBeenCalled();
        expect(test.waiverRepository.save).not.toHaveBeenCalled();
      },
    );

    it('returns the original confirmation on retry after a Full waiver closes the loan', async () => {
      const test = setup({
        balance: '0.00' as unknown as number,
        pastDueInterestAccrued: 20,
      });
      const full = { ...request, penaltyPercentage: 100 as const };
      const first = await test.service.applyPenaltyWaiverPreset(
        'loan-1',
        full,
        'manager-1',
      );
      expect(test.loans[0].status).toBe('paid');
      Object.assign(test.waivers[0], {
        penaltyBasis: '200.00',
        penaltyWaived: '200.00',
      });
      await expect(
        test.service.applyPenaltyWaiverPreset('loan-1', full, 'manager-1'),
      ).resolves.toEqual(first);
      expect(test.loanRepository.save).toHaveBeenCalledTimes(1);
      expect(test.waiverRepository.save).toHaveBeenCalledTimes(1);
    });

    it('maps a concurrent cross-loan request ID collision to a conflict', async () => {
      const test = setup();
      test.waiverRepository.save.mockRejectedValueOnce(
        new QueryFailedError(
          '',
          [],
          Object.assign(new Error('duplicate'), {
            code: '23505',
            constraint: 'UQ_loan_waiver_request_id',
          }),
        ),
      );
      await expect(
        test.service.applyPenaltyWaiverPreset('loan-1', request, 'manager-1'),
      ).rejects.toMatchObject({
        status: 409,
        response: { code: 'PENALTY_WAIVER_REQUEST_CONFLICT' },
      });
    });

    it.each([50, 100] as const)(
      'rejects a competing confirmation after a %i percent waiver',
      async (penaltyPercentage) => {
        const test = setup({ balance: 0, pastDueInterestAccrued: 20 });
        await test.service.applyPenaltyWaiverPreset(
          'loan-1',
          { ...request, penaltyPercentage },
          'manager-1',
        );
        await expect(
          test.service.applyPenaltyWaiverPreset(
            'loan-1',
            { ...request, requestId: '2d256952-8d11-4d1f-8ebf-c3ff2c2bdd16' },
            'manager-2',
          ),
        ).rejects.toMatchObject({
          response: { code: 'PENALTY_WAIVER_PREVIEW_STALE' },
        });
        expect(test.waiverRepository.save).toHaveBeenCalledTimes(1);
      },
    );

    it.each([
      [{ penaltyPercentage: 25 as const }, 'manager-1'],
      [{ expectedPenaltyOutstanding: 100 }, 'manager-1'],
      [{ reason: 'Changed reason' }, 'manager-1'],
      [{}, 'manager-2'],
    ] as const)(
      'rejects request ID reuse with different intent (%j, %s)',
      async (change, actorId) => {
        const test = setup();
        await test.service.applyPenaltyWaiverPreset(
          'loan-1',
          request,
          'manager-1',
        );
        await expect(
          test.service.applyPenaltyWaiverPreset(
            'loan-1',
            { ...request, ...change },
            actorId,
          ),
        ).rejects.toMatchObject({
          status: 409,
          response: { code: 'PENALTY_WAIVER_REQUEST_CONFLICT' },
        });
        expect(test.waiverRepository.save).toHaveBeenCalledTimes(1);
      },
    );

    it('rounds half a cent up and rejects a rounded-zero waiver without writes', async () => {
      const halfCent = setup({
        penaltyAccrued: 0.02,
        penaltyPaid: 0,
        penaltyWaived: 0,
      });
      await expect(
        halfCent.service.previewPenaltyWaiver('loan-1', 25),
      ).resolves.toMatchObject({ waiverAmount: 0.01, remainingPenalty: 0.01 });
      const roundedZero = setup({
        penaltyAccrued: 0.01,
        penaltyPaid: 0,
        penaltyWaived: 0,
      });
      await expect(
        roundedZero.service.applyPenaltyWaiverPreset(
          'loan-1',
          {
            ...request,
            penaltyPercentage: 25,
            expectedPenaltyOutstanding: 0.01,
          },
          'manager-1',
        ),
      ).rejects.toMatchObject({ status: 400 });
      expect(roundedZero.loanRepository.save).not.toHaveBeenCalled();
      expect(roundedZero.waiverRepository.save).not.toHaveBeenCalled();
    });

    it('rejects zero outstanding and legacy, inactive or missing actor confirmations', async () => {
      const zero = setup({
        penaltyAccrued: 0,
        penaltyPaid: 0,
        penaltyWaived: 0,
      });
      const legacy = setup({}, false);
      const inactive = setup({ status: 'paid' });
      const noActor = setup();
      await expect(
        zero.service.applyPenaltyWaiverPreset(
          'loan-1',
          { ...request, expectedPenaltyOutstanding: 0 },
          'manager-1',
        ),
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        legacy.service.applyPenaltyWaiverPreset('loan-1', request, 'manager-1'),
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        inactive.service.applyPenaltyWaiverPreset(
          'loan-1',
          request,
          'manager-1',
        ),
      ).rejects.toMatchObject({ status: 400 });
      await expect(
        noActor.service.applyPenaltyWaiverPreset('loan-1', request),
      ).rejects.toMatchObject({ status: 403 });
      for (const test of [zero, legacy, inactive, noActor]) {
        expect(test.loanRepository.save).not.toHaveBeenCalled();
        expect(test.waiverRepository.save).not.toHaveBeenCalled();
      }
    });

    it.each([0, 25])(
      'preserves manual PDI waivers with legacy penalty amount %i',
      async (penaltyWaiver) => {
        const test = setup();
        const result = await test.service.applyWaiver(
          'loan-1',
          { pastDueInterestWaiver: 30, penaltyWaiver },
          'manager-1',
        );
        expect(result).toMatchObject({
          penaltyOutstanding: 200 - penaltyWaiver,
          pastDueInterestOutstanding: 40,
          waiver: {
            pastDueInterestWaived: 30,
            penaltyWaived: penaltyWaiver,
            reason: null,
          },
        });
        expect(result.waiver.requestId).toBeUndefined();
        expect(test.waiverRepository.findOne).not.toHaveBeenCalled();
      },
    );
  });

  describe('24-week monthly interest validation', () => {
    it('converts the supplied monthly rate into the six-month interest rate', () => {
      const result = (service as any).calculateLoanDetails(10_000, 24, 3.33);

      expect(result.interestRate).toBeCloseTo(0.1998);
      expect(result.totalAmount).toBeCloseTo(11_998);
    });

    it.each([undefined, 3.32, 10.01])(
      'rejects an invalid 24-week monthly interest rate of %p',
      (monthlyInterestRate) => {
        expect(() =>
          (service as any).calculateLoanDetails(
            10_000,
            24,
            monthlyInterestRate,
          ),
        ).toThrow();
      },
    );

    it('rejects a monthly rate on fixed-rate terms', () => {
      expect(() =>
        (service as any).calculateLoanDetails(10_000, 12, 35),
      ).toThrow();
    });

    it('uses the regular weekly amount while leaving the exact remainder for the final schedule row', () => {
      const result = (service as any).calculateLoanDetails(10_000, 24, 10);

      expect(result.totalAmount).toBe(16_000);
      expect(result.weeklyPaymentAmount).toBe(670);
    });
  });

  describe('authoritative savings loan selection', () => {
    it('selects the member only active loan', async () => {
      const active = buildLoan(
        'active',
        'active',
        5000,
        new Date('2026-01-01'),
      );
      loanRepository.find.mockResolvedValueOnce([active]);

      await expect(
        service.findAuthoritativeSavingsLoanForMember('member-1'),
      ).resolves.toBe(active);
    });

    it('prefers the active loan over historical loans', async () => {
      const active = buildLoan(
        'active',
        'active',
        7000,
        new Date('2026-02-01'),
      );
      loanRepository.find.mockResolvedValueOnce([active]);

      const selected =
        await service.findAuthoritativeSavingsLoanForMember('member-1');

      expect(selected).toBe(active);
      expect(loanRepository.find).toHaveBeenCalledTimes(1);
    });

    it('follows reloan carry-forward without summing historical snapshots', async () => {
      const activeReloan = buildLoan(
        'reloan',
        'active',
        7500,
        new Date('2026-03-01'),
      );
      loanRepository.find.mockResolvedValueOnce([activeReloan]);

      const selected =
        await service.findAuthoritativeSavingsLoanForMember('member-1');

      expect(Number(selected?.savings)).toBe(7500);
      expect(loanRepository.find).toHaveBeenCalledTimes(1);
    });

    it('uses the uniquely latest historical loan when no active loan exists', async () => {
      const latest = buildLoan('latest', 'paid', 6000, new Date('2026-02-01'));
      const older = buildLoan('older', 'payoff', 5000, new Date('2026-01-01'));
      loanRepository.find
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([latest, older]);

      await expect(
        service.findAuthoritativeSavingsLoanForMember('member-1'),
      ).resolves.toBe(latest);
    });

    it('returns null when the member has no loans', async () => {
      loanRepository.find.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

      await expect(
        service.findAuthoritativeSavingsLoanForMember('member-1'),
      ).resolves.toBeNull();
    });

    it('rejects multiple active loans as ambiguous', async () => {
      loanRepository.find.mockResolvedValueOnce([
        buildLoan('active-2', 'active', 6000, new Date('2026-02-01')),
        buildLoan('active-1', 'active', 5000, new Date('2026-01-01')),
      ]);

      await expect(
        service.findAuthoritativeSavingsLoanForMember('member-1'),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects tied latest historical loans as ambiguous', async () => {
      const createdAt = new Date('2026-02-01');
      loanRepository.find
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          buildLoan('loan-2', 'paid', 6000, createdAt),
          buildLoan('loan-1', 'payoff', 5000, createdAt),
        ]);

      await expect(
        service.findAuthoritativeSavingsLoanForMember('member-1'),
      ).rejects.toThrow('latest loans have the same creation time');
    });
  });

  describe('financial retention', () => {
    it('rejects destructive deletion of a persisted loan', async () => {
      loanRepository.findOne.mockResolvedValue(
        buildLoan('loan-1', 'active', 5000, new Date('2026-01-01')),
      );

      await expect(service.remove('loan-1')).rejects.toThrow(ConflictException);

      expect(loanRepository.delete).not.toHaveBeenCalled();
    });

    it('preserves the not-found behavior for loan deletion', async () => {
      loanRepository.findOne.mockResolvedValue(null);

      await expect(service.remove('missing-loan')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('savings ledger contribution classification', () => {
    const createDto = (savings: number) => ({
      borrowerId: 'member-1',
      principalAmount: 10_000,
      termWeeks: 8,
      savings,
      serviceCharge: 100,
      notarialFee: 50,
    });

    it('records a first normal loan contribution with complete snapshots', async () => {
      const harness = createLoanWriterHarness();

      const loan = await harness.service.create(
        createDto(500),
        'loan-processor-1',
      );

      expect(Number(loan.savings)).toBe(500);
      expect(harness.entries).toHaveLength(1);
      expect(harness.entries[0]).toMatchObject({
        eventType: SavingsEventType.LOAN_ORIGINATION_CONTRIBUTION,
        amount: 500,
        balanceBefore: 0,
        balanceAfter: 500,
        referenceType: 'loan',
        referenceId: loan.id,
        idempotencyKey: `loan:v1:${loan.id}:origination-contribution`,
        performedById: 'loan-processor-1',
      });
    });

    it('stores immutable policy enrollment on an eligible new loan', async () => {
      const harness = createLoanWriterHarness([], {
        version: 'DCLA_2026_V1',
        effectiveDate: '2026-10-01',
      });

      const loan = await harness.service.create({
        ...createDto(500),
        loanCreatedDate: '2026-10-01',
      });

      expect(loan).toMatchObject({
        overdueChargePolicyVersion: 'DCLA_2026_V1',
        overdueChargePolicyEffectiveDate: '2026-10-01',
      });
      expect(harness.scheduleRepository.save).toHaveBeenCalledTimes(1);
    });

    it('keeps legacy loans explicitly unenrolled', async () => {
      const harness = createLoanWriterHarness();
      const loan = await harness.service.create(createDto(500));

      expect(loan.overdueChargePolicyVersion).toBeNull();
      expect(loan.overdueChargePolicyEffectiveDate).toBeNull();
    });

    it('records only the new contribution for a later normal loan', async () => {
      const prior = {
        id: 'loan-1',
        status: 'paid',
        savings: 2000,
        createdAt: new Date('2026-09-01T00:00:00.000Z'),
      } as Loan;
      const harness = createLoanWriterHarness([prior]);

      const loan = await harness.service.create(createDto(300));

      expect(Number(loan.savings)).toBe(2300);
      expect(harness.entries).toHaveLength(1);
      expect(harness.entries[0]).toMatchObject({
        eventType: SavingsEventType.LOAN_ORIGINATION_CONTRIBUTION,
        amount: 300,
        balanceBefore: 2000,
        balanceAfter: 2300,
      });
    });

    it('does not create an event for a later normal-loan carry-forward', async () => {
      const prior = {
        id: 'loan-1',
        status: 'paid',
        savings: 2000,
        createdAt: new Date('2026-09-01T00:00:00.000Z'),
      } as Loan;
      const harness = createLoanWriterHarness([prior]);

      const loan = await harness.service.create(createDto(0));

      expect(Number(loan.savings)).toBe(2000);
      expect(harness.entries).toHaveLength(0);
    });

    it('classifies repeated reloan contributions exactly once without carry-forward events', async () => {
      const source = {
        id: 'loan-1',
        status: 'active',
        savings: 2000,
        balance: 4000,
        termWeeks: 12,
        weeksPaid: 8,
        createdAt: new Date('2026-09-01T00:00:00.000Z'),
      } as Loan;
      const harness = createLoanWriterHarness([source]);

      const first = await harness.service.reloan(
        source.id,
        {
          newPrincipalAmount: 12_000,
          newTermWeeks: 12,
          mode: 'netoff',
          serviceCharge: 100,
          notarialFee: 50,
          savings: 300,
        },
        'loan-processor-1',
      );
      first.newLoan.weeksPaid = 8;
      const second = await harness.service.reloan(first.newLoan.id, {
        newPrincipalAmount: 14_000,
        newTermWeeks: 12,
        mode: 'netoff',
        serviceCharge: 100,
        notarialFee: 50,
        savings: 200,
      });

      expect(Number(first.newLoan.savings)).toBe(2300);
      expect(Number(second.newLoan.savings)).toBe(2500);
      expect(harness.entries).toHaveLength(2);
      expect(
        harness.entries.map((entry) => [entry.eventType, entry.amount]),
      ).toEqual([
        [SavingsEventType.RELOAN_CONTRIBUTION, 300],
        [SavingsEventType.RELOAN_CONTRIBUTION, 200],
      ]);
      expect(
        harness.entries.some(
          (entry) =>
            entry.eventType === SavingsEventType.LOAN_ORIGINATION_CONTRIBUTION,
        ),
      ).toBe(false);
    });

    it('does not create a reloan event for zero additional contribution', async () => {
      const source = {
        id: 'loan-1',
        status: 'active',
        savings: 2000,
        balance: 4000,
        termWeeks: 12,
        weeksPaid: 8,
        createdAt: new Date('2026-09-01T00:00:00.000Z'),
      } as Loan;
      const harness = createLoanWriterHarness([source]);

      const result = await harness.service.reloan(source.id, {
        newPrincipalAmount: 12_000,
        newTermWeeks: 12,
        mode: 'payoff',
        serviceCharge: 100,
        notarialFee: 50,
        savings: 0,
      });

      expect(Number(result.newLoan.savings)).toBe(2000);
      expect(harness.entries).toHaveLength(0);
    });
  });

  describe('repayment savings debit ledger metadata', () => {
    const repaymentLoan = () =>
      ({
        id: 'loan-1',
        status: 'active',
        savings: 5000,
        balance: 12_000,
        totalAmount: 12_000,
        weeklyPaymentAmount: 3000,
        amountPaid: 0,
        weeksPaid: 0,
        advancePaymentBuffer: 0,
        termWeeks: 4,
        createdAt: new Date('2026-09-01T00:00:00.000Z'),
      }) as Loan;

    it('rejects stale or direct legacy overpayments before changing balances or savings', async () => {
      const harness = createLoanWriterHarness([
        { ...repaymentLoan(), balance: 450 } as Loan,
      ]);
      await expect(
        harness.service.applyRepayment(
          'loan-1',
          450.01,
          false,
          harness.manager,
        ),
      ).rejects.toThrow('exceeds the remaining loan balance');
      expect(Number(harness.loans[0].balance)).toBe(450);
      expect(Number(harness.loans[0].amountPaid)).toBe(0);
      expect(harness.entries).toHaveLength(0);
    });

    it('accepts exact final cash and valid advance payments', async () => {
      const final = createLoanWriterHarness([
        { ...repaymentLoan(), balance: 450 } as Loan,
      ]);
      await final.service.applyRepayment('loan-1', 450, false, final.manager);
      expect(Number(final.loans[0].balance)).toBe(0);
      const advance = createLoanWriterHarness([repaymentLoan()]);
      await advance.service.applyRepayment(
        'loan-1',
        6000,
        false,
        advance.manager,
      );
      expect(Number(advance.loans[0].balance)).toBe(6000);
    });

    it('records the exact savings portion with deterministic repayment provenance', async () => {
      const harness = createLoanWriterHarness([repaymentLoan()]);

      await harness.service.applyRepayment('loan-1', 0, true, harness.manager, {
        repaymentId: '10000000-0000-4000-8000-000000000001',
        actorId: '20000000-0000-4000-8000-000000000001',
        businessDate: '2026-09-04',
      });

      expect(Number(harness.loans[0].savings)).toBe(2000);
      expect(harness.entries).toHaveLength(1);
      expect(harness.entries[0]).toMatchObject({
        eventType: SavingsEventType.REPAYMENT_DEBIT,
        amount: -3000,
        balanceBefore: 5000,
        balanceAfter: 2000,
        businessDate: '2026-09-04',
        referenceType: 'repayment',
        referenceId: '10000000-0000-4000-8000-000000000001',
        idempotencyKey:
          'repayment:v1:10000000-0000-4000-8000-000000000001:savings-debit',
        performedById: '20000000-0000-4000-8000-000000000001',
        reversalOfId: null,
      });
    });

    it('does not create a savings ledger row when no savings are consumed', async () => {
      const harness = createLoanWriterHarness([repaymentLoan()]);

      await harness.service.applyRepayment(
        'loan-1',
        3000,
        false,
        harness.manager,
        {
          repaymentId: '10000000-0000-4000-8000-000000000001',
          businessDate: '2026-09-04',
        },
      );

      expect(Number(harness.loans[0].savings)).toBe(5000);
      expect(harness.entries).toHaveLength(0);
    });
  });

  describe('policy-enrolled repayment allocation', () => {
    it('keeps charge payments out of contractual amountPaid and balance', async () => {
      const loan = {
        id: 'loan-1',
        status: 'active',
        weeklyPaymentAmount: 500,
        amountPaid: 0,
        balance: 1000,
        totalAmount: 1000,
        termWeeks: 2,
        weeksPaid: 0,
        advancePaymentBuffer: 0,
        savings: 0,
        existingSavings: 0,
        penaltyAccrued: 100,
        penaltyPaid: 0,
        penaltyWaived: 0,
        pastDueInterestAccrued: 20,
        pastDueInterestPaid: 0,
        pastDueInterestWaived: 0,
        overdueChargePolicyVersion: 'DCLA_2026_V1',
        overdueChargePolicyEffectiveDate: '2026-10-01',
        createdAt: new Date('2026-10-01T00:00:00.000Z'),
      } as Loan;
      const harness = createLoanWriterHarness([loan], null, true);

      const result = await harness.service.applyRepaymentWithAllocation(
        loan.id,
        300,
        false,
        harness.manager,
        {
          repaymentId: '10000000-0000-4000-8000-000000000001',
          businessDate: '2026-10-10',
        },
      );

      expect(result.allocation.contractual.amount).toBe(180);
      expect(result.loan.amountPaid).toBe(180);
      expect(result.loan.balance).toBe(820);
      expect(result.loan.penaltyPaid).toBe(100);
      expect(result.loan.pastDueInterestPaid).toBe(20);
      expect(
        harness.loanChargesService.recordPaymentAllocation,
      ).toHaveBeenCalled();
    });
  });
});
