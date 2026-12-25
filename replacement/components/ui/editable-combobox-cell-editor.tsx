import type { CustomCellEditorProps } from 'ag-grid-react';
import {
  EditableCombobox,
  type EditableComboboxOption,
} from './editable-combobox';
import {
  GRID_COMBO_VISIBLE_OPTIONS,
  getComboCellEditorWidth,
} from './combo-cell-editor-width';

// AG Grid 用の入力可能コンボボックスセルエディタ（共通）。
// EditableCombobox を popup 表示し、候補から選ぶだけでなく、候補に無い値を
// そのまま文字として入力できる。マスタで名寄せしきれない項目に使う。
// 使用例:
//   editable: isEditable,
//   cellEditor: EditableComboboxCellEditor,
//   cellEditorPopup: true,
//   cellEditorParams: { comboOptions },
// ※ 編集中の Enter／↑／↓ の抑止は GRID_DEFAULT_COL_DEF の suppressKeyboardEvent が
//   本エディタを見て自動適用するため、列側での指定は不要（→ 02 §9）。
export interface EditableComboboxCellEditorParams {
  /** 候補（名称のみ） */
  comboOptions: EditableComboboxOption[];
  /** プレースホルダー */
  placeholder?: string;
  /** クリア（×ボタン）可否（既定: true） */
  clearable?: boolean;
}

export const EditableComboboxCellEditor = (
  props: CustomCellEditorProps & EditableComboboxCellEditorParams
) => {
  const { comboOptions, placeholder = '', clearable = true } = props;

  return (
    // 幅は表内の単一選択のプルダウンと同じ（列の標準幅。15rem より狭くしない。UX-124）。
    // 候補にない文字も打ち込むため入力欄は残し、セルに重ねて出す（列は cellEditorPopupPosition を指定しない）。
    // 幅は列の標準幅から JS で決めるため inline style（CLAUDE.md の例外：JS 動的計算値）
    <div
      className="bg-white p-1"
      style={{ width: getComboCellEditorWidth(props.column) }}
    >
      <EditableCombobox
        options={comboOptions}
        value={(props.value as string) ?? ''}
        clearable={clearable}
        // ポータル（body直下）で描画するとAG Gridがエディタ外クリックと判定し、
        // 候補のmousedown時点で編集が終了して選択値が入らない。インライン描画にする。
        usePortal={false}
        // 一覧の高さは候補3件分まで（表のセルのプルダウン共通。UX-219）
        maxVisibleOptions={GRID_COMBO_VISIBLE_OPTIONS}
        autoOpen
        placeholder={placeholder}
        // 手入力は1文字ごとに編集中の値へ反映する（Tab・クリックでの確定に備える）
        onChange={(v) => props.onValueChange(v)}
        onCommit={(v) => {
          props.onValueChange(v);
          props.stopEditing(); // 候補選択・Enterで編集確定
          // Enter確定後の「1つ下のセルへ移動」は GRID_BASE_PROPS（onCellEditingStopped）が共通で担う。
        }}
      />
    </div>
  );
};
