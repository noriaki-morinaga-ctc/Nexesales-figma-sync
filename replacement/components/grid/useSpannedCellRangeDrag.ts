import { useEffect, useMemo, useRef } from 'react';
import type {
  CellMouseDownEvent,
  CellMouseOverEvent,
  GridApi,
} from 'ag-grid-community';

import { cellHoverCopyHandlers } from './CellHoverCopy';

// 行をまとめたセル（公式のセル結合 spanRows）からドラッグを始めても、範囲選択が広がるようにする共通フック。
// AG Grid（v35）は、まとめたセルを別の入れ物（ag-spanning-container）に描くため、そこでマウスを押して
// ほかのセルへドラッグしても範囲が広がらず、まとめたセル1つしか選べない（Ctrl+C でその値しかコピーできない）。
// 逆向きのドラッグ・Shift＋クリック・Shift＋矢印では広がるため、まとめたセルから始めたドラッグだけを補う。
// ・まとめたセルで左ボタンを押したまま別のセルへ乗せたら、公式 API（clearCellSelection・addCellRange）で
//   まとめたセルからそのセルまでの範囲を選び直す（下へ広げるときはまとめた行の先頭から、上へは末尾から）。
// ・セルのコピーのボタン（grid/CellHoverCopy）の onCellMouseOver も中で呼ぶ（渡すと共通の設定が効かなくなるため）。
// 使い方：const drag = useSpannedCellRangeDrag(spanOf); <AgGridReact {...drag.gridProps} />
//   spanOf … そのセルが行をまとめたセルなら、まとめた行の先頭と末尾の行番号を返す（まとめていなければ null）

/** まとめた行の先頭と末尾の行番号 */
export type RowSpanRange = readonly [first: number, last: number];

interface DragAnchor {
  api: GridApi;
  colId: string;
  first: number;
  last: number;
}

export function useSpannedCellRangeDrag<TData>(
  spanOf: (
    rowIndex: number,
    colId: string,
    api: GridApi<TData>
  ) => RowSpanRange | null
) {
  const anchorRef = useRef<DragAnchor | null>(null);

  // ボタンを離したら（グリッドの外で離しても）終える
  useEffect(() => {
    const handleMouseUp = () => {
      anchorRef.current = null;
    };
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  const gridProps = useMemo(
    () => ({
      onCellMouseDown: (e: CellMouseDownEvent<TData>) => {
        anchorRef.current = null;
        const ev = e.event as MouseEvent | null | undefined;
        // 左ボタンだけ。Shift・Ctrl を押したままの操作は AG Grid の既定に任せる
        if (!ev || ev.button !== 0 || ev.shiftKey || ev.ctrlKey || ev.metaKey)
          return;
        const rowIndex = e.node.rowIndex;
        if (rowIndex == null || e.node.rowPinned) return;
        const colId = e.column.getColId();
        const span = spanOf(rowIndex, colId, e.api);
        if (!span || span[0] === span[1]) return;
        anchorRef.current = {
          api: e.api,
          colId,
          first: span[0],
          last: span[1],
        };
      },
      onCellMouseOver: (e: CellMouseOverEvent<TData>) => {
        cellHoverCopyHandlers.onCellMouseOver(e);
        const anchor = anchorRef.current;
        const ev = e.event as MouseEvent | null | undefined;
        if (!anchor || anchor.api !== e.api) return;
        // ボタンを離していたら終える（mouseup を取りこぼしたとき）
        if (!ev || (ev.buttons & 1) === 0) {
          anchorRef.current = null;
          return;
        }
        const rowIndex = e.node.rowIndex;
        if (rowIndex == null || e.node.rowPinned) return;
        const colId = e.column.getColId();
        // まとめたセルの中にいるあいだは何もしない
        if (
          colId === anchor.colId &&
          rowIndex >= anchor.first &&
          rowIndex <= anchor.last
        )
          return;
        e.api.clearCellSelection();
        e.api.addCellRange({
          rowStartIndex: rowIndex >= anchor.first ? anchor.first : anchor.last,
          rowEndIndex: rowIndex,
          columnStart: anchor.colId,
          columnEnd: colId,
        });
      },
    }),
    [spanOf]
  );

  return { gridProps };
}
