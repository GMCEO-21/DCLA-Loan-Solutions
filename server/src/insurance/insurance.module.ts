import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InsuranceCoverageTerm } from './entities/insurance-coverage-term.entity';
import { InsuranceMembership } from './entities/insurance-membership.entity';
import { InsuranceCoverageWriter } from './insurance-coverage-writer.service';
import { InsuranceController } from './insurance.controller';
import { InsuranceService } from './insurance.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([InsuranceMembership, InsuranceCoverageTerm]),
  ],
  controllers: [InsuranceController],
  providers: [InsuranceService, InsuranceCoverageWriter],
})
export class InsuranceModule {}
