import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InsuranceCoverageRequest } from './entities/insurance-coverage-request.entity';
import { InsuranceCoverageTerm } from './entities/insurance-coverage-term.entity';
import { InsuranceMembershipNumberCounter } from './entities/insurance-membership-number-counter.entity';
import { InsuranceMembership } from './entities/insurance-membership.entity';
import { InsuranceCoverageRequestsService } from './insurance-coverage-requests.service';
import { InsuranceCoverageWriter } from './insurance-coverage-writer.service';
import { InsuranceRequestsController } from './insurance-requests.controller';
import { InsuranceRequestsQueryService } from './insurance-requests-query.service';
import { InsuranceController } from './insurance.controller';
import { InsuranceService } from './insurance.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      InsuranceMembership,
      InsuranceMembershipNumberCounter,
      InsuranceCoverageTerm,
      InsuranceCoverageRequest,
    ]),
  ],
  controllers: [InsuranceController, InsuranceRequestsController],
  providers: [
    InsuranceService,
    InsuranceCoverageWriter,
    InsuranceCoverageRequestsService,
    InsuranceRequestsQueryService,
  ],
})
export class InsuranceModule {}
