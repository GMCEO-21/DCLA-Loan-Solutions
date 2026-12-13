import { randomUUID } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import * as request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource, type QueryRunner } from 'typeorm';
import { ROLE, type RoleName } from '../src/auth/roles.constants';
import { RolesGuard } from '../src/auth/roles.guard';
import { Center } from '../src/centers/entities/center.entity';
import { Collection } from '../src/collections/entities/collection.entity';
import { InsuranceCoverageRequest } from '../src/insurance/entities/insurance-coverage-request.entity';
import { InsuranceCoverageTerm } from '../src/insurance/entities/insurance-coverage-term.entity';
import { InsuranceMembershipNumberCounter } from '../src/insurance/entities/insurance-membership-number-counter.entity';
import { InsuranceMembership } from '../src/insurance/entities/insurance-membership.entity';
import { InsuranceCoverageRequestsService } from '../src/insurance/insurance-coverage-requests.service';
import { InsuranceCoverageWriter } from '../src/insurance/insurance-coverage-writer.service';
import { InsuranceRequestsQueryService } from '../src/insurance/insurance-requests-query.service';
import { InsuranceRequestsController } from '../src/insurance/insurance-requests.controller';
import { LoanWaiver } from '../src/loans/entities/loan-waiver.entity';
import { Loan } from '../src/loans/loan.entity';
import { Member } from '../src/members/entities/member.entity';
import { CreateInsuranceCoverage1796400000000 } from '../src/migrations/1796400000000-CreateInsuranceCoverage';
import { CreateInsuranceCoverageRequests1796486400000 } from '../src/migrations/1796486400000-CreateInsuranceCoverageRequests';
import { CreateInsuranceMembershipNumberSequence1796486400001 } from '../src/migrations/1796486400001-CreateInsuranceMembershipNumberSequence';
import { CreateRiseMembershipNumberCounters1796745600000 } from '../src/migrations/1796745600000-CreateRiseMembershipNumberCounters';
import { AddInsuranceRequestExistingValidUntil1796922000000 } from '../src/migrations/1796922000000-AddInsuranceRequestExistingValidUntil';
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

describeWithPostgres(
  'Insurance coverage requests against isolated PostgreSQL',
  () => {
    const schema = `insurance_requests_e2e_${randomUUID().replaceAll('-', '')}`;
    const requestMigration = new CreateInsuranceCoverageRequests1796486400000();
    const submittedById = randomUUID();
    const decidedById = randomUUID();
    const inactiveActorId = randomUUID();
    const otherCashierId = randomUUID();
    const adminId = randomUUID();
    const loanProcessorId = randomUUID();
    const centerId = randomUUID();
    const staff = new Map<string, RoleName>([
      [submittedById, ROLE.Cashier],
      [otherCashierId, ROLE.Cashier],
      [decidedById, ROLE.Manager],
      [adminId, ROLE.Admin],
      [loanProcessorId, ROLE.LoanProcessor],
    ]);
    const membershipNumber = 'INS-REQUEST-FIXTURE';
    let dataSource: DataSource;
    let queryRunner: QueryRunner;
    let app: INestApplication<App>;
    let writer: InsuranceCoverageWriter;
    let service: InsuranceCoverageRequestsService;
    let memberId: string;
    let schemaCreated = false;

    const requests = () => dataSource.getRepository(InsuranceCoverageRequest);
    const terms = () => dataSource.getRepository(InsuranceCoverageTerm);
    const memberships = () => dataSource.getRepository(InsuranceMembership);
    const counters = () =>
      dataSource.getRepository(InsuranceMembershipNumberCounter);

    async function createMember(firstName: string, lastName: string) {
      const id = randomUUID();
      await queryRunner.query(
        `INSERT INTO "${schema}"."member" ("id", "firstName", "lastName", "centerId") VALUES ($1, $2, $3, $4)`,
        [id, firstName, lastName, centerId],
      );
      return id;
    }

    const submitEnrollment = (actorId = submittedById) =>
      service.submit({
        kind: 'enrollment',
        memberId,
        submittedById: actorId,
        proposedOn: '2026-12-04',
        recordedPremium: '400.25',
      });

    const recordExistingEnrollment = () =>
      writer.recordEnrollment({
        memberId,
        membershipNumber,
        enrolledOn: '2026-12-04',
        recordedPremium: '400.25',
      });

    const submitRenewal = (expectedTermId: string) =>
      service.submit({
        kind: 'renewal',
        memberId,
        submittedById,
        expectedTermId,
        proposedOn: '2027-05-20',
        recordedPremium: '450.50',
      });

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
          InsuranceCoverageRequest,
          InsuranceCoverageTerm,
          InsuranceMembershipNumberCounter,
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
      await queryRunner.query(`
      CREATE FUNCTION uuid_generate_v4() RETURNS uuid
      LANGUAGE sql AS $$ SELECT pg_catalog.gen_random_uuid() $$;
      CREATE TABLE "center" ("id" uuid PRIMARY KEY, "name" text NOT NULL);
      CREATE TABLE "member" (
        "id" uuid PRIMARY KEY,
        "firstName" text NOT NULL,
        "lastName" text NOT NULL,
        "middleName" text NOT NULL DEFAULT 'M.',
        "centerId" uuid NOT NULL REFERENCES "center" ("id"),
        "contactNumber" text NOT NULL DEFAULT 'private-phone-fixture',
        "address" text NOT NULL DEFAULT 'private-address-fixture',
        "birthDate" timestamp NOT NULL DEFAULT TIMESTAMP '1980-01-01'
      );
      CREATE TABLE "user" (
        "id" uuid PRIMARY KEY,
        "firstName" text NOT NULL DEFAULT 'Fictional',
        "lastName" text NOT NULL DEFAULT 'Staff',
        "isActive" boolean NOT NULL DEFAULT true
      );
    `);
      await queryRunner.query(
        `INSERT INTO "center" ("id", "name") VALUES ($1, 'Fixture Center')`,
        [centerId],
      );
      await queryRunner.query(
        `INSERT INTO "user" ("id") SELECT unnest($1::uuid[])`,
        [[...staff.keys()]],
      );
      await queryRunner.query(
        `INSERT INTO "user" ("id", "isActive") VALUES ($1, false)`,
        [inactiveActorId],
      );
      await new CreateInsuranceCoverage1796400000000().up(queryRunner);
      await requestMigration.up(queryRunner);
      await new CreateInsuranceMembershipNumberSequence1796486400001().up(
        queryRunner,
      );
      await new CreateRiseMembershipNumberCounters1796745600000().up(
        queryRunner,
      );
      await new AddInsuranceRequestExistingValidUntil1796922000000().up(
        queryRunner,
      );
      expect(await counters().find({ order: { series: 'ASC' } })).toEqual([
        { series: '2026', lastIssued: 228 },
        { series: 'dated', lastIssued: 250 },
      ]);
      writer = new InsuranceCoverageWriter(dataSource);
      service = new InsuranceCoverageRequestsService(dataSource, writer);
    });

    beforeEach(async () => {
      await queryRunner.query(`
        TRUNCATE "${schema}"."insurance_coverage_request",
                 "${schema}"."insurance_coverage_term",
                 "${schema}"."insurance_membership"
      `);
      await counters().update({ series: '2026' }, { lastIssued: 228 });
      await counters().update({ series: 'dated' }, { lastIssued: 250 });
      memberId = await createMember('Fictional', 'Coverage Fixture');
    });

    afterAll(async () => {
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

    it('reverts only the empty request table and refuses to discard recorded requests', async () => {
      const pending = await submitEnrollment();
      await expect(requestMigration.down(queryRunner)).rejects.toThrow(
        'Cannot remove recorded insurance requests.',
      );
      expect(await requests().existsBy({ id: pending.id })).toBe(true);

      await queryRunner.startTransaction();
      try {
        await queryRunner.query(
          `DELETE FROM "${schema}"."insurance_coverage_request"`,
        );
        await requestMigration.down(queryRunner);
        const tables: unknown = await queryRunner.query(
          `SELECT table_name FROM information_schema.tables
           WHERE table_schema = $1 ORDER BY table_name`,
          [schema],
        );
        expect(tables).toEqual([
          { table_name: 'center' },
          { table_name: 'insurance_coverage_term' },
          { table_name: 'insurance_membership' },
          { table_name: 'insurance_membership_number_counter' },
          { table_name: 'member' },
          { table_name: 'user' },
        ]);
      } finally {
        await queryRunner.rollbackTransaction();
      }
      expect(await requests().existsBy({ id: pending.id })).toBe(true);
    });

    it('stores pending and rejected enrollment requests without creating coverage', async () => {
      const pending = await submitEnrollment();
      expect(pending).toMatchObject({
        kind: 'enrollment',
        status: 'pending',
        memberId,
        membershipNumber: null,
        proposedOn: '2026-12-04',
        recordedPremium: '400.25',
        submittedById,
        decidedById: null,
        decidedAt: null,
        approvedTermId: null,
      });
      expect(pending.createdAt).toBeInstanceOf(Date);
      expect(await memberships().existsBy({ memberId })).toBe(false);
      expect(await terms().existsBy({ memberId })).toBe(false);

      const rejected = await service.reject({
        requestId: pending.id,
        decidedById,
      });
      expect(rejected).toMatchObject({
        id: pending.id,
        status: 'rejected',
        submittedById,
        createdAt: pending.createdAt,
        decidedById,
        approvedTermId: null,
      });
      expect(rejected.decidedAt).toBeInstanceOf(Date);
      expect(
        await requests().findOneByOrFail({ id: pending.id }),
      ).toMatchObject(rejected);
      expect(await memberships().existsBy({ memberId })).toBe(false);
      expect(await terms().existsBy({ memberId })).toBe(false);
      await expect(
        service.approve({
          requestId: pending.id,
          decidedById,
        }),
      ).rejects.toMatchObject({ status: 409 });
    });

    it('generates a membership number and keeps it through renewal', async () => {
      const pending = await submitEnrollment();
      const approved = await service.approve({
        requestId: pending.id,
        decidedById,
      });
      expect(approved).toMatchObject({
        id: pending.id,
        status: 'approved',
        proposedOn: '2026-12-04',
        submittedById,
        createdAt: pending.createdAt,
        decidedById,
      });
      expect(approved.decidedAt).toBeInstanceOf(Date);
      expect(
        await requests().findOneByOrFail({ id: pending.id }),
      ).toMatchObject(approved);
      const membership = await memberships().findOneByOrFail({ memberId });
      expect(membership.membershipNumber).toBe('RISE-M-2026-000229');
      const history = await terms().findBy({ memberId });
      expect(history).toMatchObject([
        {
          id: approved.approvedTermId,
          enrolledOn: '2026-12-04',
          validUntil: '2027-06-02',
          recordedPremium: '400.25',
          suspendedOn: null,
        },
      ]);

      const renewal = await submitRenewal(history[0].id);
      await service.approve({ requestId: renewal.id, decidedById });
      expect(await memberships().findOneByOrFail({ memberId })).toEqual(
        membership,
      );
    });

    it('skips an occupied membership number and allocates distinct numbers for concurrent enrollments', async () => {
      const occupiedMemberId = await createMember(
        'Fictional',
        'Existing Coverage',
      );
      const otherMemberId = await createMember(
        'Fictional',
        'Concurrent Coverage',
      );
      await queryRunner.query(
        `INSERT INTO "${schema}"."insurance_membership" ("memberId", "membershipNumber")
         VALUES ($1, 'RISE-M-2026-000229')`,
        [occupiedMemberId],
      );
      const first = await submitEnrollment();
      const second = await service.submit({
        kind: 'enrollment',
        memberId: otherMemberId,
        submittedById,
        proposedOn: '2026-12-04',
      });
      await Promise.all([
        service.approve({ requestId: first.id, decidedById }),
        service.approve({ requestId: second.id, decidedById }),
      ]);
      const allocations = await Promise.all(
        [occupiedMemberId, memberId, otherMemberId].map((id) =>
          memberships().findOneByOrFail({ memberId: id }),
        ),
      );
      expect(
        allocations.map(({ membershipNumber }) => membershipNumber).sort(),
      ).toEqual([
        'RISE-M-2026-000229',
        'RISE-M-2026-000230',
        'RISE-M-2026-000231',
      ]);
    });

    it('reserves a submitted Sheets ID while new enrollments are approved', async () => {
      const priorMemberId = await createMember(
        'Fictional',
        'Prior Sheets Member',
      );
      const existingMembershipNumber = 'RISE-M-2026-000229';
      const claim = await service.submit({
        kind: 'enrollment',
        memberId: priorMemberId,
        submittedById,
        proposedOn: '2026-12-04',
        existingMembershipNumber,
      });
      await expect(
        service.submit({
          kind: 'enrollment',
          memberId,
          submittedById,
          proposedOn: '2026-12-04',
          existingMembershipNumber,
        }),
      ).rejects.toMatchObject({ status: 409 });

      const next = await submitEnrollment();
      await service.approve({ requestId: next.id, decidedById });
      await service.approve({ requestId: claim.id, decidedById });
      expect(await memberships().findOneByOrFail({ memberId })).toMatchObject({
        membershipNumber: 'RISE-M-2026-000230',
      });
      expect(
        await memberships().findOneByOrFail({ memberId: priorMemberId }),
      ).toMatchObject({ membershipNumber: existingMembershipNumber });
    });

    it('issues the remaining 2026 numbers through 000250 and leaves later requests pending', async () => {
      for (let number = 229; number <= 250; number++) {
        const id = await createMember('Fictional', `2026 Member ${number}`);
        const pending = await service.submit({
          kind: 'enrollment',
          memberId: id,
          submittedById,
          proposedOn: '2026-12-31',
        });
        await service.approve({ requestId: pending.id, decidedById });
        expect(
          await memberships().findOneByOrFail({ memberId: id }),
        ).toMatchObject({
          membershipNumber: `RISE-M-2026-${String(number).padStart(6, '0')}`,
        });
      }

      const exhausted = await submitEnrollment();
      await expect(
        service.approve({ requestId: exhausted.id, decidedById }),
      ).rejects.toMatchObject({ status: 409 });
      expect(
        await requests().findOneByOrFail({ id: exhausted.id }),
      ).toMatchObject({ status: 'pending', approvedTermId: null });
      expect(await memberships().existsBy({ memberId })).toBe(false);
      expect(await terms().existsBy({ memberId })).toBe(false);
    });

    it('uses the entered enrollment date from 2027 and keeps the dated count across years', async () => {
      for (const [proposedOn, expectedNumber] of [
        ['2027-01-10', '2027-01-10-251'],
        ['2028-01-03', '2028-01-03-252'],
      ]) {
        const id = await createMember(
          'Fictional',
          `Dated Member ${proposedOn}`,
        );
        const pending = await service.submit({
          kind: 'enrollment',
          memberId: id,
          submittedById,
          proposedOn,
        });
        await service.approve({ requestId: pending.id, decidedById });
        expect(
          await memberships().findOneByOrFail({ memberId: id }),
        ).toMatchObject({ membershipNumber: expectedNumber });
      }

      const earlier = await submitEnrollment();
      await service.approve({ requestId: earlier.id, decidedById });
      expect(await memberships().findOneByOrFail({ memberId })).toMatchObject({
        membershipNumber: 'RISE-M-2026-000229',
      });
    });

    it('allows only one of two pending claims of the same existing number to be approved', async () => {
      const otherMemberId = await createMember('Fictional', 'Duplicate Claim');
      const existingMembershipNumber = 'RISE-M-2026-000228';
      await requests().insert(
        [memberId, otherMemberId].map((id) => ({
          kind: 'enrollment' as const,
          memberId: id,
          submittedById,
          proposedOn: '2026-12-04',
          membershipNumber: existingMembershipNumber,
        })),
      );
      const pending = await requests().find();

      const decisions = await Promise.allSettled(
        pending.map(({ id }) =>
          service.approve({ requestId: id, decidedById }),
        ),
      );
      expect(decisions.map(({ status }) => status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      expect(
        decisions.find(({ status }) => status === 'rejected'),
      ).toMatchObject({ reason: { status: 409 } });
      expect(
        await memberships().countBy({
          membershipNumber: existingMembershipNumber,
        }),
      ).toBe(1);
      expect(await requests().countBy({ status: 'pending' })).toBe(1);
      expect(await terms().count()).toBe(1);
    });

    it('keeps current coverage during pending and rejected renewals, then replaces it on approval', async () => {
      const previous = await recordExistingEnrollment();
      const pending = await submitRenewal(previous.id);
      expect(pending).toMatchObject({
        status: 'pending',
        expectedTermId: previous.id,
        approvedTermId: null,
      });
      expect(await terms().findBy({ memberId })).toMatchObject([previous]);
      await service.reject({ requestId: pending.id, decidedById });
      expect(await terms().findBy({ memberId })).toMatchObject([previous]);

      const next = await submitRenewal(previous.id);
      const approved = await service.approve({
        requestId: next.id,
        decidedById,
      });
      expect(approved).toMatchObject({
        status: 'approved',
        kind: 'renewal',
        expectedTermId: previous.id,
        proposedOn: '2027-05-20',
        submittedById,
        decidedById,
      });
      expect(approved.decidedAt).toBeInstanceOf(Date);
      expect(
        await terms().find({
          where: { memberId },
          order: { enrolledOn: 'DESC' },
        }),
      ).toMatchObject([
        {
          id: approved.approvedTermId,
          enrolledOn: '2027-05-20',
          validUntil: '2027-11-16',
          recordedPremium: '450.50',
          suspendedOn: null,
        },
        {
          id: previous.id,
          enrolledOn: '2026-12-04',
          validUntil: '2027-06-02',
          recordedPremium: '400.25',
          suspendedOn: '2027-05-20',
        },
      ]);
    });

    it('serializes simultaneous decisions on the same request', async () => {
      const pending = await submitEnrollment();
      const decision = {
        requestId: pending.id,
        decidedById,
      };
      const decisions = await Promise.allSettled([
        service.approve(decision),
        service.approve(decision),
      ]);
      expect(decisions.map(({ status }) => status).sort()).toEqual([
        'fulfilled',
        'rejected',
      ]);
      expect(
        decisions.find(({ status }) => status === 'rejected'),
      ).toMatchObject({
        reason: { status: 409 },
      });
      const persisted = await requests().findOneByOrFail({ id: pending.id });
      expect(persisted).toMatchObject({ status: 'approved', decidedById });
      expect(await terms().findBy({ memberId })).toMatchObject([
        { id: persisted.approvedTermId },
      ]);
      await expect(service.reject(decision)).rejects.toMatchObject({
        status: 409,
      });
    });

    it('prevents inactive users from submitting or deciding requests', async () => {
      await expect(submitEnrollment(inactiveActorId)).rejects.toMatchObject({
        status: 403,
      });
      expect(await requests().existsBy({ memberId })).toBe(false);

      const pending = await submitEnrollment();
      const inactiveDecision = {
        requestId: pending.id,
        decidedById: inactiveActorId,
      };
      await expect(service.approve(inactiveDecision)).rejects.toMatchObject({
        status: 403,
      });
      await expect(service.reject(inactiveDecision)).rejects.toMatchObject({
        status: 403,
      });
      expect(
        await requests().findOneByOrFail({ id: pending.id }),
      ).toMatchObject(pending);
      expect(await memberships().existsBy({ memberId })).toBe(false);
    });

    it('preserves a legacy pending request when its proposed date is missing', async () => {
      await requests().insert({ kind: 'enrollment', memberId, submittedById });
      const pending = await requests().findOneByOrFail({ memberId });
      await expect(
        service.approve({ requestId: pending.id, decidedById }),
      ).rejects.toMatchObject({ status: 409 });
      expect(
        await requests().findOneByOrFail({ id: pending.id }),
      ).toMatchObject({
        status: 'pending',
        proposedOn: null,
        approvedTermId: null,
      });
      expect(await memberships().existsBy({ memberId })).toBe(false);
    });

    it('requires the internal self-approval permission to approve one’s own request', async () => {
      const pending = await submitEnrollment(adminId);
      const decision = { requestId: pending.id, decidedById: adminId };
      await expect(service.approve(decision)).rejects.toMatchObject({
        status: 403,
      });
      expect(await terms().existsBy({ memberId })).toBe(false);

      await expect(
        service.approve({ ...decision, allowSelfApproval: true }),
      ).resolves.toMatchObject({
        status: 'approved',
        submittedById: adminId,
        decidedById: adminId,
      });
    });

    it('leaves a stale renewal pending and preserves the newer coverage', async () => {
      const previous = await recordExistingEnrollment();
      const pending = await submitRenewal(previous.id);
      const current = await writer.recordRenewal({
        memberId,
        expectedTermId: previous.id,
        renewedOn: '2027-04-20',
      });
      await expect(
        service.approve({
          requestId: pending.id,
          decidedById,
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect(
        await requests().findOneByOrFail({ id: pending.id }),
      ).toMatchObject(pending);
      expect(
        await terms().find({
          where: { memberId },
          order: { enrolledOn: 'DESC' },
        }),
      ).toMatchObject([
        current,
        { id: previous.id, suspendedOn: '2027-04-20' },
      ]);
    });

    it.each(['enrollment', 'renewal'] as const)(
      'rolls back %s coverage when saving the decision fails at commit',
      async (kind) => {
        const previous =
          kind === 'renewal' ? await recordExistingEnrollment() : null;
        const pending = previous
          ? await submitRenewal(previous.id)
          : await submitEnrollment();
        await queryRunner.query(`
      CREATE FUNCTION "${schema}"."fail_fixture_decision"() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'Forced fixture request decision failure';
      END;
      $$;
      CREATE CONSTRAINT TRIGGER "fail_fixture_decision_at_commit"
        AFTER UPDATE ON "${schema}"."insurance_coverage_request"
        DEFERRABLE INITIALLY DEFERRED
        FOR EACH ROW WHEN (NEW."status" = 'approved')
        EXECUTE FUNCTION "${schema}"."fail_fixture_decision"();
    `);
        try {
          await expect(
            service.approve({
              requestId: pending.id,
              decidedById,
            }),
          ).rejects.toThrow('Forced fixture request decision failure');
        } finally {
          await queryRunner.query(`
        DROP TRIGGER "fail_fixture_decision_at_commit" ON "${schema}"."insurance_coverage_request";
        DROP FUNCTION "${schema}"."fail_fixture_decision"();
      `);
        }
        expect(
          await requests().findOneByOrFail({ id: pending.id }),
        ).toMatchObject(pending);
        expect(await terms().findBy({ memberId })).toMatchObject(
          previous ? [previous] : [],
        );
        expect(
          await counters().findOneByOrFail({ series: '2026' }),
        ).toMatchObject({
          lastIssued: 228,
        });
        if (!previous) {
          expect(await memberships().existsBy({ memberId })).toBe(false);
        }
      },
    );

    describe('insurance request HTTP workflow', () => {
      const requestPath = '/api/insurance/requests';
      const call = (method: 'get' | 'post', path: string, actorId: string) =>
        request(app.getHttpServer())[method](path).set('x-test-actor', actorId);
      const post = (path: string, actorId: string) =>
        call('post', path, actorId);
      const get = (path: string, actorId: string) => call('get', path, actorId);
      const requestBody = () => ({
        kind: 'enrollment',
        memberId,
        proposedOn: '2026-12-04',
        recordedPremium: '425.50',
      });

      beforeAll(async () => {
        const moduleRef = await Test.createTestingModule({
          controllers: [InsuranceRequestsController],
          providers: [
            RolesGuard,
            InsuranceRequestsQueryService,
            { provide: DataSource, useValue: dataSource },
            { provide: InsuranceCoverageRequestsService, useValue: service },
          ],
        }).compile();
        app = moduleRef.createNestApplication<INestApplication<App>>();
        app.use((req: Request, _res: Response, next: NextFunction) => {
          const userId = req.get('x-test-actor');
          const role = userId && staff.get(userId);
          if (role) req.user = { userId, role };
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

      it('allows Cashier submission and own reads while reserving decisions for Manager and Admin', async () => {
        await post(requestPath, otherCashierId).send(requestBody()).expect(201);
        const own = await requests().findOneByOrFail({ memberId });
        expect(own).toMatchObject({
          submittedById: otherCashierId,
          status: 'pending',
        });
        const other = await submitEnrollment();

        const listed = await get(requestPath, otherCashierId).expect(200);
        expect(listed.body).toMatchObject({ items: [{ id: own.id }] });
        await get(requestPath, otherCashierId)
          .query({ submittedById })
          .expect(400);
        const managed = await get(requestPath, decidedById).expect(200);
        const { items } = managed.body as { items: { id: string }[] };
        expect(items.map(({ id }) => id)).toEqual(
          expect.arrayContaining([own.id, other.id]),
        );
        await requests().update(
          { id: own.id },
          { createdAt: new Date('2000-01-01T00:00:00Z') },
        );
        await get(requestPath, decidedById)
          .query({
            sortBy: 'createdAt',
            sortDirection: 'asc',
            page: 2,
            limit: 1,
          })
          .expect(200)
          .expect(({ body }) => {
            expect(body).toMatchObject({
              items: [{ id: other.id }],
              total: 2,
              page: 2,
            });
          });
        await post(`${requestPath}/${own.id}/approve`, otherCashierId)
          .send({})
          .expect(403);
        await post(`${requestPath}/${own.id}/reject`, otherCashierId)
          .send({})
          .expect(403);
        await post(requestPath, loanProcessorId)
          .send(requestBody())
          .expect(403);
        await post(requestPath, decidedById).send(requestBody()).expect(403);

        await post(`${requestPath}/${own.id}/reject`, decidedById)
          .send({})
          .expect(200);
        await post(`${requestPath}/${other.id}/approve`, decidedById)
          .send({})
          .expect(200);
        expect(await requests().findOneByOrFail({ id: own.id })).toMatchObject({
          status: 'rejected',
          decidedById,
        });
        expect(
          await requests().findOneByOrFail({ id: other.id }),
        ).toMatchObject({ status: 'approved', decidedById });
      });

      it('rejects forged actors and dates and allows only Admin to approve their own request', async () => {
        await post(requestPath, submittedById)
          .send({ ...requestBody(), submittedById: adminId })
          .expect(400);
        await post(requestPath, submittedById)
          .send({ ...requestBody(), membershipNumber: 'FAKE-MEMBER-NO' })
          .expect(400);
        await post(requestPath, submittedById)
          .send({ ...requestBody(), proposedOn: '2027-02-29' })
          .expect(400);
        await post(requestPath, submittedById)
          .send({ kind: 'enrollment', memberId })
          .expect(400);
        expect(await requests().existsBy({ memberId })).toBe(false);

        const managerPending = await submitEnrollment(decidedById);
        await post(`${requestPath}/${managerPending.id}/approve`, decidedById)
          .send({ allowSelfApproval: true })
          .expect(400);
        await post(`${requestPath}/${managerPending.id}/approve`, decidedById)
          .send({ decidedById: adminId })
          .expect(400);
        await post(`${requestPath}/${managerPending.id}/approve`, decidedById)
          .send({})
          .expect(403);

        await post(requestPath, adminId).send(requestBody()).expect(201);
        const adminPending = await requests().findOneByOrFail({
          memberId,
          submittedById: adminId,
        });
        const approve = `${requestPath}/${adminPending.id}/approve`;
        await post(approve, adminId)
          .send({ effectiveOn: '2026-12-05' })
          .expect(400);
        expect(await terms().existsBy({ memberId })).toBe(false);
        await post(approve, adminId).send({}).expect(200);
        expect(
          await requests().findOneByOrFail({ id: adminPending.id }),
        ).toMatchObject({ status: 'approved', decidedById: adminId });
        expect(await terms().findOneByOrFail({ memberId })).toMatchObject({
          enrolledOn: '2026-12-04',
          validUntil: '2027-06-02',
        });
      });

      it('limits borrower lookup to intake staff and returns only intake data', async () => {
        const lookupMemberId = await createMember('Ada', 'Fixture Lookup');
        const term = await writer.recordEnrollment({
          memberId: lookupMemberId,
          membershipNumber: 'INS-LOOKUP',
          enrolledOn: '2026-12-04',
          recordedPremium: '425.50',
        });
        const path = `${requestPath}/members`;
        const query = { search: 'Fixture Lookup', centerId, page: 1, limit: 5 };

        await get(path, decidedById).query(query).expect(403);
        await get(path, loanProcessorId).query(query).expect(403);
        await get(path, loanProcessorId)
          .query({ memberId: lookupMemberId })
          .expect(403);
        await get(path, otherCashierId)
          .query({ memberId: 'invalid' })
          .expect(400);
        const exactMatch = await get(path, otherCashierId)
          .query({ memberId: lookupMemberId, limit: 1 })
          .expect(200);
        expect(exactMatch.body).toMatchObject({
          items: [{ memberId: lookupMemberId, latestTerm: { id: term.id } }],
          total: 1,
        });
        await get(path, otherCashierId)
          .query(query)
          .expect(200, {
            items: [
              {
                memberId: lookupMemberId,
                borrowerName: 'Ada Fixture Lookup',
                centerId,
                centerName: 'Fixture Center',
                membershipNumber: 'INS-LOOKUP',
                latestTerm: {
                  id: term.id,
                  enrolledOn: '2026-12-04',
                  validUntil: '2027-06-02',
                  suspendedOn: null,
                },
              },
            ],
            page: 1,
            limit: 5,
            total: 1,
            totalPages: 1,
          });
      });

      it('preserves both Sheets dates through approval and uses 180 days on renewal', async () => {
        const existingMembershipNumber = 'RISE-M-2026-000228';
        const proposedOn = '2026-07-23';
        const existingValidUntil = '2027-01-20';
        const submitted = await post(requestPath, submittedById)
          .send({
            ...requestBody(),
            proposedOn,
            existingMembershipNumber,
            existingValidUntil,
          })
          .expect(201);
        expect(submitted.body).toMatchObject({
          existingMembershipNumber,
          existingValidUntil,
          membershipNumber: null,
          status: 'pending',
        });
        const { id } = submitted.body as { id: string };

        const queue = await get(requestPath, decidedById).expect(200);
        expect(queue.body).toMatchObject({
          items: [
            {
              id,
              proposedOn,
              existingMembershipNumber,
              existingValidUntil,
              membershipNumber: null,
            },
          ],
        });
        const approved = await post(`${requestPath}/${id}/approve`, decidedById)
          .send({})
          .expect(200);
        expect(approved.body).toMatchObject({
          existingMembershipNumber,
          membershipNumber: existingMembershipNumber,
          status: 'approved',
          approvedTerm: {
            enrolledOn: proposedOn,
            validUntil: existingValidUntil,
          },
        });
        const renewal = await submitRenewal(
          (approved.body as { approvedTerm: { id: string } }).approvedTerm.id,
        );
        const renewed = await post(
          `${requestPath}/${renewal.id}/approve`,
          decidedById,
        )
          .send({})
          .expect(200);
        expect(renewed.body).toMatchObject({
          existingMembershipNumber: null,
          existingValidUntil: null,
          membershipNumber: existingMembershipNumber,
          status: 'approved',
          approvedTerm: {
            enrolledOn: '2027-05-20',
            validUntil: '2027-11-16',
          },
        });
        expect(
          await counters().findOneByOrFail({ series: '2026' }),
        ).toMatchObject({
          lastIssued: 228,
        });
      });

      it('rejects invalid Sheets dates and expiry overrides on ordinary enrollments and renewals', async () => {
        const existingValidUntil = '2027-01-19';
        const existingMembershipNumber = 'RISE-M-2026-000228';
        await post(requestPath, submittedById)
          .send({ ...requestBody(), existingValidUntil })
          .expect(400);

        for (const invalidExpiry of ['2027-02-30', '2026-12-03']) {
          await post(requestPath, submittedById)
            .send({
              ...requestBody(),
              existingMembershipNumber,
              existingValidUntil: invalidExpiry,
            })
            .expect(400);
        }

        const previous = await recordExistingEnrollment();
        await post(requestPath, submittedById)
          .send({
            ...requestBody(),
            kind: 'renewal',
            expectedTermId: previous.id,
            existingValidUntil,
          })
          .expect(400);
        expect(await requests().existsBy({ memberId })).toBe(false);
      });

      it('rejects an out-of-range existing number and an existing number on renewal', async () => {
        await post(requestPath, submittedById)
          .send({
            ...requestBody(),
            existingMembershipNumber: 'RISE-M-2026-000251',
          })
          .expect(400);

        const previous = await recordExistingEnrollment();
        await post(requestPath, submittedById)
          .send({
            ...requestBody(),
            kind: 'renewal',
            expectedTermId: previous.id,
            existingMembershipNumber: 'RISE-M-2026-000228',
          })
          .expect(400);
        expect(await requests().existsBy({ memberId })).toBe(false);
      });
    });
  },
);
