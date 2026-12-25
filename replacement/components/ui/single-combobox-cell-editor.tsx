import * as React from 'react';
import type { CustomCellEditorProps } from 'ag-grid-react';
import { SingleCombobox, type SingleComboboxOption } from './single-combobox';
import {
  GRID_COMBO_VISIBLE_OPTIONS,
  getComboCellEditorWidth,
} from './combo-cell-editor-width';

// AG Grid 用の単一選択コンボボックスセルエディタ（共通）。
// SingleCombobox（検索付き単一選択）の候補一覧を、セルの真下に出す（UI/UX UX-124）。
// ・セルは今の値のまま残し、別のボタンを重ねて出さない。真下に出すのは列の
//   cellEditorPopupPosition: 'under'（AG Grid 公式。React の部品からは位置を返せないため列で指定する）。
// ・一覧の幅は列の標準幅（自動調整の幅）。15rem より狭いときは 15rem（ユーザーが変えた列幅には合わせない）。
// ・名称は折り返さず「…」で省略し、マウスを乗せると全文を出す。
// ・一覧の高さは候補3件分まで（残りは一覧の中でスクロール）。下（表の枠・画面・フッターの上端まで）に
//   入りきらず上のほうが広いときは、セルの上に出す（UI/UX UX-219。共通定数 GRID_COMBO_VISIBLE_OPTIONS）。
// コード／名称どちらでも絞り込んで選択できる。表内のプルダウン項目はこのエディタに統一する。
// 使用例:
//   cellEditor: SingleComboboxCellEditor,
//   cellEditorParams: { comboOptions },
//   cellEditorPopup: true,
//   cellEditorPopupPosition: 'under',
export interface SingleComboboxCellEditorParams {
  /** 選択肢（value／label／code／badge） */
  comboOptions: SingleComboboxOption[];
  /** クリア（選択解除）可否（既定: true） */
  clearable?: boolean;
  /** 入力駆動の絞り込み（未入力時は候補を出さない・既定: false） */
  filterOnType?: boolean;
  /** 絞り込み欄を出す（既定: true）。税区分など数件の短い固定リストは false */
  searchable?: boolean;
}

// 文字列配列を SingleCombobox の選択肢（value=label）へ変換するヘルパー。
export const toComboOptions = (values: string[]): SingleComboboxOption[] =>
  values.map((v) => ({ value: v, label: v }));

export const SingleComboboxCellEditor = (
  props: CustomCellEditorProps & SingleComboboxCellEditorParams
) => {
  const {
    // 編集を Esc で閉じた直後に同じセルを開き直すと、破棄途中のエディタが
    // cellEditorParams を伴わずに一度だけ再描画される（AG Grid のポップアップ
    // エディタの後始末）。候補が undefined のままだと描画で落ちるため空配列で受ける。
    comboOptions = [],
    clearable = true,
    filterOnType = false,
    searchable = true,
  } = props;
  // 一覧を出す元のセル（上に開くときの基準）
  const cellRef = React.useMemo(
    () => ({ current: props.eGridCell }),
    [props.eGridCell]
  );

  return (
    // 幅は列の標準幅から JS で決めるため inline style（CLAUDE.md の例外：JS 動的計算値）
    <div style={{ width: getComboCellEditorWidth(props.column) }}>
      <SingleCombobox
        options={comboOptions}
        value={(props.value as string) ?? ''}
        clearable={clearable}
        filterOnType={filterOnType}
        searchable={searchable}
        // ポータル（body直下）で描画するとAG Gridがエディタ外クリックと判定し、
        // 候補のmousedown時点で編集が終了して選択値が入らない。インライン描画にする。
        usePortal={false}
        listOnly
        anchorRef={cellRef}
        maxVisibleOptions={GRID_COMBO_VISIBLE_OPTIONS}
        autoOpen
        // Esc で一覧を閉じたら編集を取り消す（値は変えない）
        onClose={() => props.stopEditing(true)}
        onChange={(v) => {
          props.onValueChange(v); // 確定値をプロキシへ反映（同期更新）
          props.stopEditing(); // 選択で編集確定
          // Enter確定後の「1つ下のセルへ移動」は GRID_BASE_PROPS（onCellEditingStopped）が共通で担う。
        }}
      />
    </div>
  );
};
