import { describe, expect, it } from 'vitest';

import {
  formatSignedNumber,
  isNegativeDisplay,
  toNegativeMark,
} from './numberFormat';

describe('formatSignedNumber', () => {
  it('マイナスは ▲＋絶対値、プラス・0 は桁区切りだけ', () => {
    expect(formatSignedNumber(-1234)).toBe('▲1,234');
    expect(formatSignedNumber(1234)).toBe('1,234');
    expect(formatSignedNumber(0)).toBe('0');
  });
  it('桁数の指定は toLocaleString と同じ', () => {
    expect(
      formatSignedNumber(-12.345, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })
    ).toBe('▲12.3');
  });
  it('四捨五入で 0 になる小さいマイナスには ▲ を付けない', () => {
    expect(formatSignedNumber(-0.4, { maximumFractionDigits: 0 })).toBe('0');
  });
});

describe('toNegativeMark', () => {
  it('先頭の - を ▲ に替える', () => {
    expect(toNegativeMark('-1,234')).toBe('▲1,234');
    expect(toNegativeMark('-12.5%')).toBe('▲12.5%');
    expect(toNegativeMark('¥-100')).toBe('¥▲100');
    expect(toNegativeMark('−3')).toBe('▲3');
  });
  it('値が無い印の - や数字以外は替えない', () => {
    expect(toNegativeMark('-')).toBe('-');
    expect(toNegativeMark('1-2')).toBe('1-2');
    expect(toNegativeMark('-abc')).toBe('-abc');
    expect(toNegativeMark('-0')).toBe('0');
    expect(toNegativeMark('-0.00%')).toBe('0.00%');
  });
});

describe('isNegativeDisplay', () => {
  it('マイナスの数値を見分ける', () => {
    expect(isNegativeDisplay(-1)).toBe(true);
    expect(isNegativeDisplay('▲1,234')).toBe(true);
    expect(isNegativeDisplay('△5')).toBe(true);
    expect(isNegativeDisplay('-0.5%')).toBe(true);
    expect(isNegativeDisplay('¥▲100')).toBe(true);
  });
  it('0・プラス・値が無い印はマイナスにしない', () => {
    expect(isNegativeDisplay(0)).toBe(false);
    expect(isNegativeDisplay('-')).toBe(false);
    expect(isNegativeDisplay('▲0')).toBe(false);
    expect(isNegativeDisplay('1,234')).toBe(false);
    expect(isNegativeDisplay('')).toBe(false);
  });
});
