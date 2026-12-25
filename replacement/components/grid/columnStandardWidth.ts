import type { Column, ColumnResizedEvent } from 'ag-grid-community';

// 列の標準幅（自動調整の幅）を覚えておく（UI/UX UX-124 → 02 §9「表内のプルダウン」）。
// 表内のプルダウンの選択肢の幅は、ユーザーが変えた列幅ではなく、この標準幅に合わせる。
// ・自動調整（初期表示の autoSizeStrategy・右クリックの「自動サイズ調整」・api.autoSizeColumns）で
//   決まった幅を、列ごとに覚える（ユーザーがドラッグで変えた幅は覚えない）。
// ・自動調整していない列（保存済みの列幅を戻した表・flex の列など）は、列定義の width を使う。
const autoSizedWidths = new WeakMap<Column, number>();

// 列幅が変わったとき（AG Grid 公式 columnResized）に、自動調整で決まった幅だけを覚える。
// 全グリッド共通の既定（setupAgGrid の provideGlobalGridOptions）と、
// 画面で onColumnResized を渡す箇所（useGridColumnState）から呼ぶ。
export function recordAutoSizedColumnWidths(event: ColumnResizedEvent): void {
  if (!event.finished || event.source !== 'autosizeColumns') return;
  const columns = event.columns ?? (event.column ? [event.column] : []);
  columns.forEach((column) =>
    autoSizedWidths.set(column, column.getActualWidth())
  );
}

// 列の標準幅（px）。自動調整の幅 → 列定義の width → 今の幅 の順に使う。
export function getStandardColumnWidth(column: Column): number {
  return (
    autoSizedWidths.get(column) ??
    column.getColDef().width ??
    column.getActualWidth()
  );
}
