import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { InsuranceMembership } from './insurance-membership.entity';

@Entity('insurance_coverage_term')
@Index('IDX_insurance_coverage_term_member_history', [
  'memberId',
  'enrolledOn',
  'createdAt',
  'id',
])
@Check(
  'CHK_insurance_coverage_term_dates',
  `
  "enrolledOn" >= DATE '0001-01-01'
  AND "validUntil" BETWEEN "enrolledOn" AND DATE '9999-12-31'
  AND ("suspendedOn" IS NULL OR "suspendedOn" BETWEEN "enrolledOn" AND DATE '9999-12-31')
`,
)
@Check(
  'CHK_insurance_coverage_term_premium',
  `
  "recordedPremium" IS NULL
  OR ("recordedPremium" >= 0 AND "recordedPremium" <> 'NaN'::numeric)
`,
)
export class InsuranceCoverageTerm {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'PK_insurance_coverage_term_id',
  })
  id: string;

  @Column('uuid')
  memberId: string;

  @ManyToOne(() => InsuranceMembership, {
    nullable: false,
    onDelete: 'RESTRICT',
  })
  @JoinColumn({
    name: 'memberId',
    foreignKeyConstraintName: 'FK_insurance_coverage_term_membership',
  })
  membership: InsuranceMembership;

  @Column('date')
  enrolledOn: string;

  @Column('date')
  validUntil: string;

  @Column('date', { nullable: true })
  suspendedOn: string | null;

  @Column('numeric', { precision: 12, scale: 2, nullable: true })
  recordedPremium: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
