// 列の見出しの飾り：省略された見出しの全文のツールチップと、必須の列の見出しの「※」（gridCommon から分けた）
import type { ColDef, ColGroupDef } from 'ag-grid-community';
import { withRequiredColumns } from './RequiredHeader';

// 各列に headerTooltip（=headerName）を付与する共通ヘルパー。
// ヘッダーが列幅で省略表示された場合に、マウスオーバーで全文表示する（公式 headerTooltip。省略の判定は GridTooltip）。
// 列に説明の headerTooltip を書いてあるときはそれを残す（名前で上書きしない。説明は省略されていなくても出る）
// requiredColumns を渡すと、その列（見出しの名前・colId・field）の見出しの末尾に必須の赤字「※」も付ける
// （withRequiredColumns。UI/UX分科会 第3回 決定23・UX-197 → 02 §7「必須の列の見出し（※）」）
export function withHeaderTooltips<TData>(
  colDefs: (ColDef<TData> | ColGroupDef<TData>)[],
  requiredColumns: readonly string[] = []
): (ColDef<TData> | ColGroupDef<TData>)[] {
  if (requiredColumns.length > 0)
    return withRequiredColumns(withHeaderTooltips(colDefs), requiredColumns);
  return colDefs.map((col) => {
    const headerTooltip =
      col.headerTooltip ??
      (typeof col.headerName === 'string' ? col.headerName : undefined);
    // 列グループは配下の子列にも同じ付与を行う（グループだけに付けると子のtooltipが落ちる）
    if ('children' in col && Array.isArray(col.children)) {
      return {
        ...col,
        headerTooltip,
        children: withHeaderTooltips<TData>(col.children),
      };
    }
    return { ...col, headerTooltip };
  });
}
