// 集計表の枠を列の幅の合計まで縮め、置き場所の中央に置く共通フック（余白を左右均等にする）
// （Figma 支払詳細(追加口請求書有) #17・計画詳細(自販機) #54・UI/UX UX-283 → 02 §7「集計表の幅と高さ」）。
// 列は内容に合わせた幅（公式 autoSizeAllColumns）のままにし、広げない。列の幅の合計が置き場所より広いときは
// 枠を置き場所の幅で止め（max-w-full）、表の中を横にスクロールする。
// 列の幅・表示が変わったとき（列グループの開閉・期間の切替・ドラッグ）も枠を合わせ直す。
//
// 使い方（入力する表は中央に寄せず useFitColumnsToGridWidth で幅いっぱいに広げる）：
//   const centered = useCenterGridToColumns();
//   const columnStateProps = useGridColumnState(key, { onGridReady: centered.onGridReady });
//   <div className={CENTERED_GRID_FRAME_CLASS} {...centered.frameProps}>
//     <AgGridReact className="grid-summary-table" domLayout="autoHeight" {...columnStateProps} ... />
//   </div>
import { useCallback, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import type {
  ColumnResizedEvent,
  GridApi,
  GridReadyEvent,
} from 'ag-grid-community';

// 枠（グリッドの入れ物）に付けるクラス。grid-centered-frame は実測の規約チェックの印
export const CENTERED_GRID_FRAME_CLASS =
  'grid-centered-frame mx-auto max-w-full';

// 自動調整の結果（columnResized）を待つ時間（ミリ秒）。幅が変わらず来ないときは、その場の幅で枠を決める
const AUTO_SIZE_EVENT_WAIT_MS = 300;

interface UseCenterGridToColumnsOptions {
  // 枠の ref（高さを合わせる useFitGridHeightToRows と同じ div に付けるときに、その containerRef を渡す）
  containerRef?: RefObject<HTMLDivElement>;
}

export function useCenterGridToColumns(
  options: UseCenterGridToColumnsOptions = {}
) {
  const ownRef = useRef<HTMLDivElement>(null);
  const frameRef = options.containerRef ?? ownRef;
  // 枠の幅（px）。測る前は null（広い枠が一瞬見えないよう、場所だけ取って隠しておく）
  const [widthPx, setWidthPx] = useState<number | null>(null);

  // 列の幅の合計に、列以外の幅（枠線・縦のスクロールバー）を足した幅を枠に付ける
  const measure = useCallback(
    (api: GridApi) => {
      const frame = frameRef.current;
      if (api.isDestroyed() || !frame || frame.clientWidth === 0) return;
      const widthOf = (selector: string) =>
        frame.querySelector<HTMLElement>(selector)?.clientWidth ?? 0;
      const center = widthOf('.ag-center-cols-viewport');
      if (center === 0) return;
      const columnsPx = (api.getAllDisplayedColumns() ?? []).reduce(
        (sum, column) => sum + column.getActualWidth(),
        0
      );
      const pinnedPx = [
        ...api.getDisplayedLeftColumns(),
        ...api.getDisplayedRightColumns(),
      ].reduce((sum, column) => sum + column.getActualWidth(), 0);
      const chromePx = Math.max(0, frame.clientWidth - center - pinnedPx);
      const next = Math.ceil(columnsPx + chromePx);
      setWidthPx((prev) => (prev === next ? prev : next));
    },
    [frameRef]
  );

  // useGridColumnState の onGridReady に渡す（列の状態を復元した後に呼ばれる）
  const onGridReady = useCallback(
    (event: GridReadyEvent) => {
      const { api } = event;
      let timer: ReturnType<typeof setTimeout> | undefined;
      // 最初の自動調整が済むまでは、列の幅が決まっていないため測らない
      let isSized = false;
      // 隠れている間（閉じた欄 ExpandArea の中など）は列の幅を測れないため、見えたときに自動調整する
      let isWaitingVisible = false;
      const finishAutoSize = () => {
        isSized = true;
        measure(api);
      };
      const remeasure = () => {
        if (isSized) measure(api);
      };
      // 続けて起きるイベントを1回にまとめ、描画の後に自動調整する（反映は columnResized で受ける）
      const scheduleAutoSize = () => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (api.isDestroyed()) return;
          isWaitingVisible = !frameRef.current?.clientWidth;
          if (isWaitingVisible) return;
          api.autoSizeAllColumns(false);
          setTimeout(finishAutoSize, AUTO_SIZE_EVENT_WAIT_MS);
        }, 0);
      };
      api.addEventListener('firstDataRendered', scheduleAutoSize);
      // 行を最初から渡す表は、onGridReady の前に最初の行の描画が済んでいることがある。
      // 行が無い表も、見出しの幅で枠を決める（隠したままにしない）
      scheduleAutoSize();
      // 列の定義を作り直したとき（期間・表示単位の切替など）は、幅が列定義に戻るため合わせ直す
      api.addEventListener('newColumnsLoaded', scheduleAutoSize);
      api.addEventListener('columnResized', (e: ColumnResizedEvent) => {
        if (!e.finished) return;
        if (e.source === 'autosizeColumns') finishAutoSize();
        else remeasure();
      });
      api.addEventListener('displayedColumnsChanged', remeasure);
      // カードを開いたとき・縦のスクロールバーが出入りしたとき（高さの変化）
      api.addEventListener('gridSizeChanged', () => {
        if (isWaitingVisible) scheduleAutoSize();
        else remeasure();
      });
    },
    [measure, frameRef]
  );

  // JS で決める値のため inline style
  const frameStyle: CSSProperties = {
    width: widthPx ?? '100%',
    visibility: widthPx === null ? 'hidden' : undefined,
  };

  return {
    onGridReady,
    frameStyle,
    // 枠の div に広げて渡す（ref と style をまとめたもの）
    frameProps: { ref: frameRef, style: frameStyle },
  };
}
