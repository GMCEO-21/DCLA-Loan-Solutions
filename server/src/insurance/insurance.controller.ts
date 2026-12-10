import {
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import { ROLE } from '../auth/roles.constants';
import { Roles } from '../auth/roles.decorator';
import {
  FindInsuranceMonitoringQueryDto,
  InsurancePageQueryDto,
  InsurancePremiumSummaryQueryDto,
} from './dto/find-insurance-query.dto';
import { InsuranceService } from './insurance.service';

@Roles(ROLE.Manager)
@Controller('insurance')
export class InsuranceController {
  constructor(private readonly insuranceService: InsuranceService) {}

  @Get()
  findAll(@Query() query: FindInsuranceMonitoringQueryDto) {
    return this.insuranceService.findAll(query);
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
