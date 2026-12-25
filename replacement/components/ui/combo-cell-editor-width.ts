import type { Column } from 'ag-grid-community';
import { getStandardColumnWidth } from '@/components/grid/columnStandardWidth';

// 表内のプルダウン（セルエディタ）の選択肢の一覧の最低幅（rem。UI/UX UX-124）。
// 区分値と名称を持つ列（管理区分など）は自動調整の幅だと名称がほぼ見えないため、これより狭くしない。
export const COMBO_CELL_EDITOR_MIN_WIDTH_REM = 15;

// 表内のプルダウン（セルエディタ）の選択肢の一覧で一度に見せる候補の件数（UI/UX UX-219）。
// 残りは一覧の中でスクロールする。一覧が小さいほど下に入りきり、上に開いたり画面が動いたりしにくい。
export const GRID_COMBO_VISIBLE_OPTIONS = 3;

// 1rem の px（globals.css で html の font-size を 80% にしている → CLAUDE.md）
const REM_PX = 12.8;

// 選択肢の一覧の幅（rem の文字列）。列の標準幅（自動調整の幅。ユーザーが変えた列幅ではない）と最低幅の広いほう。
export function getComboCellEditorWidth(column: Column): string {
  const rem = Math.max(
    COMBO_CELL_EDITOR_MIN_WIDTH_REM,
    getStandardColumnWidth(column) / REM_PX
  );
  return `${rem}rem`;
}
