import { describe, it, expect } from 'vitest';
import type { ExpenseRow } from '@/types/paymentDetail';
import { isExpenseOnlyRound } from './expenseOnlyRound';

const GROUP = { isGroup: true } as ExpenseRow;
const DETAIL = {} as ExpenseRow;

describe('isExpenseOnlyRound', () => {
  it('追加口の明細が無く拡売費の明細がある回だけ true', () => {
    expect(isExpenseOnlyRound([], [GROUP, DETAIL])).toBe(true);
  });
  it('追加口の明細がある回は false', () => {
    expect(isExpenseOnlyRound([{}], [GROUP, DETAIL])).toBe(false);
  });
  it('どちらの明細も無い回（グループ合計行だけ）は false', () => {
    expect(isExpenseOnlyRound([], [GROUP])).toBe(false);
    expect(isExpenseOnlyRound()).toBe(false);
  });
});
