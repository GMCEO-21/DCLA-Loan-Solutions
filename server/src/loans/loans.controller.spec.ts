import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import * as request from 'supertest';
import type { App } from 'supertest/types';
import { ROLE } from '../auth/roles.constants';
import { RolesGuard } from '../auth/roles.guard';
import { LoansController } from './loans.controller';
import { LoansService } from './loans.service';
import { CreateLoanDto } from './dto/create-loan.dto';
import { ReloanDto } from './dto/reloan.dto';
import { LoanChargesService } from './loan-charges.service';
import { LoanChargeSweepService } from './loan-charge-sweep.service';

describe('LoansController', () => {
  let controller: LoansController;
  let service: { create: jest.Mock; reloan: jest.Mock };

  beforeEach(async () => {
    service = { create: jest.fn(), reloan: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LoansController],
      providers: [
        { provide: LoansService, useValue: service },
        { provide: LoanChargesService, useValue: {} },
        { provide: LoanChargeSweepService, useValue: {} },
      ],
    }).compile();

    controller = module.get<LoansController>(LoansController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('propagates the authenticated loan-creation actor separately from the DTO', async () => {
    const dto = { borrowerId: 'member-1' } as CreateLoanDto;
    service.create.mockResolvedValue({ id: 'loan-1' });

    await controller.create(dto, { user: { userId: 'loan-processor-1' } });

    expect(service.create).toHaveBeenCalledWith(dto, 'loan-processor-1');
  });

  it('propagates the authenticated reloan actor separately from the DTO', async () => {
    const dto = { newPrincipalAmount: 10_000 } as ReloanDto;
    service.reloan.mockResolvedValue({ newLoanId: 'loan-2' });

    await controller.reloan('loan-1', dto, {
      user: { userId: 'loan-processor-1' },
    });

    expect(service.reloan).toHaveBeenCalledWith(
      'loan-1',
      dto,
      'loan-processor-1',
    );
  });
});

describe('LoansController waiver endpoints', () => {
  let app: INestApplication;
  let httpServer: App;
  const actor = 'waiver-actor';
  const loanId = '00000000-0000-4000-8000-000000000001';
  const waivers = `/loans/${loanId}/waivers`;
  const payload = {
    penaltyPercentage: 50,
    expectedPenaltyOutstanding: 200,
    requestId: '00000000-0000-4000-8000-000000000002',
    reason: 'Approved hardship adjustment',
  };
  const service = {
    previewPenaltyWaiver: jest.fn().mockResolvedValue({ waiverAmount: 100 }),
    applyPenaltyWaiverPreset: jest
      .fn()
      .mockResolvedValue({ waiverId: 'waiver-1' }),
    applyWaiver: jest.fn().mockResolvedValue({ waiver: { id: 'manual-1' } }),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [LoansController],
      providers: [
        RolesGuard,
        { provide: LoansService, useValue: service },
        { provide: LoanChargesService, useValue: {} },
        { provide: LoanChargeSweepService, useValue: {} },
      ],
    }).compile();
    app = module.createNestApplication();
    app.use((req: Request, _res: Response, next: NextFunction) => {
      req.user = { userId: actor, role: req.get('x-test-role') };
      next();
    });
    app.useGlobalGuards(module.get(RolesGuard));
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
    httpServer = app.getHttpServer() as App;
  });

  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());

  it.each([ROLE.Manager, ROLE.Admin])(
    'permits %s to preview and confirm',
    async (role) => {
      await request(httpServer)
        .get(`${waivers}/penalty-preview?penaltyPercentage=50`)
        .set('x-test-role', role)
        .expect('Cache-Control', 'no-store')
        .expect(200, { waiverAmount: 100 });
      await request(httpServer)
        .post(`${waivers}/penalty-presets`)
        .set('x-test-role', role)
        .send({ ...payload, reason: `  ${payload.reason}  ` })
        .expect(201, { waiverId: 'waiver-1' });
      expect(service.previewPenaltyWaiver).toHaveBeenCalledWith(loanId, 50);
      expect(service.applyPenaltyWaiverPreset).toHaveBeenCalledWith(
        loanId,
        payload,
        actor,
      );
    },
  );

  it.each([ROLE.Cashier, ROLE.LoanProcessor, ROLE.SuperAdmin])(
    'denies preset access to %s',
    async (role) => {
      await request(httpServer)
        .get(`${waivers}/penalty-preview?penaltyPercentage=50`)
        .set('x-test-role', role)
        .expect(403);
      await request(httpServer)
        .post(`${waivers}/penalty-presets`)
        .set('x-test-role', role)
        .send(payload)
        .expect(403);
      expect(service.previewPenaltyWaiver).not.toHaveBeenCalled();
      expect(service.applyPenaltyWaiverPreset).not.toHaveBeenCalled();
    },
  );

  it('rejects an unsupported preview percentage', async () => {
    await request(httpServer)
      .get(`${waivers}/penalty-preview?penaltyPercentage=60`)
      .set('x-test-role', ROLE.Manager)
      .expect(400);
    expect(service.previewPenaltyWaiver).not.toHaveBeenCalled();
  });

  it.each([
    ['unsupported percentage', { penaltyPercentage: 60 }],
    ['blank reason', { reason: ' ' }],
    ['invalid request ID', { requestId: 'invalid' }],
    ['negative balance', { expectedPenaltyOutstanding: -1 }],
    ['fractional cent', { expectedPenaltyOutstanding: 200.001 }],
    ['PDI waiver', { pastDueInterestWaiver: 10 }],
  ])('rejects a preset submission with %s', async (_case, change) => {
    await request(httpServer)
      .post(`${waivers}/penalty-presets`)
      .set('x-test-role', ROLE.Manager)
      .send({ ...payload, ...change })
      .expect(400);
    expect(service.applyPenaltyWaiverPreset).not.toHaveBeenCalled();
  });

  it('accepts the existing manual PDI request with no reason', async () => {
    const body = { pastDueInterestWaiver: 10 };
    await request(httpServer)
      .post(waivers)
      .set('x-test-role', ROLE.Manager)
      .send(body)
      .expect(201, { waiver: { id: 'manual-1' } });
    expect(service.applyWaiver).toHaveBeenCalledWith(loanId, body, actor);
    expect(service.applyPenaltyWaiverPreset).not.toHaveBeenCalled();
  });
});
