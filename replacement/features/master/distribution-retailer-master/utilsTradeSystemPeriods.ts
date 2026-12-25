// 取引制度区分の設定ペインの期間の計算（React に依存しない）。
// ・「期間を追加」した行の適用開始月が、ほかの行の期間の途中に入るとき（ほかの行の適用開始月が前で、期間が重なるとき）は、
//   エラーにせず、ほかの行の適用終了月を「足した行の適用開始月の前月」に自動で直す
//   （型1 の「新しい世代を登録したら前の世代の終了を自動で前月にする」と同じ考え方）
// ・それ以外の重なりはエラー。期間は計画単位の計画期間の中で指定する
// ・適用開始月が操作時点の年月より前の行は、適用終了月だけ（前月以降の範囲で）変えられる。削除はできない
// ・新しく足す行・これから始まる行の適用開始月は、操作時点の年月以降
// ・「期間を追加」は、操作時点の年月以降に未設定の期間があればその期間、無ければ適用開始月・適用終了月とも空にする。
//   空で足した行の適用開始月を入れたとき、適用終了月が空なら、その月を含む行の適用終了月（無ければ計画期間の終了月）を入れる
// ・追加した行が、適用開始月の順で 1 つ前の行と期間が続いていて、取引制度区分・実販EDI実績・納価閾値が同じならエラー（Q-28）
// ・実販EDI実績・納価閾値は、納価の差を許す片側の幅（円）。整数 5 桁・小数 2 桁まで（0〜99999.99。上限のチェックは設けない）。
//   空＝閾値を設定しない（納価が同額の明細にだけ反映する。0 も同じ扱い）。表示・保存は小数 2 桁の形（0.50）。
//   入力できるのは、取引制度区分がマージン率固定で、適用開始月が操作時点の年月より後（翌月以降）の行だけ（決定事項 No.323）。
//   マージン率固定以外の行の閾値は空で保存する

import { masterMessage } from '@/utils/common/masterMessages';
import {
  THRESHOLD_FIELD_LABEL,
  THRESHOLD_FRACTION_DIGITS,
  THRESHOLD_INTEGER_DIGITS,
  tradeSystemName,
} from './constants';
import type {
  MonthRange,
  PeriodAdjustment,
  TradeSystemPeriod,
  TradeSystemPeriodDraft,
} from './distributionRetailer.types';
import {
  INDEFINITE_END_MONTH,
  addMonths,
  clipRanges,
  formatMonthRange,
  isMonthInRange,
  isRangeOverlapping,
  isValidRange,
  subtractRanges,
} from './utilsMonthRanges';
import { sortPeriods } from './utilsPlanUnit';

// 実販EDI実績・納価閾値：入力の途中（小数点まで打った状態を含む）と、保存できる値
const THRESHOLD_TYPING_PATTERN = new RegExp(
  `^(\\d{1,${THRESHOLD_INTEGER_DIGITS}}(\\.\\d{0,${THRESHOLD_FRACTION_DIGITS}})?)?$`
);
const THRESHOLD_VALUE_PATTERN = new RegExp(
  `^\\d{1,${THRESHOLD_INTEGER_DIGITS}}(\\.\\d{1,${THRESHOLD_FRACTION_DIGITS}})?$`
);

/**
 * 実販EDI実績・納価閾値の入力欄に入れてよい値か（空・入力の途中を含む）。
 * 負の数・桁の超過（100000 以上・小数 3 桁）・指数の表記は入れさせない
 */
export const isThresholdTypingAllowed = (value: string): boolean =>
  THRESHOLD_TYPING_PATTERN.test(value);

/** 実販EDI実績・納価閾値を保存できる値か（空＝設定なしは可。0〜99999.99、小数 2 桁まで） */
export const isThresholdValid = (value: string): boolean =>
  value === '' || THRESHOLD_VALUE_PATTERN.test(value);

/**
 * 実販EDI実績・納価閾値の表示の形（小数 2 桁。例：0.5 → 0.50。画面表示形式「0.00」）。
 * 空は空のまま。数値でない値はそのまま返す（保存のチェックでエラーにする）
 */
export const formatThreshold = (value: string): string => {
  if (value === '') return '';
  const n = Number(value);
  return Number.isFinite(n) ? n.toFixed(THRESHOLD_FRACTION_DIGITS) : value;
};

/** 保存済みの期間を、ペインの入力行にする（適用開始月の順） */
export const toPeriodDrafts = (
  periods: TradeSystemPeriod[]
): TradeSystemPeriodDraft[] =>
  sortPeriods(periods).map((period, i) => ({
    id: `saved-${i}`,
    startMonth: period.startMonth,
    endMonth: period.endMonth,
    tradeSystem: period.tradeSystem,
    // ペインを開いたときも、欄から出たときと同じ小数 2 桁で表示する
    threshold: formatThreshold(period.threshold),
    isNew: false,
    savedStartMonth: period.startMonth,
    savedEndMonth: period.endMonth,
    savedThreshold: formatThreshold(period.threshold),
  }));

/** 過去の期間か（保存済みの適用開始月が操作時点の年月より前。適用終了月だけ変えられる） */
export const isPastPeriod = (
  row: TradeSystemPeriodDraft,
  operationMonth: string
): boolean =>
  row.savedStartMonth !== '' && row.savedStartMonth < operationMonth;

/**
 * 実販EDI実績・納価閾値を入力できる行か（取引制度区分がマージン率固定で、適用開始月が操作時点の年月より後）。
 * 適用開始月は入力中の値で判定する（追加した行で適用開始月を翌月以降にすれば入力できる）
 */
export const isThresholdEditable = (
  row: Pick<TradeSystemPeriodDraft, 'tradeSystem' | 'startMonth'>,
  operationMonth: string
): boolean =>
  row.tradeSystem === 'marginRateFixed' &&
  row.startMonth !== '' &&
  row.startMonth > operationMonth;

// 保存済みで始まっている（当月を含む）マージン率固定の行か（閾値は入力できないが、保存済みの値を表示したまま残す）
const keepsSavedThreshold = (
  row: TradeSystemPeriodDraft,
  operationMonth: string
): boolean =>
  row.tradeSystem === 'marginRateFixed' &&
  row.savedStartMonth !== '' &&
  row.startMonth === row.savedStartMonth &&
  row.startMonth <= operationMonth;

/**
 * 行の入力を変えた後の値。
 * ・閾値が入力できなくなった行（マージン率固定以外にした・適用開始月を操作時点の年月以前にした）は、閾値を空にする
 *   （保存済みで始まっているマージン率固定の行は、保存済みの値を表示したまま。当月に始まる行の取引制度区分を
 *   マージン率固定以外にしてから戻したときも、保存済みの値に戻す。当月以前の行の閾値は変えられないため。調整メモ 7-3）
 * ・「期間を追加」で空で足した行の適用開始月を入れたとき、適用終了月が空なら、その月を含むほかの行の適用終了月
 *   （含む行が無ければ計画期間の終了月）を入れる
 */
export const patchPeriodDraft = (
  rows: TradeSystemPeriodDraft[],
  id: string,
  patch: Partial<TradeSystemPeriodDraft>,
  unitRange: MonthRange | null,
  operationMonth: string
): TradeSystemPeriodDraft[] =>
  rows.map((row) => {
    if (row.id !== id) return row;
    const next = { ...row, ...patch };
    if (patch.startMonth && row.isNew && next.endMonth === '') {
      const containing = rows.find(
        (other) =>
          other.id !== id &&
          isValidRange(other) &&
          isMonthInRange(next.startMonth, other)
      );
      next.endMonth = containing?.endMonth ?? unitRange?.endMonth ?? '';
    }
    if (keepsSavedThreshold(next, operationMonth)) {
      if (row.savedThreshold !== undefined) next.threshold = row.savedThreshold;
    } else if (!isThresholdEditable(next, operationMonth)) next.threshold = '';
    return next;
  });

/**
 * 足した行に合わせて、ほかの行の適用終了月を自動で直す。
 * 足した行（isNew）の適用開始月が、ほかの行の期間の途中に入るとき
 * （ほかの行の適用開始月が前で、足した行の適用開始月がその行の適用終了月以前）だけ直す。
 * 入力した値（rows）は変えず、直した後の行と、直した内容を返す
 */
export const resolvePeriodDrafts = (
  rows: TradeSystemPeriodDraft[]
): { rows: TradeSystemPeriodDraft[]; adjustments: PeriodAdjustment[] } => {
  const resolved = rows.map((row) => ({ ...row }));
  const adjusted = new Map<string, PeriodAdjustment>();
  const addedRows = resolved
    .filter((row) => row.isNew && row.startMonth !== '')
    .sort((a, b) => (a.startMonth < b.startMonth ? -1 : 1));
  addedRows.forEach((added) => {
    resolved.forEach((other) => {
      if (other.id === added.id || !isValidRange(other)) return;
      if (
        other.startMonth < added.startMonth &&
        added.startMonth <= other.endMonth
      ) {
        other.endMonth = addMonths(added.startMonth, -1);
        adjusted.set(other.id, {
          rowId: other.id,
          startMonth: other.startMonth,
          endMonth: other.endMonth,
        });
      }
    });
  });
  return { rows: resolved, adjustments: [...adjusted.values()] };
};

/** 自動で直したことを知らせる文（1 行ずつ） */
export const adjustmentNotices = (adjustments: PeriodAdjustment[]): string[] =>
  adjustments.length === 1
    ? [`前の期間の適用終了月を ${adjustments[0].endMonth} に変更しました。`]
    : adjustments.map(
        (a) =>
          `前の期間（適用開始月 ${a.startMonth}）の適用終了月を ${a.endMonth} に変更しました。`
      );

/**
 * 「期間を追加」で足す行の初期値。
 * ・操作時点の年月以降に空いている期間があれば、その期間
 * ・無ければ、適用開始月・適用終了月とも空（適用開始月を入れるまで、ほかの行の適用終了月は変えない。C34）
 * 計画期間が操作時点の翌月より前に終わっていて足せないときは null
 */
export const defaultNewPeriodRange = (
  rows: TradeSystemPeriodDraft[],
  unitRange: MonthRange | null,
  operationMonth: string
): MonthRange | null => {
  if (!unitRange) return null;
  const valid = rows.filter(isValidRange);
  const [selectable] = clipRanges([unitRange], {
    startMonth: operationMonth,
    endMonth: INDEFINITE_END_MONTH,
  });
  if (!selectable) return null;
  const [free] = subtractRanges([selectable], valid);
  if (free) return free;
  if (addMonths(operationMonth, 1) > unitRange.endMonth) return null;
  return { startMonth: '', endMonth: '' };
};

// 閾値の比べる値（空と 0 は同じ「閾値を設定しない」）
const thresholdKey = (value: string): string =>
  value === '' || Number(value) === 0 ? '' : formatThreshold(value);

/**
 * 追加した行が、適用開始月の順で 1 つ前の行と期間が続いていて、取引制度区分・閾値が同じなら、その行の番号（1 始まり）。
 * 間に未設定の月があるとき・保存済みの行どうしは比べない
 */
const sameAsPreviousLines = (rows: TradeSystemPeriodDraft[]): number[] => {
  const ordered = rows
    .map((row, i) => ({ row, line: i + 1 }))
    .filter(({ row }) => isValidRange(row) && row.tradeSystem !== '')
    .sort((a, b) => (a.row.startMonth < b.row.startMonth ? -1 : 1));
  return ordered.flatMap(({ row, line }, i) => {
    const previous = ordered[i - 1]?.row;
    return row.isNew &&
      previous &&
      addMonths(previous.endMonth, 1) === row.startMonth &&
      previous.tradeSystem === row.tradeSystem &&
      thresholdKey(previous.threshold) === thresholdKey(row.threshold)
      ? [line]
      : [];
  });
};

/** 入力のチェック（自動で直した後の行を渡す）。エラーの文を返す（無ければ空） */
export const validatePeriodDrafts = (
  rows: TradeSystemPeriodDraft[],
  savedPeriods: TradeSystemPeriod[],
  unitRange: MonthRange | null,
  operationMonth: string
): string[] => {
  const errors: string[] = [];
  const previousMonth = addMonths(operationMonth, -1);
  rows.forEach((row, i) => {
    const line = `${i + 1}行目：`;
    if (!row.startMonth)
      errors.push(`${line}${masterMessage('MSG-E-015', '適用開始月')}`);
    if (!row.endMonth)
      errors.push(`${line}${masterMessage('MSG-E-015', '適用終了月')}`);
    if (!row.tradeSystem)
      errors.push(`${line}${masterMessage('MSG-E-015', '取引制度区分')}`);
    // 画面では範囲の外・桁の超過は入力できない。登録処理でも確かめる
    if (!isThresholdValid(row.threshold))
      errors.push(
        `${line}${masterMessage('MSG-E-004', THRESHOLD_FIELD_LABEL)}`
      );
    // 閾値を設定できない行（画面では入力欄を非活性にして空にするため起きない。登録処理で確かめる）。
    // 「適用開始月が当月以前の行の閾値は変えられない」は、マージン率固定の行にだけ当てる（マージン率固定以外にした行は
    // 閾値を空にして保存する。調整メモ 7-3）
    if (
      row.threshold !== '' &&
      row.tradeSystem &&
      row.tradeSystem !== 'marginRateFixed'
    )
      errors.push(
        `${line}マージン率固定以外の期間のため、${THRESHOLD_FIELD_LABEL}を設定できません。`
      );
    else if (
      row.threshold !== '' &&
      row.startMonth !== '' &&
      row.startMonth <= operationMonth &&
      thresholdKey(row.threshold) !==
        thresholdKey(
          savedPeriods.find((p) => p.startMonth === row.savedStartMonth)
            ?.threshold ?? ''
        )
    )
      errors.push(
        `${line}適用開始月が操作時点の年月以前の期間のため、${THRESHOLD_FIELD_LABEL}を設定できません。`
      );
    if (!row.startMonth || !row.endMonth) return;
    if (row.endMonth < row.startMonth) {
      errors.push(
        `${line}${masterMessage('MSG-E-013', '適用終了月', '適用開始月')}`
      );
      return;
    }
    const isPast = isPastPeriod(row, operationMonth);
    // 新しく足す行・これから始まる行の適用開始月は、操作時点の年月以降
    if (!isPast && row.startMonth < operationMonth)
      errors.push(
        `${line}${masterMessage('MSG-E-013', '適用開始月', `操作時点の年月（${operationMonth}）`)}`
      );
    // 過去の期間の適用終了月は、前月以降の範囲でだけ変えられる
    if (
      isPast &&
      row.endMonth !== row.savedEndMonth &&
      row.endMonth < previousMonth
    )
      errors.push(
        `${line}${masterMessage('MSG-E-013', '適用終了月', `前月（${previousMonth}）`)}`
      );
    // 計画単位の計画期間の中で指定する。今回の保存で足した行・変えた月だけを対象にし、保存済みのまま変えていない
    // 開始月・終了月は対象にしない（計画期間の始まりが遅くなって、計画期間より前に残した始まっている期間があるため。調整メモ 7-2）
    if (unitRange) {
      const isStartChanged = row.startMonth !== row.savedStartMonth;
      const isEndChanged = row.endMonth !== row.savedEndMonth;
      if (
        (isEndChanged && row.endMonth > unitRange.endMonth) ||
        (isStartChanged && row.startMonth < unitRange.startMonth)
      )
        errors.push(
          `${line}適用期間が計画単位の計画期間（${formatMonthRange(unitRange)}）の外のため、保存できません。`
        );
    }
  });
  // 期間どうしは重ねられない（自動で直る場合は、ここに来る前に直っている）
  const valid = rows
    .map((row, i) => ({ row, line: i + 1 }))
    .filter(({ row }) => isValidRange(row));
  valid.forEach((a, i) => {
    valid.slice(i + 1).forEach((b) => {
      if (isRangeOverlapping(a.row, b.row))
        errors.push(
          `${a.line}行目・${b.line}行目：${masterMessage('MSG-E-016', '取引制度区分', '保存')}`
        );
    });
  });
  // 追加した行が直前の行と同じ内容ならエラー（Q-28）
  sameAsPreviousLines(rows).forEach((line) =>
    errors.push(
      `${line}行目：直前の期間と同じ内容（取引制度区分・${THRESHOLD_FIELD_LABEL}）のため、保存できません。`
    )
  );
  // 過去の期間は削除できない
  const isPastDeleted = savedPeriods.some(
    (period) =>
      period.startMonth < operationMonth &&
      !rows.some((row) => row.savedStartMonth === period.startMonth)
  );
  if (isPastDeleted)
    errors.push('適用開始月が操作時点の年月より前の期間は削除できません。');
  return errors;
};

/** 入力行を保存する期間にする（チェックを通った行を、適用開始月の順に。マージン率固定以外の行の閾値は空で保存する） */
export const periodsFromDrafts = (
  rows: TradeSystemPeriodDraft[]
): TradeSystemPeriod[] =>
  sortPeriods(
    rows.flatMap((row) =>
      row.tradeSystem && isValidRange(row)
        ? [
            {
              startMonth: row.startMonth,
              endMonth: row.endMonth,
              tradeSystem: row.tradeSystem,
              threshold:
                row.tradeSystem === 'marginRateFixed'
                  ? formatThreshold(row.threshold)
                  : '',
            },
          ]
        : []
    )
  );

/** 取引制度区分の全期間の表示（1 期間 1 行。例：マージン率固定（2026/04〜2026/12）） */
export const tradeSystemHistoryLines = (
  periods: TradeSystemPeriod[]
): string[] =>
  sortPeriods(periods).map(
    (period) =>
      `${tradeSystemName(period.tradeSystem)}（${formatMonthRange(period)}）`
  );
