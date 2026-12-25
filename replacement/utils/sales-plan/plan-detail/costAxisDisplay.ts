// 計画詳細（手売り）の販売計画(詳細)の表で、原価に関係する列を選んだ原価軸（支社受渡原価／実原価）で表示する
// （UI/UX分科会 第2回 決定7・決定9：原価軸の切替を販売計画(集計)と販売計画(詳細)の両方に置き、連動させる）。
//
// 行に持つ値（保存する値・連動の計算の元）は支社受渡原価のまま変えない。表示（valueGetter・ツールチップ・合計行）
// のときだけ、costUnitPriceOfAxis（実原価＝支社受渡原価×ACTUAL_COST_FACTOR のモック）で換算する。
// 原価軸は AG Grid の context の getCostAxis で読む（context は最初の値だけ使われるため、関数で最新を返す）。
import type {
  ColDef,
  ITooltipParams,
  ValueGetterParams,
} from 'ag-grid-community';

import {
  formatFormulaNumber,
  parseFormulaNumber,
} from '@/components/grid/gridCommon';
import {
  canViewActualCost,
  costUnitPriceOfAxis,
  type CostAxis,
} from '@/utils/sales-plan/common/costUnitPrice';
import {
  makeDetailTooltip,
  makeDetailValueOf,
} from '@/utils/sales-plan/common/formulaCellHelpers';

// 原価の列の見出しの説明に足す文（実原価を見られる部署のときだけ。見られないときは切替を出さない）
export const COST_AXIS_HEADER_NOTE = canViewActualCost()
  ? '（原価軸の切替で支社受渡原価／実原価を表示）'
  : '';

// AG Grid の context から原価軸を読む（渡されていなければ支社受渡原価）
export const costAxisOfContext = (context: unknown): CostAxis =>
  (context as { getCostAxis?: () => CostAxis } | undefined)?.getCostAxis?.() ??
  'transfer';

// 支社受渡原価で持つ金額（行・合計行の売上原価）を、指定した原価軸の金額にして返す。
// 空欄・数値でない値はそのまま返す（「-」の表示を変えない）。
export function costAmountOfAxis(raw: unknown, axis: CostAxis): string {
  const text = raw == null ? '' : String(raw);
  if (axis === 'transfer') return text;
  const value = parseFormulaNumber(text);
  if (text === '' || !Number.isFinite(value)) return text;
  return formatFormulaNumber(Math.round(costUnitPriceOfAxis(value, axis)));
}

// 原価軸が実原価のときの売上原価のセルのツールチップ（売上原価単価を実原価で出す）。
// 式は計算式の定義（*_FORMULA_DEFS の delivery）と同じ。
export function makeActualCostDeliveryTooltip<R extends { delivery: string }>(
  labels: Record<string, string>,
  externalUnitPriceOf: (row: R) => number,
  costUnitPriceOf: (row: R) => number
): (row: R) => string {
  const actualCostUnitPriceOf = (row: R): number => {
    const transfer = costUnitPriceOf(row);
    return Number.isFinite(transfer)
      ? costUnitPriceOfAxis(transfer, 'actual')
      : NaN;
  };
  return makeDetailTooltip<R>(
    { ...labels, __costUnitPrice: '売上原価単価(実原価)' },
    makeDetailValueOf(externalUnitPriceOf, actualCostUnitPriceOf)
  )({ template: '{__costUnitPrice} × {quantity} × {plan}' }, (row) =>
    costAmountOfAxis(row.delivery, 'actual')
  );
}

// 売上原価の列に足す設定（表示を原価軸で換算する valueGetter と、実原価のときのツールチップ）。
// formulaTooltip は表の既定のツールチップ（計算式のツールチップ）、isFormulaRow は計算式を出す行か。
export function costAxisDeliveryColDef<
  R extends { delivery: string },
>(options: {
  formulaTooltip: (params: ITooltipParams<R>) => unknown;
  actualCostTooltip: (row: R) => string;
  isFormulaRow: (row: R) => boolean;
}): Pick<ColDef<R>, 'valueGetter' | 'tooltipValueGetter'> {
  return {
    valueGetter: (params: ValueGetterParams<R>) =>
      costAmountOfAxis(
        params.data?.delivery,
        costAxisOfContext(params.context)
      ),
    tooltipValueGetter: (params: ITooltipParams<R>) =>
      costAxisOfContext(params.context) === 'actual' &&
      params.data &&
      options.isFormulaRow(params.data)
        ? options.actualCostTooltip(params.data)
        : options.formulaTooltip(params),
  };
}
