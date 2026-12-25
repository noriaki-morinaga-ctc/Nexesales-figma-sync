// 年月（YYYY/MM）と、その範囲（開始月〜終了月。両端を含む）の計算。
// 商流販売店の計画期間・取引制度区分の適用期間の判定に使う（React に依存しない）。
// YYYY/MM は月を 2 桁にそろえているため、文字列の大小がそのまま年月の前後になる。

import type { MonthRange } from './distributionRetailer.types';

/** 有効なデータの終了を表す年月（終わりを決めていない期間の終了月。型1 マスタの END_OF_MONTH と同じ値） */
export const INDEFINITE_END_MONTH = '4000/12';

/** 年月に月数を足す（負の値で前へ） */
export const addMonths = (month: string, delta: number): string => {
  const [year, monthOfYear] = month.split('/').map(Number);
  const total = year * 12 + (monthOfYear - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return `${nextYear}/${String(nextMonth).padStart(2, '0')}`;
};

/** 開始月から並んだ年月を count 個返す */
export const monthsFrom = (startMonth: string, count: number): string[] =>
  Array.from({ length: count }, (_, i) => addMonths(startMonth, i));

/** 年月が範囲の中か */
export const isMonthInRange = (month: string, range: MonthRange): boolean =>
  range.startMonth <= month && month <= range.endMonth;

/** 2 つの範囲が重なるか */
export const isRangeOverlapping = (a: MonthRange, b: MonthRange): boolean =>
  !(a.endMonth < b.startMonth || b.endMonth < a.startMonth);

/** 開始月と終了月がそろった、向きの正しい範囲か */
export const isValidRange = (range: MonthRange): boolean =>
  range.startMonth !== '' &&
  range.endMonth !== '' &&
  range.startMonth <= range.endMonth;

/** 範囲の和（重なる範囲・隣り合う範囲を 1 つにまとめ、開始月の順に返す） */
export const unionRanges = (ranges: MonthRange[]): MonthRange[] => {
  const sorted = ranges
    .filter(isValidRange)
    .map((r) => ({ startMonth: r.startMonth, endMonth: r.endMonth }))
    .sort((a, b) => (a.startMonth < b.startMonth ? -1 : 1));
  const merged: MonthRange[] = [];
  sorted.forEach((range) => {
    const last = merged[merged.length - 1];
    if (last && range.startMonth <= addMonths(last.endMonth, 1)) {
      if (range.endMonth > last.endMonth) last.endMonth = range.endMonth;
    } else {
      merged.push(range);
    }
  });
  return merged;
};

/** 範囲の差（base から cuts に当たる月を除いた残り） */
export const subtractRanges = (
  base: MonthRange[],
  cuts: MonthRange[]
): MonthRange[] => {
  let rest = unionRanges(base);
  unionRanges(cuts).forEach((cut) => {
    const next: MonthRange[] = [];
    rest.forEach((range) => {
      if (!isRangeOverlapping(range, cut)) {
        next.push(range);
        return;
      }
      if (range.startMonth < cut.startMonth)
        next.push({
          startMonth: range.startMonth,
          endMonth: addMonths(cut.startMonth, -1),
        });
      if (range.endMonth > cut.endMonth)
        next.push({
          startMonth: addMonths(cut.endMonth, 1),
          endMonth: range.endMonth,
        });
    });
    rest = next;
  });
  return rest;
};

/** 範囲の切り詰め（bounds の外に出る分を落とす。外に出きった範囲は無くす。ほかの項目はそのまま残す） */
export const clipRanges = <T extends MonthRange>(
  ranges: T[],
  bounds: MonthRange
): T[] =>
  ranges
    .map((range) => ({
      ...range,
      startMonth:
        range.startMonth < bounds.startMonth
          ? bounds.startMonth
          : range.startMonth,
      endMonth:
        range.endMonth > bounds.endMonth ? bounds.endMonth : range.endMonth,
    }))
    .filter((range) => range.startMonth <= range.endMonth);

/** いちばん早い開始月〜いちばん遅い終了月（範囲が無ければ null） */
export const spanOfRanges = (ranges: MonthRange[]): MonthRange | null => {
  const valid = ranges.filter(isValidRange);
  if (valid.length === 0) return null;
  return {
    startMonth: valid.map((r) => r.startMonth).sort()[0],
    endMonth: valid.map((r) => r.endMonth).sort()[valid.length - 1],
  };
};

/** 範囲の表示（例：2026/04〜2026/12。1 か月だけのときは 2026/04） */
export const formatMonthRange = (range: MonthRange): string =>
  range.startMonth === range.endMonth
    ? range.startMonth
    : `${range.startMonth}〜${range.endMonth}`;

/** 範囲の並びの表示（「、」区切り） */
export const formatMonthRanges = (ranges: MonthRange[]): string =>
  ranges.map(formatMonthRange).join('、');

/** 年月の表示（例：2026年12月） */
export const formatMonthLong = (month: string): string => {
  const [year, monthOfYear] = month.split('/').map(Number);
  return `${year}年${monthOfYear}月`;
};
