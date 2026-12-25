import {
  SingleComboboxCellEditor,
  toComboOptions,
} from './single-combobox-cell-editor';

// 表のプルダウンの列の定義に足す指定（UI/UX UX-124 → 02 §9「表のプルダウンの選択肢の出し方」）。

// 選択肢の一覧をセルの真下に出す（AG Grid 公式 cellEditorPopup・cellEditorPopupPosition）。
// SingleComboboxCellEditor の列に `...COMBO_CELL_EDITOR_POPUP` で付ける。
// React の部品から位置を返す方法（getPopupPosition）は効かないため、列で指定する。
export const COMBO_CELL_EDITOR_POPUP = {
  cellEditorPopup: true,
  cellEditorPopupPosition: 'under',
} as const;

// 税区分・単位など数件の固定リストのプルダウン（絞り込み欄なし・空にできない）。
// AG Grid 標準の選択式（agSelectCellEditor）の代わりに `...fixedListCellEditor(値の一覧)` で付ける。
export const fixedListCellEditor = (values: readonly string[]) => ({
  cellEditor: SingleComboboxCellEditor,
  cellEditorParams: {
    comboOptions: toComboOptions([...values]),
    clearable: false,
    searchable: false,
  },
  ...COMBO_CELL_EDITOR_POPUP,
});
