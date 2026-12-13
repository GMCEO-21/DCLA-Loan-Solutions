import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import type { NextFunction, Request, Response } from 'express';
import * as request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource, In, IsNull, QueryRunner } from 'typeorm';
import { ROLE, type RoleName } from '../src/auth/roles.constants';
import { RolesGuard } from '../src/auth/roles.guard';
import { Center } from '../src/centers/entities/center.entity';
import { Collection } from '../src/collections/entities/collection.entity';
import * as businessDate from '../src/common/financial-business-date';
import { InsuranceCoverageTerm } from '../src/insurance/entities/insurance-coverage-term.entity';
import { InsuranceMembership } from '../src/insurance/entities/insurance-membership.entity';
import { InsuranceCoverageWriter } from '../src/insurance/insurance-coverage-writer.service';
import { InsuranceController } from '../src/insurance/insurance.controller';
import { InsuranceService } from '../src/insurance/insurance.service';
import { LoanWaiver } from '../src/loans/entities/loan-waiver.entity';
import { Loan } from '../src/loans/loan.entity';
import { Member } from '../src/members/entities/member.entity';
import { CreateInsuranceCoverage1796400000000 } from '../src/migrations/1796400000000-CreateInsuranceCoverage';
import { CollectionBatch } from '../src/repayments/entities/collection-batch.entity';
import { LoanRepaymentAllocation } from '../src/repayments/entities/loan-repayment-allocation.entity';
import { LoanRepaymentSchedule } from '../src/repayments/entities/loan-repayment-schedule.entity';
import { Repayment } from '../src/repayments/repayment.entity';
import { Role } from '../src/roles/role.entity';
import { Savings } from '../src/savings/savings.entity';
import { User } from '../src/users/user.entity';

jest.setTimeout(30_000);

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const insuranceTestsEnabled =
  process.env.RUN_INSURANCE_COVERAGE_TESTS === 'true';
if (insuranceTestsEnabled && !testDatabaseUrl) {
  throw new Error(
    'RUN_INSURANCE_COVERAGE_TESTS requires an isolated TEST_DATABASE_URL',
  );
}

const describeWithPostgres = insuranceTestsEnabled ? describe : describe.skip;

describeWithPostgres('Insurance coverage against isolated PostgreSQL', () => {
  const schema = `insurance_e2e_${randomUUID().replaceAll('-', '')}`;
  const migration = new CreateInsuranceCoverage1796400000000();
  const centerId = randomUUID();
  const otherCenterId = randomUUID();
  const memberId = randomUUID();
  const unassignedMemberId = randomUUID();
  const otherMemberId = randomUUID();
  const uninsuredMemberId = randomUUID();
  // Manila is already April 6, the first day of the renewal reminder.
  const fixedTime = new Date('2027-04-05T16:30:00.000Z');
  const asOf = '2027-04-06';
  const latestTerm = {
    id: randomUUID(),
    enrolledOn: '2026-12-04',
    validUntil: '2027-06-04',
    suspendedOn: null,
    recordedPremium: '400.25',
    status: 'Active',
    showRenewalReminder: true,
  };
  const previousTerm = {
    id: randomUUID(),
    enrolledOn: '2026-09-01',
    validUntil: '2027-03-01',
    suspendedOn: '2026-12-04',
    recordedPremium: null,
    status: 'Suspended',
    showRenewalReminder: false,
  };
  const memberRow = {
    memberId,
    borrowerName: 'Ada Dela Cruz',
    centerId,
    centerName: 'Mabini Center',
    membershipNumber: 'INS-0104',
    latestTerm,
  };
  const unassignedRow = {
    memberId: unassignedMemberId,
    borrowerName: 'Ben Ramos',
    centerId: null,
    centerName: null,
    membershipNumber: 'INS-0127',
    latestTerm: null,
  };
  const otherRow = {
    memberId: otherMemberId,
    borrowerName: 'Cora Vega',
    centerId: otherCenterId,
    centerName: 'Riverside Center',
    membershipNumber: 'INS-0138',
    latestTerm: null,
  };
  const listPath = '/api/insurance';
  const termPath = (id: string = memberId) => `${listPath}/${id}/terms`;

  let dataSource: DataSource;
  let queryRunner: QueryRunner;
  let app: INestApplication<App>;
  let schemaCreated = false;

  const get = (path: string, role: RoleName = ROLE.Manager) =>
    request(app.getHttpServer()).get(path).set('x-test-role', role);

  async function insertTerm({
    id = randomUUID(),
    borrowerId = memberId,
    enrolledOn = '2026-12-04',
    validUntil = '2027-06-04',
    suspendedOn = null,
    premium = null,
  }: {
    id?: string;
    borrowerId?: string;
    enrolledOn?: string;
    validUntil?: string;
    suspendedOn?: string | null;
    premium?: string | null;
  } = {}): Promise<void> {
    await queryRunner.query(
      `INSERT INTO "insurance_coverage_term"
       ("id", "memberId", "enrolledOn", "validUntil", "suspendedOn", "recordedPremium")
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, borrowerId, enrolledOn, validUntil, suspendedOn, premium],
    );
  }

  beforeAll(async () => {
    dataSource = await new DataSource({
      type: 'postgres',
      url: testDatabaseUrl,
      schema,
      synchronize: false,
      migrationsRun: false,
      installExtensions: false,
      entities: [
        Center,
        Collection,
        CollectionBatch,
        InsuranceCoverageTerm,
        InsuranceMembership,
        Loan,
        LoanRepaymentAllocation,
        LoanRepaymentSchedule,
        LoanWaiver,
        Member,
        Repayment,
        Role,
        Savings,
        User,
      ],
    }).initialize();
    queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.query(`CREATE SCHEMA "${schema}"`);
    schemaCreated = true;
    await queryRunner.query(`SET search_path TO "${schema}"`);
    // Satisfy the migration's UUID default inside the disposable schema.
    await queryRunner.query(`
      CREATE FUNCTION uuid_generate_v4() RETURNS uuid
      LANGUAGE sql AS $$ SELECT pg_catalog.gen_random_uuid() $$
    `);
    await queryRunner.query(`
      CREATE TABLE "center" (
        "id" uuid PRIMARY KEY,
        "name" text NOT NULL
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "member" (
        "id" uuid PRIMARY KEY,
        "centerId" uuid REFERENCES "center" ("id"),
        "firstName" text NOT NULL,
        "lastName" text NOT NULL,
        "contactNumber" text NOT NULL DEFAULT 'private-test-phone',
        "address" text NOT NULL DEFAULT 'private-test-address',
        "birthDate" timestamp NOT NULL DEFAULT TIMESTAMP '1980-01-01'
      )
    `);
    await queryRunner.query(
      `INSERT INTO "center" ("id", "name")
       VALUES ($1, 'Mabini Center'), ($2, 'Riverside Center')`,
      [centerId, otherCenterId],
    );
    await queryRunner.query(
      `INSERT INTO "member" ("id", "centerId", "firstName", "lastName") VALUES
        ($1, $5, 'Ada', 'Dela Cruz'),
        ($2, NULL, 'Ben', 'Ramos'),
        ($3, $6, 'Cora', 'Vega'),
        ($4, $5, 'Eli', 'Pineda')`,
      [
        memberId,
        unassignedMemberId,
        otherMemberId,
        uninsuredMemberId,
        centerId,
        otherCenterId,
      ],
    );
    await migration.up(queryRunner);
    await queryRunner.query(
      `INSERT INTO "insurance_membership" ("memberId", "membershipNumber")
       VALUES ($2, 'INS-0127'), ($3, 'INS-0138'), ($1, 'INS-0104')`,
      [memberId, unassignedMemberId, otherMemberId],
    );
    await insertTerm({
      ...latestTerm,
      premium: latestTerm.recordedPremium,
    });
    await insertTerm(previousTerm);

    const actualBusinessDate = businessDate.getFinancialBusinessDate;
    jest
      .spyOn(businessDate, 'getFinancialBusinessDate')
      .mockImplementation((at) => actualBusinessDate(at ?? fixedTime));

    const moduleRef = await Test.createTestingModule({
      controllers: [InsuranceController],
      providers: [
        InsuranceService,
        RolesGuard,
        {
          provide: getRepositoryToken(InsuranceMembership),
          useValue: dataSource.getRepository(InsuranceMembership),
        },
        {
          provide: getRepositoryToken(InsuranceCoverageTerm),
          useValue: dataSource.getRepository(InsuranceCoverageTerm),
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication<INestApplication<App>>();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      // Supply test identities while exercising the repository's real role guard.
      req.user = { role: req.get('x-test-role') };
      next();
    });
    app.useGlobalGuards(moduleRef.get(RolesGuard));
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.setGlobalPrefix('api');
    await app.init();
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    try {
      await app?.close();
    } finally {
      try {
        if (schemaCreated) {
          await queryRunner.query(`DROP SCHEMA "${schema}" CASCADE`);
        }
      } finally {
        await queryRunner?.release();
        if (dataSource?.isInitialized) await dataSource.destroy();
      }
    }
  });

  it.each([
    ['expiry before enrollment', { validUntil: '2026-12-03' }, 'dates'],
    ['suspension before enrollment', { suspendedOn: '2026-12-03' }, 'dates'],
    ['infinite end date', { validUntil: 'infinity' }, 'dates'],
    ['negative premium', { premium: '-0.01' }, 'premium'],
    ['NaN premium', { premium: 'NaN' }, 'premium'],
  ])('rejects %s at the database boundary', async (_case, term, constraint) => {
    await expect(insertTerm(term)).rejects.toMatchObject({
      driverError: {
        code: '23514',
        constraint: `CHK_insurance_coverage_term_${constraint}`,
      },
    });
  });

  it('rejects orphaned memberships and terms and protects insured members from deletion', async () => {
    await expect(
      queryRunner.query(
        `INSERT INTO "insurance_membership" ("memberId", "membershipNumber")
         VALUES ($1, 'INS-ORPHAN')`,
        [randomUUID()],
      ),
    ).rejects.toMatchObject({
      driverError: {
        code: '23503',
        constraint: 'FK_insurance_membership_member',
      },
    });
    await expect(
      insertTerm({ borrowerId: uninsuredMemberId }),
    ).rejects.toMatchObject({
      driverError: {
        code: '23503',
        constraint: 'FK_insurance_coverage_term_membership',
      },
    });
    await expect(
      queryRunner.query('DELETE FROM "member" WHERE "id" = $1', [memberId]),
    ).rejects.toMatchObject({
      driverError: {
        code: '23503',
        constraint: 'FK_insurance_membership_member',
      },
    });
  });

  it('blocks rollback when memberships exist and preserves their coverage terms', async () => {
    await expect(migration.down(queryRunner)).rejects.toThrow(
      'Cannot remove recorded insurance coverage.',
    );
    expect(await dataSource.getRepository(InsuranceMembership).count()).toBe(3);
    expect(await dataSource.getRepository(InsuranceCoverageTerm).count()).toBe(
      2,
    );
  });

  it('rolls back empty insurance tables without removing lending tables', async () => {
    await queryRunner.startTransaction();
    try {
      await queryRunner.query('DELETE FROM "insurance_coverage_term"');
      await queryRunner.query('DELETE FROM "insurance_membership"');
      await migration.down(queryRunner);
      const tables: unknown = await queryRunner.query(
        `SELECT table_name FROM information_schema.tables
         WHERE table_schema = $1 ORDER BY table_name`,
        [schema],
      );
      expect(tables).toEqual([
        { table_name: 'center' },
        { table_name: 'member' },
      ]);
    } finally {
      await queryRunner.rollbackTransaction();
    }
  });

  it('lists insured borrowers by name with stable pagination and a restricted projection', async () => {
    await get(`${listPath}?page=1&limit=2`).expect(200, {
      items: [memberRow, unassignedRow],
      total: 3,
      page: 1,
      limit: 2,
      totalPages: 2,
      asOf,
    });
    await get(`${listPath}?page=2&limit=2`).expect(200, {
      items: [otherRow],
      total: 3,
      page: 2,
      limit: 2,
      totalPages: 2,
      asOf,
    });
  });

  it('applies the selected sort before pagination and puts missing coverage dates last', async () => {
    await get(listPath)
      .query({ sortBy: 'borrower', sortDirection: 'desc', page: 2, limit: 1 })
      .expect(200, {
        items: [unassignedRow],
        total: 3,
        page: 2,
        limit: 1,
        totalPages: 3,
        asOf,
      });
    await get(listPath)
      .query({ sortBy: 'membershipNumber', sortDirection: 'desc', limit: 1 })
      .expect(200, {
        items: [otherRow],
        total: 3,
        page: 1,
        limit: 1,
        totalPages: 3,
        asOf,
      });
    for (const sortBy of ['enrolledOn', 'validUntil']) {
      await get(listPath)
        .query({ sortBy, sortDirection: 'desc', limit: 1 })
        .expect(200, {
          items: [memberRow],
          total: 3,
          page: 1,
          limit: 1,
          totalPages: 3,
          asOf,
        });
    }
    await get(listPath).query({ sortBy: 'status' }).expect(400);
  });

  it('filters by borrower or membership number and center, with literal search characters', async () => {
    const responsePage = {
      page: 1,
      limit: 10,
      totalPages: 1,
      asOf,
    };
    await get(listPath)
      .query({ search: '  ADA DELA ', centerId })
      .expect(200, { ...responsePage, items: [memberRow], total: 1 });
    await get(listPath)
      .query({ search: 'ins-0138', centerId: otherCenterId })
      .expect(200, { ...responsePage, items: [otherRow], total: 1 });
    await get(listPath)
      .query({ search: 'ins-0138', centerId })
      .expect(200, { ...responsePage, items: [], total: 0 });
    await get(listPath)
      .query({ search: '%_' })
      .expect(200, { ...responsePage, items: [], total: 0 });
  });

  it('paginates the latest and historical terms using the Manila business date', async () => {
    const responsePage = { total: 2, limit: 1, totalPages: 2, asOf };
    await get(`${termPath()}?page=1&limit=1`).expect(200, {
      ...responsePage,
      items: [latestTerm],
      page: 1,
    });
    await get(`${termPath()}?page=2&limit=1`).expect(200, {
      ...responsePage,
      items: [previousTerm],
      page: 2,
    });
    await get(termPath(unassignedMemberId)).expect(200, {
      items: [],
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 1,
      asOf,
    });
    await get(termPath(uninsuredMemberId)).expect(404);
  });

  it('sums recorded premiums over all confirmed terms matching the monitoring filters', async () => {
    const terms = dataSource.getRepository(InsuranceCoverageTerm);
    await terms.update(previousTerm.id, { recordedPremium: '25.10' });
    try {
      const path = `${listPath}/premium-summary`;
      await get(path).expect(200, { totalRecordedPremium: '425.35' });
      await get(path)
        .query({ centerId, search: 'ins-0104' })
        .expect(200, { totalRecordedPremium: '425.35' });
      await get(path)
        .query({ centerId: otherCenterId })
        .expect(200, { totalRecordedPremium: '0.00' });
      await get(path, ROLE.Cashier).expect(403);
    } finally {
      await terms.update(previousTerm.id, { recordedPremium: null });
    }
  });

  it('validates query bounds, UUIDs and unexpected fields', async () => {
    await get(`${listPath}?limit=101`).expect(400);
    await get(`${listPath}?page=0`).expect(400);
    await get(`${listPath}?centerId=invalid`).expect(400);
    await get(`${listPath}?search=%00`).expect(400);
    await get(`${listPath}?privateField=1`).expect(400);
    await get(termPath('invalid')).expect(400);
  });

  it.each([
    ['2027-04-05', 'Active', false],
    ['2027-04-06', 'Active', true],
    ['2027-06-04', 'Active', true],
    ['2027-06-05', 'Expired', false],
  ])('reports coverage as of %s', async (date, status, showRenewalReminder) => {
    jest
      .mocked(businessDate.getFinancialBusinessDate)
      .mockReturnValueOnce(date);
    const response = await get(`${termPath()}?limit=1`).expect(200);
    expect(response.body).toEqual({
      asOf: date,
      items: [{ ...latestTerm, status, showRenewalReminder }],
      limit: 1,
      page: 1,
      total: 2,
      totalPages: 2,
    });
  });

  it('permits operational admins to read both routes', async () => {
    await get(listPath, ROLE.Admin).expect(200);
    await get(termPath(), ROLE.Admin).expect(200);
  });

  it.each([ROLE.Cashier, ROLE.LoanProcessor])(
    'allows %s to read coverage status while protecting insurance payments and history',
    async (role) => {
      await get(listPath, role)
        .query({ search: 'INS-0104' })
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({
            items: [
              {
                ...memberRow,
                latestTerm: { ...latestTerm, recordedPremium: null },
              },
            ],
          });
        });
      await get(`${listPath}/${memberId}/status`, role).expect(200, {
        asOf,
        membershipNumber: memberRow.membershipNumber,
        term: { ...latestTerm, recordedPremium: null },
      });
      await get(`${listPath}/${uninsuredMemberId}/status`, role).expect(200, {
        asOf,
        membershipNumber: null,
        term: null,
      });
      await get(`${listPath}/premium-summary`, role).expect(403);
      await get(termPath(), role).expect(403);
    },
  );

  it('denies operational insurance access to superadmin', async () => {
    await get(listPath, ROLE.SuperAdmin).expect(403);
    await get(`${listPath}/coverage-summary`, ROLE.SuperAdmin).expect(403);
    await get(`${listPath}/${memberId}/status`, ROLE.SuperAdmin).expect(403);
  });

  it('counts matching coverage and orders the full expiry queue before paging', async () => {
    const sameDayId = randomUUID();
    const expiredId = randomUUID();
    const futureId = randomUUID();
    try {
      await insertTerm({
        id: sameDayId,
        borrowerId: otherMemberId,
        validUntil: asOf,
      });
      await insertTerm({
        id: expiredId,
        borrowerId: unassignedMemberId,
        validUntil: '2027-04-05',
      });
      await insertTerm({
        id: futureId,
        enrolledOn: '2027-06-05',
        validUntil: '2027-12-02',
      });
      await get(`${listPath}/coverage-summary`, ROLE.Cashier).expect(200, {
        covered: 2,
        expiringSoon: 2,
        expired: 1,
      });
      await get(`${listPath}/coverage-summary`)
        .query({ centerId, search: 'INS-0104' })
        .expect(200, {
          covered: 1,
          expiringSoon: 1,
          expired: 0,
        });
      await get(listPath)
        .query({ coverage: 'expiringSoon', limit: 1 })
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({
            total: 2,
            items: [{ memberId: otherMemberId }],
          });
        });
      await get(listPath)
        .query({ coverage: 'expiringSoon', limit: 1, page: 2 })
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({ total: 2, items: [memberRow] });
        });
      await get(listPath)
        .query({ coverage: 'expired' })
        .expect(200)
        .expect(({ body }) => {
          expect(body).toMatchObject({
            total: 1,
            items: [{ memberId: unassignedMemberId }],
          });
        });
      await get(listPath).query({ coverage: 'unknown' }).expect(400);
    } finally {
      await dataSource
        .getRepository(InsuranceCoverageTerm)
        .delete([sameDayId, expiredId, futureId]);
    }
  });

  describe('reloan insurance reminder', () => {
    const activeLoanId = randomUUID();
    const otherLoanId = randomUUID();
    const inactiveLoanId = randomUUID();
    const uninsuredLoanId = randomUUID();
    const temporaryTermIds: string[] = [];
    let loanTableCreated = false;
    const reminderPath = (id: string = activeLoanId) =>
      `${listPath}/reloan-reminder/${id}`;
    const getReminder = (id?: string) =>
      get(reminderPath(id), ROLE.LoanProcessor).expect(
        'Cache-Control',
        'no-store',
      );

    async function insertReminderTerm(term: Parameters<typeof insertTerm>[0]) {
      const id = randomUUID();
      temporaryTermIds.push(id);
      await insertTerm({ ...term, id });
    }

    beforeAll(async () => {
      await queryRunner.query(`
        CREATE TABLE "${schema}"."loan" (
          "id" uuid PRIMARY KEY,
          "borrowerId" uuid NOT NULL REFERENCES "member" ("id"),
          "status" text NOT NULL,
          "balance" numeric(12,2) NOT NULL
        )
      `);
      loanTableCreated = true;
      await queryRunner.query(
        `INSERT INTO "loan" ("id", "borrowerId", "status", "balance") VALUES
          ($1, $5, 'active', 200.00),
          ($2, $6, 'active', 0.00),
          ($3, $5, 'paid', 0.00),
          ($4, $7, 'active', 500.00)`,
        [
          activeLoanId,
          otherLoanId,
          inactiveLoanId,
          uninsuredLoanId,
          memberId,
          otherMemberId,
          uninsuredMemberId,
        ],
      );
    });

    afterEach(async () => {
      const ids = temporaryTermIds.splice(0);
      if (ids.length) {
        await queryRunner.query(
          `DELETE FROM "${schema}"."insurance_coverage_term" WHERE "id" = ANY($1::uuid[])`,
          [ids],
        );
      }
    });

    afterAll(async () => {
      if (loanTableCreated) {
        await queryRunner.query(`DROP TABLE "${schema}"."loan"`);
      }
    });

    it.each([
      ['2027-04-05', null],
      ['2027-04-06', 59],
      ['2027-06-04', 0],
      ['2027-06-05', null],
    ])('returns the expected reminder on %s', async (date, daysRemaining) => {
      jest
        .mocked(businessDate.getFinancialBusinessDate)
        .mockReturnValueOnce(date);
      const reminder =
        daysRemaining === null
          ? null
          : { validUntil: latestTerm.validUntil, daysRemaining };
      await getReminder().expect(200, { reminder });
    });

    it('uses the selected loan borrower and skips future and suspended terms', async () => {
      await insertReminderTerm({
        enrolledOn: '2027-04-07',
        validUntil: '2027-10-07',
      });
      await insertReminderTerm({
        enrolledOn: '2027-03-12',
        validUntil: '2027-09-12',
        suspendedOn: asOf,
      });
      await insertReminderTerm({
        borrowerId: otherMemberId,
        enrolledOn: '2026-11-20',
        validUntil: '2027-05-20',
        suspendedOn: '2027-04-07',
      });

      await getReminder().expect(200, {
        reminder: { validUntil: latestTerm.validUntil, daysRemaining: 59 },
      });
      await getReminder(otherLoanId).expect(200, {
        reminder: { validUntil: '2027-05-20', daysRemaining: 44 },
      });
      jest
        .mocked(businessDate.getFinancialBusinessDate)
        .mockReturnValueOnce('2027-04-07');
      await getReminder(otherLoanId).expect(200, { reminder: null });
    });

    it('clears the reminder when a newer coverage term starts', async () => {
      await insertReminderTerm({
        enrolledOn: asOf,
        validUntil: '2027-10-06',
      });

      await getReminder().expect(200, { reminder: null });
    });

    it('returns null for inactive, uninsured, and unknown loans', async () => {
      await getReminder(inactiveLoanId).expect(200, { reminder: null });
      await getReminder(uninsuredLoanId).expect(200, { reminder: null });
      await getReminder(randomUUID()).expect(200, { reminder: null });
      await getReminder(memberId).expect(200, { reminder: null });
    });

    it('queries PostgreSQL without writing to insurance or lending tables', async () => {
      const logQuery = jest.spyOn(dataSource.logger, 'logQuery');
      try {
        await getReminder().expect(200, {
          reminder: { validUntil: latestTerm.validUntil, daysRemaining: 59 },
        });
        expect(logQuery).toHaveBeenCalled();
        for (const [query] of logQuery.mock.calls) {
          expect(query).toMatch(/^SELECT\b/i);
        }
      } finally {
        logQuery.mockRestore();
      }
    });

    it('allows operational admins and validates the loan UUID', async () => {
      await get(reminderPath(), ROLE.Admin)
        .expect('Cache-Control', 'no-store')
        .expect(200, {
          reminder: { validUntil: latestTerm.validUntil, daysRemaining: 59 },
        });
      await get(reminderPath('invalid'), ROLE.LoanProcessor).expect(400);
    });

    it.each([ROLE.Manager, ROLE.Cashier, ROLE.SuperAdmin])(
      'denies reloan reminders for the %s role',
      async (role) => {
        await get(reminderPath(), role).expect(403);
      },
    );
  });

  describe('insurance enrollment and renewal persistence', () => {
    const fixtureMemberIds: string[] = [];
    let writer: InsuranceCoverageWriter;
    let fixtureMemberId: string;
    const initialEnrollment = () => ({
      memberId: fixtureMemberId,
      membershipNumber: 'INS-WRITER-FIXTURE',
      enrolledOn: '2026-12-04',
      recordedPremium: '400.25',
    });
    const terms = () => dataSource.getRepository(InsuranceCoverageTerm);
    const memberships = () => dataSource.getRepository(InsuranceMembership);

    async function createWriterMember() {
      const id = randomUUID();
      fixtureMemberIds.push(id);
      await queryRunner.query(
        `INSERT INTO "${schema}"."member" ("id", "firstName", "lastName")
         VALUES ($1, 'Fictional', 'Coverage Fixture')`,
        [id],
      );
      return id;
    }

    function readHistoryOn(date: string) {
      jest
        .mocked(businessDate.getFinancialBusinessDate)
        .mockReturnValueOnce(date);
      return get(termPath(fixtureMemberId));
    }

    async function expectOneWriteAndOneConflict(
      first: Promise<InsuranceCoverageTerm>,
      second: Promise<InsuranceCoverageTerm>,
    ) {
      const results = await Promise.allSettled([first, second]);
      expect(results.map(({ status }) => status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      expect(results.find(({ status }) => status === 'rejected')).toMatchObject(
        {
          reason: { status: 409 },
        },
      );
    }

    beforeEach(async () => {
      fixtureMemberId = await createWriterMember();
      writer = new InsuranceCoverageWriter(dataSource);
    });

    afterEach(async () => {
      const ids = fixtureMemberIds.splice(0);
      if (ids.length) {
        await terms().delete({ memberId: In(ids) });
        await memberships().delete({ memberId: In(ids) });
        await dataSource.getRepository(Member).delete(ids);
      }
    });

    it('persists a 180-day term and changes coverage status the day after expiry', async () => {
      const enrollment = initialEnrollment();
      const term = await writer.recordEnrollment(enrollment);
      expect(term).toMatchObject({
        memberId: fixtureMemberId,
        enrolledOn: enrollment.enrolledOn,
        validUntil: '2027-06-02',
        suspendedOn: null,
        recordedPremium: enrollment.recordedPremium,
      });
      await expect(
        memberships().findOneBy({ memberId: fixtureMemberId }),
      ).resolves.toMatchObject({
        membershipNumber: enrollment.membershipNumber,
      });

      const responseTerm = {
        id: term.id,
        enrolledOn: term.enrolledOn,
        validUntil: term.validUntil,
        suspendedOn: null,
        recordedPremium: term.recordedPremium,
      };
      await readHistoryOn('2027-06-02').expect(200, {
        asOf: '2027-06-02',
        items: [
          { ...responseTerm, status: 'Active', showRenewalReminder: true },
        ],
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      });
      await readHistoryOn('2027-06-03').expect(200, {
        asOf: '2027-06-03',
        items: [
          { ...responseTerm, status: 'Expired', showRenewalReminder: false },
        ],
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      });
    });

    it.each([
      ['2026-08-31', '2027-02-27'],
      ['2027-08-31', '2028-02-27'],
    ])('adds 180 days to enrollment on %s', async (enrolledOn, validUntil) => {
      await expect(
        writer.recordEnrollment({ ...initialEnrollment(), enrolledOn }),
      ).resolves.toMatchObject({ validUntil });
    });

    it('enrolls an existing matching membership without replacing its number', async () => {
      const enrollment = initialEnrollment();
      const membership = {
        memberId: fixtureMemberId,
        membershipNumber: enrollment.membershipNumber,
      };
      await memberships().insert(membership);
      await expect(
        writer.recordEnrollment({
          ...enrollment,
          membershipNumber: 'INS-MISMATCH',
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect(await terms().existsBy({ memberId: fixtureMemberId })).toBe(false);

      await expect(writer.recordEnrollment(enrollment)).resolves.toMatchObject({
        memberId: fixtureMemberId,
        validUntil: '2027-06-02',
      });
      expect(await memberships().findBy({ memberId: fixtureMemberId })).toEqual(
        [membership],
      );
      expect(await terms().countBy({ memberId: fixtureMemberId })).toBe(1);
    });

    it('starts an early renewal on its renewal date and preserves the old term', async () => {
      const logQuery = jest.spyOn(dataSource.logger, 'logQuery');
      const enrollment = initialEnrollment();
      const renewedOn = '2027-05-20';
      let previous: InsuranceCoverageTerm;
      let renewed: InsuranceCoverageTerm;
      try {
        previous = await writer.recordEnrollment(enrollment);
        renewed = await writer.recordRenewal({
          memberId: fixtureMemberId,
          expectedTermId: previous.id,
          renewedOn,
        });
        const writes = logQuery.mock.calls
          .map(([sql]) => sql)
          .filter((sql) =>
            /^\s*(?:INSERT|UPDATE|DELETE|TRUNCATE|MERGE)\b/i.test(sql),
          );
        expect(writes.length).toBeGreaterThan(0);
        for (const sql of writes) {
          expect(sql).toMatch(
            /^(?:INSERT INTO|UPDATE) "[^"]+"\."insurance_(?:coverage_term|membership)"/i,
          );
        }
      } finally {
        logQuery.mockRestore();
      }

      expect(renewed).toMatchObject({
        memberId: fixtureMemberId,
        enrolledOn: renewedOn,
        validUntil: '2027-11-16',
        recordedPremium: null,
        suspendedOn: null,
      });
      expect(renewed.id).not.toBe(previous.id);
      await readHistoryOn(renewedOn).expect(200, {
        asOf: renewedOn,
        items: [
          {
            id: renewed.id,
            enrolledOn: renewedOn,
            validUntil: '2027-11-16',
            recordedPremium: null,
            suspendedOn: null,
            status: 'Active',
            showRenewalReminder: false,
          },
          {
            id: previous.id,
            enrolledOn: enrollment.enrolledOn,
            validUntil: '2027-06-02',
            recordedPremium: enrollment.recordedPremium,
            suspendedOn: renewedOn,
            status: 'Suspended',
            showRenewalReminder: false,
          },
        ],
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
      });
    });

    it('serializes duplicate enrollment and rejects a retry without duplicating terms', async () => {
      const enrollment = initialEnrollment();
      await expectOneWriteAndOneConflict(
        writer.recordEnrollment(enrollment),
        writer.recordEnrollment(enrollment),
      );
      await expect(writer.recordEnrollment(enrollment)).rejects.toMatchObject({
        status: 409,
      });
      expect(await memberships().countBy({ memberId: fixtureMemberId })).toBe(
        1,
      );
      expect(await terms().countBy({ memberId: fixtureMemberId })).toBe(1);
    });

    it('serializes simultaneous renewals and rejects retries using a stale term', async () => {
      const previous = await writer.recordEnrollment(initialEnrollment());
      const renewal = {
        memberId: fixtureMemberId,
        expectedTermId: previous.id,
        renewedOn: '2027-05-20',
        recordedPremium: '450',
      };
      await expectOneWriteAndOneConflict(
        writer.recordRenewal(renewal),
        writer.recordRenewal(renewal),
      );
      await expect(writer.recordRenewal(renewal)).rejects.toMatchObject({
        status: 409,
      });
      const history = await terms().find({
        where: { memberId: fixtureMemberId },
        order: { enrolledOn: 'DESC' },
      });
      expect(history).toMatchObject([
        {
          enrolledOn: renewal.renewedOn,
          suspendedOn: null,
          recordedPremium: '450.00',
        },
        { id: previous.id, suspendedOn: renewal.renewedOn },
      ]);
      await expect(
        writer.recordRenewal({
          ...renewal,
          expectedTermId: history[0].id,
          renewedOn: '2027-05-19',
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect(await terms().countBy({ memberId: fixtureMemberId })).toBe(2);
    });

    it('rejects renewal that would leave another historical term effective', async () => {
      const previous = await writer.recordEnrollment(initialEnrollment());
      await insertTerm({
        borrowerId: fixtureMemberId,
        enrolledOn: '2026-11-20',
        validUntil: '2027-05-20',
      });
      await expect(
        writer.recordRenewal({
          memberId: fixtureMemberId,
          expectedTermId: previous.id,
          renewedOn: '2027-05-01',
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect(
        await terms().countBy({
          memberId: fixtureMemberId,
          suspendedOn: IsNull(),
        }),
      ).toBe(2);
    });

    it('rolls back a membership or previous-term suspension if a new term fails at commit', async () => {
      const enrollment = initialEnrollment();
      const previous = await writer.recordEnrollment(enrollment);
      const anotherMemberId = await createWriterMember();
      await queryRunner.query(`
        CREATE FUNCTION "${schema}"."fail_fixture_term"() RETURNS trigger
        LANGUAGE plpgsql AS $$
        BEGIN
          RAISE EXCEPTION 'Forced fixture term failure';
        END;
        $$;
        CREATE CONSTRAINT TRIGGER "fail_fixture_term_at_commit"
          AFTER INSERT ON "${schema}"."insurance_coverage_term"
          DEFERRABLE INITIALLY DEFERRED
          FOR EACH ROW WHEN (NEW."recordedPremium" = 9876.54)
          EXECUTE FUNCTION "${schema}"."fail_fixture_term"();
      `);
      try {
        await expect(
          writer.recordEnrollment({
            ...enrollment,
            memberId: anotherMemberId,
            membershipNumber: 'INS-WRITER-ROLLBACK',
            recordedPremium: '9876.54',
          }),
        ).rejects.toThrow('Forced fixture term failure');
        await expect(
          writer.recordRenewal({
            memberId: fixtureMemberId,
            expectedTermId: previous.id,
            renewedOn: '2027-05-20',
            recordedPremium: '9876.54',
          }),
        ).rejects.toThrow('Forced fixture term failure');
      } finally {
        await queryRunner.query(`
          DROP TRIGGER "fail_fixture_term_at_commit" ON "${schema}"."insurance_coverage_term";
          DROP FUNCTION "${schema}"."fail_fixture_term"();
        `);
      }
      expect(await memberships().existsBy({ memberId: anotherMemberId })).toBe(
        false,
      );
      expect(await terms().existsBy({ memberId: anotherMemberId })).toBe(false);
      expect(await terms().findBy({ memberId: fixtureMemberId })).toMatchObject(
        [
          {
            id: previous.id,
            suspendedOn: null,
            validUntil: '2027-06-02',
            recordedPremium: '400.25',
          },
        ],
      );
    });

    it.each(['2027-02-29', '2027-4-06', '9999-08-31'])(
      'rejects date %s without storing a term or changing existing coverage',
      async (invalidDate) => {
        const enrollment = initialEnrollment();
        await expect(
          writer.recordEnrollment({ ...enrollment, enrolledOn: invalidDate }),
        ).rejects.toMatchObject({ status: 400 });
        expect(
          await memberships().existsBy({ memberId: fixtureMemberId }),
        ).toBe(false);
        const previous = await writer.recordEnrollment(enrollment);
        await expect(
          writer.recordRenewal({
            memberId: fixtureMemberId,
            expectedTermId: previous.id,
            renewedOn: invalidDate,
          }),
        ).rejects.toMatchObject({ status: 400 });
        expect(
          await terms().findBy({ memberId: fixtureMemberId }),
        ).toMatchObject([{ id: previous.id, suspendedOn: null }]);
      },
    );

    it.each(['-0.01', '10.001', ''])(
      'rejects a recorded premium of %j',
      async (recordedPremium) => {
        const enrollment = initialEnrollment();
        await expect(
          writer.recordEnrollment({ ...enrollment, recordedPremium }),
        ).rejects.toMatchObject({ status: 400 });
        expect(
          await memberships().existsBy({ memberId: fixtureMemberId }),
        ).toBe(false);

        const previous = await writer.recordEnrollment(enrollment);
        await expect(
          writer.recordRenewal({
            memberId: fixtureMemberId,
            expectedTermId: previous.id,
            renewedOn: '2027-05-20',
            recordedPremium,
          }),
        ).rejects.toMatchObject({ status: 400 });
        expect(
          await terms().findBy({ memberId: fixtureMemberId }),
        ).toMatchObject([{ id: previous.id, suspendedOn: null }]);
      },
    );
  });
});
