import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
} from 'typeorm';
import { Member } from '../../members/entities/member.entity';

@Entity('insurance_membership')
@Index('IDX_insurance_membership_number', ['membershipNumber'])
@Index('UQ_insurance_rise_membership_number', ['membershipNumber'], {
  unique: true,
  where: `"membershipNumber" ~ '^(RISE-M-2026-[0-9]{6}|[0-9]{4}-[0-9]{2}-[0-9]{2}-[1-9][0-9]*)$'`,
})
@Check('CHK_insurance_membership_number', `btrim("membershipNumber") <> ''`)
export class InsuranceMembership {
  @PrimaryColumn('uuid', {
    primaryKeyConstraintName: 'PK_insurance_membership_member',
  })
  memberId: string;

  @OneToOne(() => Member, { nullable: false, onDelete: 'RESTRICT' })
  @JoinColumn({
    name: 'memberId',
    foreignKeyConstraintName: 'FK_insurance_membership_member',
  })
  member: Member;

  @Column('text')
  membershipNumber: string;
}
