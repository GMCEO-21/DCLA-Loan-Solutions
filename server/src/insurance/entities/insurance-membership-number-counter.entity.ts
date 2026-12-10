import { Check, Column, Entity, PrimaryColumn } from 'typeorm';

export type InsuranceMembershipNumberSeries = '2026' | 'dated';

@Entity('insurance_membership_number_counter')
@Check(
  'CHK_insurance_membership_number_counter_bounds',
  `("series" = '2026' AND "lastIssued" BETWEEN 228 AND 250)
  OR ("series" = 'dated' AND "lastIssued" >= 250)`,
)
export class InsuranceMembershipNumberCounter {
  @PrimaryColumn('text', {
    primaryKeyConstraintName: 'PK_insurance_membership_number_counter_series',
  })
  series: InsuranceMembershipNumberSeries;

  @Column('integer')
  lastIssued: number;
}
