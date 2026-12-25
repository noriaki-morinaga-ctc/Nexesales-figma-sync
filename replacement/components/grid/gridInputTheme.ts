import type { NewColumnsLoadedEvent } from 'ag-grid-community';
import { GRID_THEME } from './gridCommon';

// 入力のある表（入力できる列が1つでもある表）のテーマ（UI/UX UX-125。UI/UX分科会 第2回 決定12 → 02 §7「明細の罫線」）。
// 入力できるセル（白）とできないセル（薄い灰）の境目が分かるよう、明細の縦罫線を横罫線と同じ色・太さで引く。
// 一覧・集計表など入力のない表は GRID_THEME のまま（縦罫線なし）。
// 画面で指定しない：全グリッド共通の applyInputGridTheme（setupAgGrid の onNewColumnsLoaded）が切り替える。
export const GRID_INPUT_THEME = GRID_THEME.withParams({
  columnBorder: true,
});

// 列の定義が読み込まれたとき（AG Grid 公式 newColumnsLoaded。初回と列の定義の差し替えのたび）に、
// 入力できる列（colDef.editable が true か関数）が1つでもあれば GRID_INPUT_THEME、無ければ GRID_THEME にする。
// 見分け方は見出しの配色（gridHeaderStyle）と同じ。画面で独自のテーマを渡した表は変えない。
export function applyInputGridTheme(event: NewColumnsLoadedEvent): void {
  const { api } = event;
  const current = api.getGridOption('theme');
  if (current !== GRID_THEME && current !== GRID_INPUT_THEME) return;
  const editable = (api.getColumns() ?? []).some(
    (c) => !!c.getColDef().editable
  );
  const next = editable ? GRID_INPUT_THEME : GRID_THEME;
  if (next !== current) api.setGridOption('theme', next);
}
