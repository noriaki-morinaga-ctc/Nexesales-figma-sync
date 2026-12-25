import type { ColumnGroupOpenedEvent } from 'ag-grid-community';

/**
 * 列グループを開いたとき、開いて出てきた列（`columnGroupShow: 'open'`）の幅を値に合わせる（公式 `autoSizeColumns`）。
 * 初期表示の自動調整（`useGridColumnState`）はそのとき見えている列だけを測るため、閉じていた列は
 * 列定義の `width` のまま開く。開いた列も他の列と同じく値に合わせる（→ 02 §7「列状態の永続化」・UI/UX UX-242）。
 * 使い方：`<AgGridReact onColumnGroupOpened={handleAutoSizeOpenedGroupColumns} />`
 */
export function handleAutoSizeOpenedGroupColumns(
  e: ColumnGroupOpenedEvent
): void {
  const colIds = e.columnGroups
    .filter((group) => group.isExpanded())
    .flatMap((group) => group.getLeafColumns())
    .filter((col) => {
      const def = col.getColDef();
      return (
        col.isVisible() &&
        def.columnGroupShow === 'open' &&
        !def.suppressAutoSize
      );
    })
    .map((col) => col.getColId());
  if (colIds.length > 0) e.api.autoSizeColumns(colIds);
}
