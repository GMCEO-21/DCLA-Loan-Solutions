import { gsm7Length, SmsTemplateService } from './sms-template.service';

describe('SmsTemplateService', () => {
  const service = new SmsTemplateService();

  it('builds the loan-created message within one GSM-7 segment', () => {
    const message = service.buildLoanCreatedSms({
      clientName: 'Juan Dela Cruz',
      principalAmount: 10_000,
    });

    expect(message).toContain('Dear Juan Dela Cruz,');
    expect(gsm7Length(message)).toBeLessThanOrEqual(160);
  });

  it('builds the repayment receipt with exact spacing and zero savings values', () => {
    const message = service.buildRepaymentPostedSms({
      clientName: 'Juan Dela Cruz',
      cashReceived: 1_000,
      savingsUsed: 0,
      savingsDeposited: 0,
      paymentDate: '2026-08-27',
    });

    expect(message).toBe(
      'DCLA PAYMENT POSTED\n\nJuan Dela Cruz\n\nCash Received: PHP1,000.00\nDebit Savings: PHP0.00\nDeposit Savings: PHP0.00\n\nDate: 27 Aug 2026',
    );
    expect(gsm7Length(message)).toBeLessThanOrEqual(160);
  });

  it('shows both repayment-linked savings debit and deposit amounts', () => {
    const message = service.buildRepaymentPostedSms({
      clientName: 'Maria Santos',
      cashReceived: 1_250,
      savingsUsed: 500,
      savingsDeposited: 250,
      paymentDate: '2026-09-03',
    });

    expect(message).toContain('Cash Received: PHP1,250.00');
    expect(message).toContain('Debit Savings: PHP500.00');
    expect(message).toContain('Deposit Savings: PHP250.00');
  });

  it('formats a timestamp using the Asia/Manila calendar date', () => {
    const message = service.buildRepaymentPostedSms({
      clientName: 'Juan Dela Cruz',
      cashReceived: 1_000,
      savingsUsed: 0,
      savingsDeposited: 0,
      paymentDate: new Date('2026-08-26T16:30:00.000Z'),
    });

    expect(message).toContain('Date: 27 Aug 2026');
  });

  it('uses deterministic compact labels for long names and large amounts', () => {
    const message = service.buildRepaymentPostedSms({
      clientName:
        'Mariah Cristina Esperanza De Los Santos Villanueva-Reyes Garcia',
      cashReceived: 9_999_999_999.99,
      savingsUsed: 9_999_999_999.99,
      savingsDeposited: 9_999_999_999.99,
      paymentDate: '2026-08-27',
    });

    expect(message).toContain('Mariah');
    expect(message).toContain('PHP9,999,999,999.99');
    expect(gsm7Length(message)).toBeLessThanOrEqual(160);
  });

  it('normalizes Unicode names to a readable GSM-7 representation', () => {
    const message = service.buildRepaymentPostedSms({
      clientName: 'José Niño Dela Cruz',
      cashReceived: 1_000,
      savingsUsed: 0,
      savingsDeposited: 0,
      paymentDate: '2026-08-27',
    });

    expect(message).toContain('Jose Nino Dela Cruz');
    expect(gsm7Length(message)).toBeLessThanOrEqual(160);
  });

  it('counts GSM-7 extension characters as two septets', () => {
    expect(gsm7Length('A'.repeat(160))).toBe(160);
    expect(gsm7Length('A'.repeat(158) + '^')).toBe(160);
    expect(gsm7Length('A'.repeat(159) + '^')).toBe(161);
  });

  it('accepts a final repayment message exactly at the 160-septet boundary', () => {
    const messages = Array.from({ length: 90 }, (_, index) =>
      service.buildRepaymentPostedSms({
        clientName: 'A'.repeat(index + 1),
        cashReceived: 9_999_999.99,
        savingsUsed: 9_999_999.99,
        savingsDeposited: 9_999_999.99,
        paymentDate: '2026-08-27',
      }),
    );
    const boundaryMessage = messages.find(
      (message) => gsm7Length(message) === 160,
    );

    expect(boundaryMessage).toBeDefined();
    expect(boundaryMessage).toContain('\n\nDate: 27 Aug 2026');
  });
});
