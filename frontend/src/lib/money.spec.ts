import { describe, expect, it } from 'vitest';
import { rupees, shortRupees } from './money';

describe('money', () => {
  it('uses Indian grouping and shows paise only when there are some', () => {
    expect(rupees(829700)).toBe('₹8,29,700');
    expect(rupees(10.5)).toBe('₹10.50');
  });
  it('shortens large amounts', () => {
    expect([shortRupees(83000), shortRupees(829700), shortRupees(25_000_000)]).toEqual(['₹83,000', '₹8.3 lakh', '₹2.5 crore']);
  });
});
