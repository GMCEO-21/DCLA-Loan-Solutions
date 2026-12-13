import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
} from '@nestjs/common';
import { ROLE } from '../auth/roles.constants';
import { Roles } from '../auth/roles.decorator';
import {
  FindInsuranceMonitoringQueryDto,
  InsurancePageQueryDto,
  InsurancePremiumSummaryQueryDto,
} from './dto/find-insurance-query.dto';
import { InsuranceService } from './insurance.service';

type InsurancePrincipal = { user?: { role?: string } };

@Roles(ROLE.Manager)
@Controller('insurance')
export class InsuranceController {
  constructor(private readonly insuranceService: InsuranceService) {}

  @Get()
  @Roles(ROLE.Manager, ROLE.Cashier, ROLE.LoanProcessor)
  findAll(
    @Query() query: FindInsuranceMonitoringQueryDto,
    @Req() { user }: InsurancePrincipal,
  ) {
    const canViewPayments =
      user?.role === ROLE.Admin || user?.role === ROLE.Manager;
    return this.insuranceService.findAll(query, canViewPayments);
  }

  @Get('coverage-summary')
  @Roles(ROLE.Manager, ROLE.Cashier, ROLE.LoanProcessor)
  getCoverageSummary(@Query() query: InsurancePremiumSummaryQueryDto) {
    return this.insuranceService.getCoverageSummary(query);
  }

  @Get(':memberId/status')
  @Roles(ROLE.Manager, ROLE.Cashier, ROLE.LoanProcessor)
  getMemberStatus(@Param('memberId', ParseUUIDPipe) memberId: string) {
    return this.insuranceService.getMemberStatus(memberId);
  }

  @Get('premium-summary')
  getPremiumSummary(@Query() query: InsurancePremiumSummaryQueryDto) {
    return this.insuranceService.getPremiumSummary(query);
  }

  @Roles(ROLE.LoanProcessor)
  @Get('reloan-reminder/:loanId')
  @Header('Cache-Control', 'no-store')
  getReloanReminder(@Param('loanId', ParseUUIDPipe) loanId: string) {
    return this.insuranceService.getReloanReminder(loanId);
  }

  @Get(':memberId/terms')
  findTerms(
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Query() query: InsurancePageQueryDto,
  ) {
    return this.insuranceService.findTerms(memberId, query);
  }
}
