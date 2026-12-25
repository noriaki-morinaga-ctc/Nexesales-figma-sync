// 計算式のツールチップの列設定（defaultColDef か列に広げる）。formulaOf が文を返すセルは計算式として
// 濃いグレー地・白文字で出し、返さないセルは fallback（既定はセルの値＝省略されたときだけ出る）を標準の見た目で出す
//（→ grid/GridTooltip。UI/UX分科会 第4回 決定23 → 02 §8「数式のツールチップ」）
import type { ColDef, ITooltipParams } from 'ag-grid-community';
import { GridTooltip } from './GridTooltip';

export function formulaTooltipProps<T = unknown>(
  formulaOf: (params: ITooltipParams<T>) => string | null | undefined,
  fallback: (params: ITooltipParams<T>) => string = (params) =>
    String(params.value ?? '')
): Pick<
  ColDef<T>,
  'tooltipValueGetter' | 'tooltipComponent' | 'tooltipComponentParams'
> {
  return {
    tooltipValueGetter: (params) => formulaOf(params) || fallback(params),
    tooltipComponent: GridTooltip,
    tooltipComponentParams: {
      isFormulaCell: (params: ITooltipParams<T>) => !!formulaOf(params),
    },
  };
}
