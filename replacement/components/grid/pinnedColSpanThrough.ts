// 固定の行（合計行など）で、このセルから lastColId の列までを横に結合する列数を返す（colDef.colSpan に渡す）。
// 結合する列数を固定値（3・4 など）で持つと、隠している列（コードの列など）を列選択で表示したときに
// 結合の範囲がずれるため、表示中の列の並びから lastColId を探して数える（→ 02 §7「列を本数・位置で扱わない」）。
// 固定の行でない行は結合しない。lastColId が隠れている・左にあるときも結合しない。
import type { ColSpanParams } from 'ag-grid-community';

export const pinnedColSpanThrough =
  (lastColId: string) =>
  (params: ColSpanParams): number => {
    if (!params.node?.rowPinned) return 1;
    const cols = params.api.getAllDisplayedColumns();
    const from = cols.indexOf(params.column);
    const to = cols.findIndex((c) => c.getColId() === lastColId);
    return from >= 0 && to >= from ? to - from + 1 : 1;
  };
