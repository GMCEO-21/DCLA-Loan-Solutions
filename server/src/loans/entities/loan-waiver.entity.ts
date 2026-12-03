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
import { Loan } from '../loan.entity';

@Entity()
@Index('UQ_loan_waiver_request_id', ['requestId'], {
  unique: true,
  where: '"requestId" IS NOT NULL',
})
@Check(
  'CHK_loan_waiver_preset_metadata',
  `(
    "requestId" IS NULL AND "penaltyPercentage" IS NULL AND "penaltyBasis" IS NULL
  ) OR (
    "requestId" IS NOT NULL AND "penaltyPercentage" IS NOT NULL
    AND "penaltyPercentage" IN (25, 50, 75, 100)
    AND "penaltyBasis" IS NOT NULL AND "penaltyBasis" > 0
    AND "penaltyWaived" > 0 AND "penaltyWaived" <= "penaltyBasis"
    AND "pastDueInterestWaived" = 0
  )`,
)
export class LoanWaiver {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  loanId: string;

  @ManyToOne(() => Loan, (loan) => loan.waivers, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'loanId' })
  loan: Loan;

  @Column('decimal', { precision: 12, scale: 2, default: 0 })
  pastDueInterestWaived: number;

  @Column('decimal', { precision: 12, scale: 2, default: 0 })
  penaltyWaived: number;

  @Column('decimal', { precision: 12, scale: 2, default: 0 })
  totalWaived: number;

  @Column({ type: 'uuid', nullable: true })
  waivedById: string | null;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column('decimal', { precision: 12, scale: 2 })
  beforeBalance: number;

  @Column('decimal', { precision: 12, scale: 2 })
  afterBalance: number;

  @Column({ type: 'uuid', nullable: true })
  requestId: string | null;

  @Column({ type: 'smallint', nullable: true })
  penaltyPercentage: number | null;

  @Column('decimal', { precision: 12, scale: 2, nullable: true })
  penaltyBasis: number | null;

  @CreateDateColumn()
  createdAt: Date;
}
