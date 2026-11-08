import { Injectable } from '@nestjs/common';

const MAX_SMS_LENGTH = 160;
const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MONEY_FORMATTER = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const MANILA_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;
const GSM_7_BASIC = new Set(
  Array.from(
    '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà',
  ),
);
const GSM_7_EXTENSION = new Set(Array.from('^{}\\[~]|€\f'));

export function gsm7Length(message: string): number {
  let length = 0;
  for (const character of Array.from(message)) {
    if (GSM_7_BASIC.has(character)) {
      length += 1;
    } else if (GSM_7_EXTENSION.has(character)) {
      length += 2;
    } else {
      return Number.POSITIVE_INFINITY;
    }
  }
  return length;
}

@Injectable()
export class SmsTemplateService {
  buildLoanCreatedSms(input: {
    clientName: string;
    principalAmount: number;
  }): string {
    const message = `Dear ${this.name(input.clientName)},\n\nYour DCLA loan of PHP ${this.money(input.principalAmount)} is approved. Please contact our office for release details.\n\n- DCLA`;
    return this.requireValidLength(message);
  }

  buildRepaymentPostedSms(input: {
    clientName: string;
    cashReceived: number;
    savingsUsed: number;
    savingsDeposited: number;
    paymentDate: Date | string | null;
  }): string {
    const values = {
      cash: this.money(input.cashReceived),
      debit: this.money(input.savingsUsed),
      deposit: this.money(input.savingsDeposited),
      date: this.date(input.paymentDate),
    };
    const names = this.nameCandidates(input.clientName);
    const layouts = [
      (name: string) =>
        `DCLA PAYMENT POSTED\n\n${name}\n\nCash Received: PHP${values.cash}\nDebit Savings: PHP${values.debit}\nDeposit Savings: PHP${values.deposit}\n\nDate: ${values.date}`,
      (name: string) =>
        `DCLA PAYMENT POSTED\n\n${name}\n\nCash: PHP${values.cash}\nDebit Sav: PHP${values.debit}\nDeposit Sav: PHP${values.deposit}\n\nDate: ${values.date}`,
    ];

    for (const layout of layouts) {
      for (const name of names) {
        const message = layout(name);
        if (gsm7Length(message) <= MAX_SMS_LENGTH) return message;
      }
    }

    throw new Error(
      `SMS template exceeds ${MAX_SMS_LENGTH} GSM-7 characters without truncating financial values`,
    );
  }

  private name(value: string): string {
    return (value || 'Member').trim() || 'Member';
  }

  private nameCandidates(value: string): string[] {
    const sanitized = this.gsmName(value);
    const parts = sanitized.split(/\s+/).filter(Boolean);
    const first = parts[0] || 'Member';
    const last = parts.at(-1) || first;
    const candidates = [
      sanitized,
      parts.length > 1 ? `${first} ${last}` : first,
      parts.length > 1 ? `${first} ${last.charAt(0)}.` : first,
      first,
      `${sanitized.slice(0, 24).trim()}...`,
      `${sanitized.slice(0, 16).trim()}...`,
    ];
    return [...new Set(candidates.filter(Boolean))];
  }

  private gsmName(value: string): string {
    const mapped = this.name(value)
      .replace(/Æ/g, 'AE')
      .replace(/æ/g, 'ae')
      .replace(/Œ/g, 'OE')
      .replace(/œ/g, 'oe')
      .replace(
        /[ØŁÐ]/g,
        (character) => ({ Ø: 'O', Ł: 'L', Ð: 'D' })[character] ?? '',
      )
      .replace(
        /[øłð]/g,
        (character) => ({ ø: 'o', ł: 'l', ð: 'd' })[character] ?? '',
      )
      .replace(/Þ/g, 'Th')
      .replace(/þ/g, 'th')
      .replace(/ß/g, 'ss')
      .replace(/[‘’]/g, "'")
      .replace(/[‐‑‒–—]/g, '-')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '');
    const gsmOnly = Array.from(mapped)
      .map((character) =>
        GSM_7_BASIC.has(character) || GSM_7_EXTENSION.has(character)
          ? character
          : ' ',
      )
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    return gsmOnly || 'Member';
  }

  private money(value: number): string {
    return MONEY_FORMATTER.format(Number(value || 0));
  }

  private date(value: Date | string | null): string {
    let year: string | undefined;
    let month: string | undefined;
    let day: string | undefined;
    if (typeof value === 'string' && DATE_ONLY_PATTERN.test(value)) {
      [year, month, day] = value.split('-');
    } else {
      const parsed =
        value instanceof Date ? value : value ? new Date(value) : new Date();
      if (Number.isNaN(parsed.getTime())) {
        throw new Error('Payment date is invalid');
      }
      const parts = MANILA_DATE_FORMATTER.formatToParts(parsed);
      year = parts.find((part) => part.type === 'year')?.value;
      month = parts.find((part) => part.type === 'month')?.value;
      day = parts.find((part) => part.type === 'day')?.value;
    }
    const monthName = MONTHS[Number(month) - 1];
    if (!year || !day || !monthName) throw new Error('Payment date is invalid');
    return `${day} ${monthName} ${year}`;
  }

  private requireValidLength(message: string): string {
    if (message.length > MAX_SMS_LENGTH) {
      throw new Error(`SMS template exceeds ${MAX_SMS_LENGTH} characters`);
    }
    return message;
  }
}
