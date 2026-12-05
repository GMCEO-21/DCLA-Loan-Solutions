import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ROLE } from '../auth/roles.constants';
import { Roles } from '../auth/roles.decorator';
import {
  FindInsuranceQueryDto,
  InsurancePageQueryDto,
} from './dto/find-insurance-query.dto';
import { InsuranceService } from './insurance.service';

@Roles(ROLE.Manager)
@Controller('insurance')
export class InsuranceController {
  constructor(private readonly insuranceService: InsuranceService) {}

  @Get()
  findAll(@Query() query: FindInsuranceQueryDto) {
    return this.insuranceService.findAll(query);
  }

  @Get(':memberId/terms')
  findTerms(
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Query() query: InsurancePageQueryDto,
  ) {
    return this.insuranceService.findTerms(memberId, query);
  }
}
