// 月別バーの帯のまとめ方（修正仕様 A §4.3 の例）
import { describe, expect, it } from 'vitest';
import type { TradeSystemPeriod } from './distributionRetailer.types';
import { buildMonthBarCells } from './utils';
import { buildMonthBarSegments } from './utilsMonthBar';

// 計画期間（構成する商流販売店 1 件）と取引制度区分の期間から、表示 2026/06〜2028/05 の帯を作る
const segmentsOf = (
  unit: { startMonth: string; endMonth: string },
  periods: TradeSystemPeriod[]
) =>
  buildMonthBarSegments(
    buildMonthBarCells(
      '2026/06',
      unit,
      periods,
      [
        {
          planStartMonth: unit.startMonth,
          planEndMonth: unit.endMonth,
        } as never,
      ],
      '2026/11'
    )
  ).map(({ label, startIndex, length }) => ({ label, startIndex, length }));

const period = (
  startMonth: string,
  endMonth: string,
  tradeSystem: TradeSystemPeriod['tradeSystem'],
  threshold = ''
): TradeSystemPeriod => ({ startMonth, endMonth, tradeSystem, threshold });

describe('buildMonthBarSegments', () => {
  it('区分が途中で変わると、区分ごとに 1 つの帯になる', () => {
    expect(
      segmentsOf({ startMonth: '2026/04', endMonth: '4000/12' }, [
        period('2026/04', '2027/03', 'marginRateFixed'),
        period('2027/04', '4000/12', 'netInput'),
      ])
    ).toEqual([
      { label: 'マージン率固定', startIndex: 0, length: 10 },
      { label: 'NET入力', startIndex: 10, length: 14 },
    ]);
  });

  it('計画期間の外・未設定の月も帯にする', () => {
    expect(
      segmentsOf({ startMonth: '2026/10', endMonth: '2027/09' }, [
        period('2026/10', '2027/03', 'netFixed'),
      ])
    ).toEqual([
      { label: '計画期間の外', startIndex: 0, length: 4 },
      { label: 'NET固定', startIndex: 4, length: 6 },
      { label: '未設定', startIndex: 10, length: 6 },
      { label: '計画期間の外', startIndex: 16, length: 8 },
    ]);
  });

  it('1 か月だけの期間は 1 か月の帯になる', () => {
    expect(
      segmentsOf({ startMonth: '2026/04', endMonth: '4000/12' }, [
        period('2026/04', '2026/12', 'netInput'),
        period('2027/01', '2027/01', 'marginRateFixed'),
        period('2027/02', '4000/12', 'netInput'),
      ])
    ).toEqual([
      { label: 'NET入力', startIndex: 0, length: 7 },
      { label: 'マージン率固定', startIndex: 7, length: 1 },
      { label: 'NET入力', startIndex: 8, length: 16 },
    ]);
  });

  it('閾値だけ違う同じ区分の期間が続くときは 1 つの帯', () => {
    expect(
      segmentsOf({ startMonth: '2026/04', endMonth: '4000/12' }, [
        period('2026/04', '2027/03', 'marginRateFixed', '0.50'),
        period('2027/04', '4000/12', 'marginRateFixed', '1.00'),
      ])
    ).toEqual([{ label: 'マージン率固定', startIndex: 0, length: 24 }]);
  });

  it('月が無ければ帯も無い', () => {
    expect(buildMonthBarSegments([])).toEqual([]);
  });
});
