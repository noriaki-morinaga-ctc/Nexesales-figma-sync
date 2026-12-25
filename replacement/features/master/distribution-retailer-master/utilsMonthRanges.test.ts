// 年月の範囲の計算（和・差・切り詰め）のテスト。
import { describe, expect, it } from 'vitest';
import {
  INDEFINITE_END_MONTH,
  addMonths,
  clipRanges,
  formatMonthLong,
  formatMonthRange,
  isMonthInRange,
  isRangeOverlapping,
  monthsFrom,
  spanOfRanges,
  subtractRanges,
  unionRanges,
} from './utilsMonthRanges';

const range = (startMonth: string, endMonth: string) => ({
  startMonth,
  endMonth,
});

describe('年月の計算', () => {
  it('月を足す・引く（年をまたぐ）', () => {
    expect(addMonths('2026/11', 1)).toBe('2026/12');
    expect(addMonths('2026/12', 1)).toBe('2027/01');
    expect(addMonths('2027/01', -1)).toBe('2026/12');
    expect(addMonths('2026/11', -5)).toBe('2026/06');
    expect(addMonths('2026/04', 24)).toBe('2028/04');
  });

  it('開始月から並んだ年月を返す', () => {
    expect(monthsFrom('2026/11', 3)).toEqual(['2026/11', '2026/12', '2027/01']);
  });

  it('年月が範囲の中か（両端を含む）', () => {
    const r = range('2026/04', '2026/12');
    expect(isMonthInRange('2026/04', r)).toBe(true);
    expect(isMonthInRange('2026/12', r)).toBe(true);
    expect(isMonthInRange('2027/01', r)).toBe(false);
    expect(isMonthInRange('2026/03', r)).toBe(false);
  });

  it('範囲の重なり（隣り合うだけなら重ならない）', () => {
    expect(
      isRangeOverlapping(
        range('2026/04', '2026/12'),
        range('2026/12', '2027/03')
      )
    ).toBe(true);
    expect(
      isRangeOverlapping(
        range('2026/04', '2026/12'),
        range('2027/01', '2027/03')
      )
    ).toBe(false);
  });

  it('表示', () => {
    expect(formatMonthRange(range('2026/04', INDEFINITE_END_MONTH))).toBe(
      '2026/04〜4000/12'
    );
    expect(formatMonthRange(range('2026/10', '2026/10'))).toBe('2026/10');
    expect(formatMonthLong('2026/09')).toBe('2026年9月');
  });
});

describe('範囲の和', () => {
  it('重なる範囲・隣り合う範囲を 1 つにまとめる', () => {
    expect(
      unionRanges([
        range('2026/07', '2026/12'),
        range('2026/04', '2026/08'),
        range('2027/01', '2027/03'),
      ])
    ).toEqual([range('2026/04', '2027/03')]);
  });

  it('離れた範囲は分けたまま、開始月の順に返す', () => {
    expect(
      unionRanges([range('2027/04', '4000/12'), range('2026/04', '2026/09')])
    ).toEqual([range('2026/04', '2026/09'), range('2027/04', '4000/12')]);
  });

  it('開始・終了が空の範囲や、向きが逆の範囲は除く', () => {
    expect(
      unionRanges([
        range('', '2026/09'),
        range('2026/09', '2026/04'),
        range('2026/04', '2026/04'),
      ])
    ).toEqual([range('2026/04', '2026/04')]);
  });
});

describe('範囲の差', () => {
  it('途中を除くと前後に分かれる', () => {
    expect(
      subtractRanges(
        [range('2026/04', '4000/12')],
        [range('2026/10', '2027/03')]
      )
    ).toEqual([range('2026/04', '2026/09'), range('2027/04', '4000/12')]);
  });

  it('全部が除かれると空になる', () => {
    expect(
      subtractRanges(
        [range('2026/04', '2026/12')],
        [range('2026/01', '2027/03')]
      )
    ).toEqual([]);
  });

  it('未設定の期間（計画期間から、設定済みの期間を除く）', () => {
    expect(
      subtractRanges(
        [range('2026/04', '4000/12')],
        [range('2026/04', '2026/09'), range('2027/04', '4000/12')]
      )
    ).toEqual([range('2026/10', '2027/03')]);
  });
});

describe('範囲の切り詰め', () => {
  it('外に出る分を落とし、外に出きった範囲は無くす', () => {
    const periods = [
      { ...range('2026/04', '2026/12'), tradeSystem: 'marginRateFixed' },
      { ...range('2027/01', '4000/12'), tradeSystem: 'netInput' },
    ];
    expect(clipRanges(periods, range('2026/04', '2026/11'))).toEqual([
      { ...range('2026/04', '2026/11'), tradeSystem: 'marginRateFixed' },
    ]);
    expect(clipRanges(periods, range('2026/04', '2027/03'))).toEqual([
      { ...range('2026/04', '2026/12'), tradeSystem: 'marginRateFixed' },
      { ...range('2027/01', '2027/03'), tradeSystem: 'netInput' },
    ]);
  });
});

describe('範囲の全体', () => {
  it('いちばん早い開始月〜いちばん遅い終了月', () => {
    expect(
      spanOfRanges([range('2026/07', '2026/09'), range('2026/04', '4000/12')])
    ).toEqual(range('2026/04', '4000/12'));
  });

  it('範囲が無ければ null', () => {
    expect(spanOfRanges([])).toBeNull();
  });
});
