// 集計表（grid-summary-table）の列を、表の幅いっぱいに広げる共通フック
// （Figma 支払詳細(追加口請求書有) #17・UI/UX UX-188 → 02 §7「集計表の幅と高さ」）。
// 列をいったん内容に合わせた幅（自動調整）にし、表の幅に余りがあれば、その幅を下限にして
// 余りを各列へ配る（AG Grid 公式 sizeColumnsToFit の columnLimits）。表の右に空きを作らない。
// 内容に合わせた幅の合計が表の幅より広いときは広げも縮めもせず、表の中を横にスクロールする。
// 表の幅が変わったとき（画面の幅・カードの開閉）・列の表示が変わったときも、広げる前の幅に戻して自動調整からやり直す
// （自動調整しない列〈suppressAutoSize〉も、広げたままにせず広げる前の幅へ戻す）。
//
// 使い方：
//   const summaryFit = useFitColumnsToGridWidth();      // 見出しを折り返す表は { skipHeader: true }
//   const columnStateProps = useGridColumnState(key, { onGridReady: summaryFit.onGridReady });
//   <AgGridReact className="grid-summary-table" domLayout="autoHeight" {...columnStateProps} ... />
import { useCallback } from 'react';
import type {
  ColumnResizedEvent,
  GridApi,
  GridReadyEvent,
} from 'ag-grid-community';

// 今の幅（広げる前の幅）を覚え、それを下限にして表の幅の余りを各列へ配る（公式 sizeColumnsToFit）
const fillGridWidth = (api: GridApi, baseWidths: Map<string, number>) => {
  const columns = api.getAllDisplayedColumns() ?? [];
  columns.forEach((column) =>
    baseWidths.set(column.getColId(), column.getActualWidth())
  );
  api.sizeColumnsToFit({
    columnLimits: columns.map((column) => ({
      key: column.getColId(),
      minWidth: column.getActualWidth(),
    })),
  });
};

interface UseFitColumnsToGridWidthOptions {
  // 自動調整で見出しの文字を見ない（値に合わせる）。見出しを折り返す表で、画面の自動調整と同じにする
  // （公式 autoSizeAllColumns の skipHeader → 02 §7「見出しの高さ」）
  skipHeader?: boolean;
}

export function useFitColumnsToGridWidth(
  options: UseFitColumnsToGridWidthOptions = {}
) {
  const { skipHeader = false } = options;
  // useGridColumnState の onGridReady に渡す（列の状態を復元した後に呼ばれる）
  const onGridReady = useCallback(
    (event: GridReadyEvent) => {
      const { api } = event;
      let timer: ReturnType<typeof setTimeout> | undefined;
      // 列ごとの広げる前の幅（列 ID → px）
      const baseWidths = new Map<string, number>();
      // 続けて起きるイベントを1回にまとめ、描画の後に行う
      const schedule = (autoSize: boolean) => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (api.isDestroyed()) return;
          if (autoSize) {
            // 広げる前の幅へ戻し（公式 setColumnWidths）、内容に合わせ直してから配り直す
            // （前に広げた幅を下限にしないため）
            api.setColumnWidths(
              [...baseWidths].map(([key, newWidth]) => ({ key, newWidth }))
            );
            api.autoSizeAllColumns(skipHeader);
          }
          fillGridWidth(api, baseWidths);
        }, 0);
      };
      // 初回の表示・表の幅の変化・列の表示の変化：自動調整からやり直す
      api.addEventListener('firstDataRendered', () => schedule(true));
      api.addEventListener('gridSizeChanged', () => schedule(true));
      api.addEventListener('displayedColumnsChanged', () => schedule(true));
      // 画面が自分で自動調整したとき（列設定のリセットなど）：その幅から配り直す。
      // 配り直し（sizeColumnsToFit）自身の列幅の変更では呼ばない
      api.addEventListener('columnResized', (e: ColumnResizedEvent) => {
        if (e.finished && e.source === 'autosizeColumns') schedule(false);
      });
    },
    [skipHeader]
  );

  return { onGridReady };
}
