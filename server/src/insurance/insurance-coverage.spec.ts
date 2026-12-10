import { getInsuranceValidUntil } from './insurance-coverage';

describe('getInsuranceValidUntil', () => {
  it.each([
    ['2026-07-22', '2027-01-18'],
    ['2026-07-23', '2027-01-19'],
    ['2026-12-04', '2027-06-02'],
    ['2027-05-20', '2027-11-16'],
    ['2026-08-31', '2027-02-27'],
    ['2027-08-31', '2028-02-27'],
    ['9999-06-30', '9999-12-27'],
  ])('sets the inclusive coverage end for %s to %s', (start, expected) => {
    expect(getInsuranceValidUntil(start)).toBe(expected);
  });

  it.each(['2027-02-29', '2027-4-06', '0000-01-01', '9999-12-31'])(
    'rejects unsupported enrollment date %s',
    (start) => {
      expect(() => getInsuranceValidUntil(start)).toThrow(RangeError);
    },
  );
});
