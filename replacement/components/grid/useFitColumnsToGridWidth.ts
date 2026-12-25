// 集計表（grid-summary-table）の列を、表の幅いっぱいに広げる共通フック
// （Figma 支払詳細(追加口請求書有) #17・UI/UX UX-188 → 02 §7「集計表の幅と高さ」）。
// 列をいったん内容に合わせた幅（自動調整）にし、表の幅に余りがあれば、その幅を下限にして
// 余りを各列へ配る（AG Grid 公式 sizeColumnsToFit の columnLimits）。表の右に空きを作らない。
// 内容に合わせた幅の合計が表の幅より広いときは広げも縮めもせず、表の中を横にスクロールする。
// 表の幅が変わったとき（画面の幅・カードの開閉）・列の表示が変わったときも自動調整からやり直し、
// 覚えておいた広げる前の幅を下限にして配り直す（自動調整しない列〈suppressAutoSize〉は最初の幅を下限にする）。
// 自動調整の結果が出たのと同じ処理の中で配り、細い幅のまま描画させない（チラつかせない。UX-210）。
//
// 使い方：
//   const summaryFit = useFitColumnsToGridWidth();      // 見出しを折り返す表は { skipHeader: true }
//   const columnStateProps = useGridColumnState(key, { onGridReady: summaryFit.onGridReady });
//   <AgGridReact className="grid-summary-table" domLayout="autoHeight" {...columnStateProps} ... />
import { useCallback } from 'react';
import type {
  Column,
  ColumnResizedEvent,
  GridApi,
  GridReadyEvent,
  GridSizeChangedEvent,
} from 'ag-grid-community';
import { autoSizeColumnsWithTwoLineHeaders } from './autoSizeTwoLineHeaders';

// 広げる前の幅（自動調整で決まった幅）を下限にして、表の幅の余りを各列へ配る（公式 sizeColumnsToFit）。
// 下限は今の幅ではなく覚えておいた広げる前の幅にする（いったん広げた幅を下限にすると、
// 表が狭くなったときや、画面の自動調整が途中で割り込んだときに縮められず、はみ出すため。UX-210）
const fillGridWidth = (api: GridApi, baseWidths: Map<string, number>) => {
  const columns = api.getAllDisplayedColumns() ?? [];
  api.sizeColumnsToFit({
    columnLimits: columns.map((column) => ({
      key: column.getColId(),
      minWidth: baseWidths.get(column.getColId()) ?? column.getActualWidth(),
    })),
  });
};

// 自動調整で決まった今の幅を、広げる前の幅として覚える。
// 自動調整しない列（suppressAutoSize）は広げた幅のままのため、最初に覚えた幅（列定義の幅）を変えない
const recordBaseWidths = (
  baseWidths: Map<string, number>,
  columns: Column[]
) => {
  columns.forEach((column) => {
    const id = column.getColId();
    if (column.getColDef().suppressAutoSize && baseWidths.has(id)) return;
    baseWidths.set(id, column.getActualWidth());
  });
};

// 値の自動調整のイベントを待つ時間（ミリ秒）。来なければその場の幅で配る
const AUTO_SIZE_EVENT_WAIT_MS = 1000;

interface UseFitColumnsToGridWidthOptions {
  // 見出しを折り返す表：自動調整は値に合わせ、見出しが2段に収まる幅を下限にする
  // （autoSizeColumnsWithTwoLineHeaders。UX-204 → 02 §7「見出しの折り返しと列の幅」）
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
      // まとめて行う処理に、自動調整からのやり直しを含むか（後から来た配り直しだけの依頼で消さない）
      let pendingAutoSize = false;
      // 列ごとの広げる前の幅（列 ID → px）
      const baseWidths = new Map<string, number>();
      // 値の自動調整の反映を待っている間（そのあいだは配らない）
      let waitingAutoSize = false;
      // 続けて起きるイベントを1回にまとめ、描画の後に行う
      const schedule = (autoSizeRequest: boolean) => {
        pendingAutoSize ||= autoSizeRequest;
        clearTimeout(timer);
        timer = setTimeout(() => {
          const autoSize = pendingAutoSize;
          pendingAutoSize = false;
          if (api.isDestroyed()) return;
          if (!autoSize) {
            if (!waitingAutoSize) fillGridWidth(api, baseWidths);
            return;
          }
          // 自動調整しない列の最初の幅を覚える（まだ覚えていない列だけ）
          recordBaseWidths(
            baseWidths,
            (api.getAllDisplayedColumns() ?? []).filter(
              (column) =>
                column.getColDef().suppressAutoSize &&
                !baseWidths.has(column.getColId())
            )
          );
          // 広げる前の幅へ戻さずに自動調整する（戻すと、配り直すまでの間に細い表が一度描画されてチラつく）。
          // 公式の値の自動調整は、データ型の推定が済む前（行を最初から渡す表の初期表示など）だと後から
          // 非同期で反映される。先に配ると、今の幅（既定の 200px）を下限にしてしまい縮まらないため、
          // 反映された時点（columnResized の source 'autosizeColumns'）で配る。来なければ少し待って配る（UX-210）
          waitingAutoSize = true;
          const finish = () => {
            if (!waitingAutoSize || api.isDestroyed()) return;
            waitingAutoSize = false;
            api.removeEventListener('columnResized', handleAutoSized);
            clearTimeout(fallback);
            recordBaseWidths(baseWidths, api.getAllDisplayedColumns() ?? []);
            fillGridWidth(api, baseWidths);
          };
          const handleAutoSized = (e: ColumnResizedEvent) => {
            if (e.finished && e.source === 'autosizeColumns') finish();
          };
          const fallback = setTimeout(finish, AUTO_SIZE_EVENT_WAIT_MS);
          // 見出しを折り返す表は、値に合わせつつ見出しが2段に収まる幅を下限にする（UX-204）。
          // 関数が反映を待って下限までかけ終えたら配る
          if (skipHeader)
            autoSizeColumnsWithTwoLineHeaders(api, undefined, finish);
          else {
            api.addEventListener('columnResized', handleAutoSized);
            api.autoSizeAllColumns(false);
          }
        }, 0);
      };
      // 初回の表示・表の幅の変化・列の表示の変化：自動調整からやり直す
      api.addEventListener('firstDataRendered', () => schedule(true));
      // 行を最初から渡す表は、onGridReady の前に最初の行の描画（firstDataRendered）が済んでいることが
      // あるため、行があればその場で合わせる（UX-210）
      if (api.getDisplayedRowCount() > 0) schedule(true);
      // 表の幅・表示する列が本当に変わったときだけやり直す。
      // gridSizeChanged は高さだけの変化でも、displayedColumnsChanged は列の幅を配っただけでも来るため、
      // そのたびにやり直すと配る→知らせ→やり直しが続き、表がチラつく（UX-210）
      let lastWidth = -1;
      api.addEventListener('gridSizeChanged', (e: GridSizeChangedEvent) => {
        if (e.clientWidth === lastWidth) return;
        lastWidth = e.clientWidth;
        schedule(true);
      });
      const displayedColumnIds = () =>
        (api.getAllDisplayedColumns() ?? [])
          .map((column) => column.getColId())
          .join('\n');
      let lastColumnIds = displayedColumnIds();
      api.addEventListener('displayedColumnsChanged', () => {
        const ids = displayedColumnIds();
        if (ids === lastColumnIds) return;
        lastColumnIds = ids;
        schedule(true);
      });
      // 列の定義を渡し直したとき（期間・表示単位などで列定義を作り直す表）：列の ID が同じでも幅は
      // 列定義の幅に戻るため、自動調整からやり直す（UI/UX UX-259。Figma 計画詳細(自販機) #29）
      api.addEventListener('newColumnsLoaded', () => schedule(true));
      // 画面が自分で自動調整したとき（列設定のリセットなど）：調整した列の幅を広げる前の幅として覚え、配り直す。
      // 配り直し（sizeColumnsToFit）自身の列幅の変更では呼ばない
      api.addEventListener('columnResized', (e: ColumnResizedEvent) => {
        if (!e.finished || e.source !== 'autosizeColumns') return;
        recordBaseWidths(baseWidths, e.columns ?? []);
        schedule(false);
      });
    },
    [skipHeader]
  );

  return { onGridReady };
}
