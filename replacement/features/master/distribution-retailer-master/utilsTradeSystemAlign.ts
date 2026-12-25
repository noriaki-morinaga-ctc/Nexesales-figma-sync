// 計画単位の計画期間が変わったときに、取引制度区分の期間を合わせる計算（React に依存しない）。
// 計画単位の計画期間＝構成する商流販売店のいちばん早い計画開始月〜いちばん遅い計画終了月。保存の前を「前」、後を「後」とする。
// ・終わりが延びた：最後の期間（適用開始月がいちばん遅い行）が前の終了月まで続いていれば、その行を後の終了月まで延ばす。
//   最後の期間がそれより前に終わっているときは、延びた月（前の終了月の翌月〜後の終了月）だけに、最後の期間と同じ
//   取引制度区分・実販EDI実績・納価閾値の行を足す（利用者が空けた未設定の月は埋めない）
// ・終わりが縮んだ：後の終了月より後に出る分を短くし、全体が後ろに出る期間は無くす（始まっている期間も同じ）
// ・始まりが早くなった：延びた月（後の開始月と操作時点の年月の遅い方〜前の開始月の前月）のうち、どの期間にも入っていない月を埋める。
//   すぐ後ろから始まる期間があればその適用開始月を前へ延ばし、無ければ後ろで最初の期間と同じ内容の行を足す。
//   操作時点の年月より前の月には設定を作らない
// ・始まりが遅くなった：まだ始まっていない期間（適用開始月が操作時点の年月より後）だけを縮める。
//   始まっている期間（適用開始月が操作時点の年月以前。当月に始まる期間を含む）は変えない（当月の計画がすでに使っているため。
//   修正仕様の調整メモ §6）
// ・開始側と終了側が両方変わったときは、先に終了側、次に開始側を当てる。実販EDI実績・納価閾値は行に持つので、延ばした行・足した行も同じ値

import type {
  MonthRange,
  TradeSystemAlignmentChange,
  TradeSystemPeriod,
} from './distributionRetailer.types';
import { addMonths, clipRanges, subtractRanges } from './utilsMonthRanges';

/** 期間を合わせた結果 */
export interface PeriodAlignmentResult {
  periods: TradeSystemPeriod[];
  changes: TradeSystemAlignmentChange[];
  /** 延ばした・足した期間の実販EDI実績・納価閾値（空は入れない。重ねない） */
  extendedThresholds: string[];
}

// 適用開始月の順に並べる（utilsPlanUnit の sortPeriods と同じ。utilsPlanUnit から読まれるため、ここでは読まない）
const byStartMonth = (a: TradeSystemPeriod, b: TradeSystemPeriod): number =>
  a.startMonth < b.startMonth ? -1 : 1;

// 期間の並びが同じか（開始・終了・区分・閾値）
const isSamePeriods = (
  a: TradeSystemPeriod[],
  b: TradeSystemPeriod[]
): boolean =>
  a.length === b.length &&
  a.every(
    (period, i) =>
      period.startMonth === b[i].startMonth &&
      period.endMonth === b[i].endMonth &&
      period.tradeSystem === b[i].tradeSystem &&
      period.threshold === b[i].threshold
  );

// 終わりが延びたとき：最後の期間を延ばす（最後の期間が途中で終わっていれば、延びた月だけに同じ内容の行を足す）
const extendEnd = (
  rows: TradeSystemPeriod[],
  before: MonthRange,
  after: MonthRange,
  extended: Set<string>
): TradeSystemPeriod[] => {
  const last = rows[rows.length - 1];
  if (!last) return rows;
  if (last.endMonth >= before.endMonth) {
    if (last.endMonth >= after.endMonth) return rows;
    extended.add(last.threshold);
    return [...rows.slice(0, -1), { ...last, endMonth: after.endMonth }];
  }
  extended.add(last.threshold);
  return [
    ...rows,
    {
      ...last,
      startMonth: addMonths(before.endMonth, 1),
      endMonth: after.endMonth,
    },
  ];
};

// 始まりが早くなったとき：延びた月のうち、どの期間にも入っていない月を、後ろの期間で埋める
const extendStart = (
  rows: TradeSystemPeriod[],
  before: MonthRange,
  after: MonthRange,
  operationMonth: string,
  extended: Set<string>
): TradeSystemPeriod[] => {
  const fill: MonthRange = {
    startMonth:
      after.startMonth > operationMonth ? after.startMonth : operationMonth,
    endMonth: addMonths(before.startMonth, -1),
  };
  if (fill.startMonth > fill.endMonth) return rows;
  const next = rows.map((row) => ({ ...row }));
  // 後ろの隙間から順に埋める（すぐ後ろから始まる期間があれば、その適用開始月を前へ延ばす）
  [...subtractRanges([fill], next)].reverse().forEach((gap) => {
    const following = next.find(
      (row) => row.startMonth === addMonths(gap.endMonth, 1)
    );
    if (following) {
      following.startMonth = gap.startMonth;
      extended.add(following.threshold);
      return;
    }
    const firstAfter = [...next]
      .sort(byStartMonth)
      .find((row) => row.startMonth > gap.endMonth);
    if (!firstAfter) return;
    extended.add(firstAfter.threshold);
    next.push({ ...firstAfter, ...gap });
  });
  return next.sort(byStartMonth);
};

// 始まりが遅くなったとき：まだ始まっていない期間（適用開始月が操作時点の年月より後）だけを、後の開始月から始まるように縮める
const shrinkStart = (
  rows: TradeSystemPeriod[],
  after: MonthRange,
  operationMonth: string
): TradeSystemPeriod[] =>
  rows.flatMap((row) => {
    if (row.startMonth <= operationMonth) return [row];
    if (row.endMonth < after.startMonth) return [];
    return [
      row.startMonth < after.startMonth
        ? { ...row, startMonth: after.startMonth }
        : row,
    ];
  });

/**
 * 計画単位の計画期間が「前」から「後」に変わったときの、取引制度区分の期間（適用開始月の順に返す）。
 * 期間が 1 行も無いときは変えない（未設定の期間として知らせる）。変わらなかった変わり方は changes に入れない
 */
export const alignPeriodsToRange = (
  periods: TradeSystemPeriod[],
  before: MonthRange,
  after: MonthRange,
  operationMonth: string
): PeriodAlignmentResult => {
  let rows = [...periods].sort(byStartMonth);
  const changes: TradeSystemAlignmentChange[] = [];
  const extended = new Set<string>();
  const apply = (
    change: TradeSystemAlignmentChange,
    next: TradeSystemPeriod[]
  ) => {
    if (isSamePeriods(rows, next)) return;
    rows = next;
    changes.push(change);
  };
  if (rows.length === 0)
    return { periods: rows, changes, extendedThresholds: [] };

  // 終了側
  if (after.endMonth > before.endMonth)
    apply('extendEnd', extendEnd(rows, before, after, extended));
  if (rows.some((row) => row.endMonth > after.endMonth))
    apply(
      'shortenEnd',
      clipRanges(rows, {
        startMonth: rows[0].startMonth,
        endMonth: after.endMonth,
      })
    );
  // 開始側
  if (after.startMonth < before.startMonth)
    apply(
      'extendStart',
      extendStart(rows, before, after, operationMonth, extended)
    );
  if (after.startMonth > before.startMonth)
    apply('shrinkStart', shrinkStart(rows, after, operationMonth));

  return {
    periods: rows,
    changes,
    extendedThresholds: [...extended].filter((value) => value !== ''),
  };
};

/** 延ばした（前へ延ばした）変わり方を含むか（実販EDI実績・納価閾値が同じ値で続くことを知らせる） */
export const isExtendingChange = (
  changes: TradeSystemAlignmentChange[]
): boolean => changes.includes('extendEnd') || changes.includes('extendStart');

/** 短くした・縮めた変わり方を含むか（保存の確認に出す） */
export const isShorteningChange = (
  changes: TradeSystemAlignmentChange[]
): boolean => changes.includes('shortenEnd') || changes.includes('shrinkStart');
