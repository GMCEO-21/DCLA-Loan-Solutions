import { randomUUID } from 'node:crypto';
import { DataSource, type QueryRunner } from 'typeorm';
import { Center } from '../src/centers/entities/center.entity';
import { Collection } from '../src/collections/entities/collection.entity';
import { InsuranceCoverageRequest } from '../src/insurance/entities/insurance-coverage-request.entity';
import { InsuranceCoverageTerm } from '../src/insurance/entities/insurance-coverage-term.entity';
import { InsuranceMembership } from '../src/insurance/entities/insurance-membership.entity';
import { InsuranceCoverageRequestsService } from '../src/insurance/insurance-coverage-requests.service';
import { InsuranceCoverageWriter } from '../src/insurance/insurance-coverage-writer.service';
import { LoanWaiver } from '../src/loans/entities/loan-waiver.entity';
import { Loan } from '../src/loans/loan.entity';
import { Member } from '../src/members/entities/member.entity';
import { CreateInsuranceCoverage1796400000000 } from '../src/migrations/1796400000000-CreateInsuranceCoverage';
import { CreateInsuranceCoverageRequests1796486400000 } from '../src/migrations/1796486400000-CreateInsuranceCoverageRequests';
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
    const membershipNumber = 'INS-REQUEST-FIXTURE';
    let dataSource: DataSource;
    let queryRunner: QueryRunner;
    let writer: InsuranceCoverageWriter;
    let service: InsuranceCoverageRequestsService;
    let memberId: string;
    let schemaCreated = false;

    const requests = () => dataSource.getRepository(InsuranceCoverageRequest);
    const terms = () => dataSource.getRepository(InsuranceCoverageTerm);
    const memberships = () => dataSource.getRepository(InsuranceMembership);

    const submitEnrollment = (actorId = submittedById) =>
      service.submit({
        kind: 'enrollment',
        memberId,
        submittedById: actorId,
        proposedOn: '2026-12-01',
        membershipNumber,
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
        proposedOn: '2027-05-15',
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
      CREATE TABLE "member" ("id" uuid PRIMARY KEY);
      CREATE TABLE "user" (
        "id" uuid PRIMARY KEY,
        "isActive" boolean NOT NULL DEFAULT true
      );
    `);
      await queryRunner.query(
        `INSERT INTO "user" ("id", "isActive") VALUES ($1, true), ($2, true), ($3, false)`,
        [submittedById, decidedById, inactiveActorId],
      );
      await new CreateInsuranceCoverage1796400000000().up(queryRunner);
      await requestMigration.up(queryRunner);
      writer = new InsuranceCoverageWriter(dataSource);
      service = new InsuranceCoverageRequestsService(dataSource, writer);
    });

    beforeEach(async () => {
      memberId = randomUUID();
      await queryRunner.query(
        `INSERT INTO "${schema}"."member" ("id") VALUES ($1)`,
        [memberId],
      );
    });

    afterAll(async () => {
      try {
        if (schemaCreated) {
          await queryRunner.query(`DROP SCHEMA "${schema}" CASCADE`);
        }
      } finally {
        await queryRunner?.release();
        if (dataSource?.isInitialized) await dataSource.destroy();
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
          { table_name: 'insurance_coverage_term' },
          { table_name: 'insurance_membership' },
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
        membershipNumber,
        proposedOn: '2026-12-01',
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
          effectiveOn: '2026-12-04',
        }),
      ).rejects.toMatchObject({ status: 409 });
    });

    it('links an approved enrollment to coverage beginning on the explicit effective date', async () => {
      const pending = await submitEnrollment();
      const approved = await service.approve({
        requestId: pending.id,
        decidedById,
        effectiveOn: '2026-12-04',
      });
      expect(approved).toMatchObject({
        id: pending.id,
        status: 'approved',
        proposedOn: '2026-12-01',
        submittedById,
        createdAt: pending.createdAt,
        decidedById,
      });
      expect(approved.decidedAt).toBeInstanceOf(Date);
      expect(
        await requests().findOneByOrFail({ id: pending.id }),
      ).toMatchObject(approved);
      expect(await memberships().findOneByOrFail({ memberId })).toMatchObject({
        membershipNumber,
      });
      expect(await terms().findBy({ memberId })).toMatchObject([
        {
          id: approved.approvedTermId,
          enrolledOn: '2026-12-04',
          validUntil: '2027-06-04',
          recordedPremium: '400.25',
          suspendedOn: null,
        },
      ]);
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
        effectiveOn: '2027-05-20',
      });
      expect(approved).toMatchObject({
        status: 'approved',
        kind: 'renewal',
        expectedTermId: previous.id,
        proposedOn: '2027-05-15',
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
          validUntil: '2027-11-20',
          recordedPremium: '450.50',
          suspendedOn: null,
        },
        {
          id: previous.id,
          enrolledOn: '2026-12-04',
          validUntil: '2027-06-04',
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
        effectiveOn: '2026-12-04',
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
      await expect(
        service.approve({ ...inactiveDecision, effectiveOn: '2026-12-04' }),
      ).rejects.toMatchObject({ status: 403 });
      await expect(service.reject(inactiveDecision)).rejects.toMatchObject({
        status: 403,
      });
      expect(
        await requests().findOneByOrFail({ id: pending.id }),
      ).toMatchObject(pending);
      expect(await memberships().existsBy({ memberId })).toBe(false);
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
          effectiveOn: '2027-05-20',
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

    it('rolls back renewal coverage when saving the decision fails at commit', async () => {
      const previous = await recordExistingEnrollment();
      const pending = await submitRenewal(previous.id);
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
            effectiveOn: '2027-05-20',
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
      expect(await terms().findBy({ memberId })).toMatchObject([previous]);
    });
  },
);
