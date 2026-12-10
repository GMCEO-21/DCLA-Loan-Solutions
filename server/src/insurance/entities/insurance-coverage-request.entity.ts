import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Member } from '../../members/entities/member.entity';
import { User } from '../../users/user.entity';
import { InsuranceCoverageTerm } from './insurance-coverage-term.entity';

export type InsuranceRequestKind = 'enrollment' | 'renewal';
export type InsuranceRequestStatus = 'pending' | 'approved' | 'rejected';

@Entity('insurance_coverage_request')
@Index('IDX_insurance_request_member', ['memberId'])
@Index('UQ_insurance_request_approved_term', ['approvedTermId'], {
  unique: true,
  where: '"approvedTermId" IS NOT NULL',
})
@Check(
  'CHK_insurance_request_kind',
  `
  ("kind" = 'enrollment' AND "expectedTermId" IS NULL)
  OR ("kind" = 'renewal' AND "expectedTermId" IS NOT NULL AND "membershipNumber" IS NULL)
`,
)
@Check(
  'CHK_insurance_request_decision',
  `
  ("status" = 'pending' AND "decidedById" IS NULL AND "decidedAt" IS NULL AND "approvedTermId" IS NULL)
  OR ("status" = 'approved' AND "decidedById" IS NOT NULL AND "decidedAt" IS NOT NULL AND "approvedTermId" IS NOT NULL)
  OR ("status" = 'rejected' AND "decidedById" IS NOT NULL AND "decidedAt" IS NOT NULL AND "approvedTermId" IS NULL)
`,
)
@Check(
  'CHK_insurance_request_proposed_on',
  `"proposedOn" BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'`,
)
@Check('CHK_insurance_request_number', `btrim("membershipNumber") <> ''`)
@Check(
  'CHK_insurance_request_existing_valid_until',
  `"existingValidUntil" IS NULL OR (
    "kind" = 'enrollment' AND "membershipNumber" IS NOT NULL
    AND "proposedOn" IS NOT NULL
    AND "existingValidUntil" BETWEEN "proposedOn" AND DATE '9999-12-31'
  )`,
)
@Check(
  'CHK_insurance_request_premium',
  `"recordedPremium" >= 0 AND "recordedPremium" <> 'NaN'::numeric`,
)
export class InsuranceCoverageRequest {
  @PrimaryGeneratedColumn('uuid', {
    primaryKeyConstraintName: 'PK_insurance_request_id',
  })
  id: string;

  @Column('uuid')
  memberId: string;

  @ManyToOne(() => Member, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'memberId',
    foreignKeyConstraintName: 'FK_insurance_request_member',
  })
  member: Member;

  @Column('text')
  kind: InsuranceRequestKind;

  @Column('text', { default: 'pending' })
  status: InsuranceRequestStatus;

  @Column('date', { nullable: true })
  proposedOn: string | null;

  @Column('text', { nullable: true })
  membershipNumber: string | null;

  @Column('date', { nullable: true })
  existingValidUntil: string | null;

  @Column('numeric', { precision: 12, scale: 2, nullable: true })
  recordedPremium: string | null;

  @Column('uuid', { nullable: true })
  expectedTermId: string | null;

  @ManyToOne(() => InsuranceCoverageTerm, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'expectedTermId',
    foreignKeyConstraintName: 'FK_insurance_request_expected_term',
  })
  expectedTerm: InsuranceCoverageTerm | null;

  @Column('uuid')
  submittedById: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'submittedById',
    foreignKeyConstraintName: 'FK_insurance_request_submitter',
  })
  submittedBy: User;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column('uuid', { nullable: true })
  decidedById: string | null;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'decidedById',
    foreignKeyConstraintName: 'FK_insurance_request_decider',
  })
  decidedBy: User | null;

  @Column('timestamptz', { nullable: true })
  decidedAt: Date | null;

  @Column('uuid', { nullable: true })
  approvedTermId: string | null;

  @ManyToOne(() => InsuranceCoverageTerm, { onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'approvedTermId',
    foreignKeyConstraintName: 'FK_insurance_request_approved_term',
  })
  approvedTerm: InsuranceCoverageTerm | null;
}
