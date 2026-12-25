import { describe, expect, it } from 'vitest';

import { planStatusAfterAction } from './planStatusAfterAction';

describe('planStatusAfterAction', () => {
  it.each([
    ['save', '差戻し', '差戻し'],
    ['save', '', '未申請'],
    ['apply', '未申請', '承認待ち'],
    ['withdraw', '承認待ち', '未申請'],
    ['approve', '承認待ち', '承認済み'],
    ['reject', '承認待ち', '差戻し'],
  ] as const)('%s（%s）→ %s', (action, status, expected) => {
    expect(planStatusAfterAction(action, status)).toBe(expected);
  });
});
