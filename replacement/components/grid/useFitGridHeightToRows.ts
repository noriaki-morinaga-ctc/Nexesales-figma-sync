// 表の高さを行の数に合わせ、上限の行数を超えたら上限の行数の高さで止めて、表の中を縦にスクロールさせる
// （UI/UX分科会 第3回 決定10・UI/UX UX-193 → 02 §7「集計表の幅と高さ」）。
// 公式の domLayout="autoHeight" は行をすべて描いて高さの上限を持てないため、普段の作り（domLayout="normal"）のまま、
// 行以外の高さ（見出し・件数表示・横スクロールバー＝入れ物の高さ − 明細の表示域の高さ）に
// 「行の高さ × 見せる行の数」を足した高さを、グリッドの入れ物に付ける（JS で決める値のため inline style）。
// 行の数・絞り込み・表の大きさが変わるたびと、明細の表示域の高さが変わったとき（列の幅を合わせた後に横スクロールバーが出るなど）に測り直す。
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import type { AgGridEvent, GridApi } from 'ag-grid-community';

// 見せる行の数の上限（これを超えたら表の中で縦にスクロールする）
const DEFAULT_MAX_ROWS = 10;
// 見せる行の数の下限（行が無いときの「表示する行がありません」が読める高さ）
const DEFAULT_MIN_ROWS = 3;
// 測る前の高さの見積もり（rem）：行以外の高さ（見出し 1.75＋件数表示など）と、共通テーマの行の高さ（→ gridCommon）
const INITIAL_CHROME_REM = 5;
const ROW_HEIGHT_REM = 2.25;

interface FitGridHeightToRowsOptions {
  // 表の行の数（測る前の高さの見積もりに使う。測った後はグリッドに表示している行の数で決める）
  rowCount: number;
  // 見せる行の数の上限（既定 10）
  maxRows?: number;
  // 見せる行の数の下限（既定 3）
  minRows?: number;
  // 高さの上限（px）。行が多くてもこの高さで止め、表の中で縦にスクロールする（行を開くと行が増える集計表など。
  // 指定しないときは maxRows で止める → 02 §7「集計表の幅と高さ」・UI/UX UX-242）
  maxHeight?: number;
  // 高さの上限（CSS の長さ。viewportGridHeight(X) など画面の縦幅で決まる値）。指定すると maxRows の既定は上限なしになる
  //（詳細画面の明細の表 → useDetailGridHeight。UI/UX分科会 第4回 決定22）
  maxHeightCss?: string;
  // 少なくともこの行数の高さにする（タブで切り替える表で、行の多いタブに合わせて切り替えても高さを変えないため）
  atLeastRows?: number;
  // グリッドの入れ物の ref（呼ぶ側でも使うときに渡す。省くとこのフックで作る）
  containerRef?: RefObject<HTMLDivElement>;
}

export function useFitGridHeightToRows({
  rowCount,
  maxHeightCss,
  maxRows = maxHeightCss === undefined
    ? DEFAULT_MAX_ROWS
    : Number.POSITIVE_INFINITY,
  minRows = DEFAULT_MIN_ROWS,
  maxHeight,
  atLeastRows = 0,
  containerRef: givenContainerRef,
}: FitGridHeightToRowsOptions) {
  // グリッドの入れ物（余白を付けない div に付ける）
  const ownContainerRef = useRef<HTMLDivElement>(null);
  const containerRef = givenContainerRef ?? ownContainerRef;
  // 測った高さ（px）。測る前は null
  const [heightPx, setHeightPx] = useState<number | null>(null);
  // 下限（minRows 行分）の高さ（px）。上限（maxHeightCss）が画面の縦幅で下限より低くなっても、この高さは保つ
  const [floorPx, setFloorPx] = useState<number | null>(null);

  const clampRows = useCallback(
    (count: number) => Math.min(Math.max(count, minRows, atLeastRows), maxRows),
    [maxRows, minRows, atLeastRows]
  );

  // 明細の表示域の高さの変化を見張る（横スクロールバーが後から出たときなど）。
  // 表の中の要素は ResizeObserver が知らせないことがあるため、横スクロールバーの入れ物の属性
  //（AG Grid が出し入れのときに書き換える class・style）の変化を MutationObserver で見張る
  const observerRef = useRef<MutationObserver | null>(null);
  // 見張っている表示域（後片付けで消し、次のイベントで見張り直す。開発時の StrictMode では、
  // 表の最初のイベントで見張りを始めた直後に後片付けが一度走るため）
  const observedRef = useRef<HTMLElement | null>(null);
  useEffect(
    () => () => {
      observerRef.current?.disconnect();
      observedRef.current = null;
    },
    []
  );

  const measure = useCallback(
    (api: GridApi) => {
      const box = containerRef.current;
      const viewport = box?.querySelector<HTMLElement>('.ag-body-viewport');
      if (!box || !viewport || box.clientHeight === 0 || api.isDestroyed())
        return;
      const rowPx = api.getSizesForCurrentTheme().rowHeight;
      const chromePx = box.clientHeight - viewport.clientHeight;
      // 見せる行の高さを足す（行ごとに高さが違う表＝項目名が収まらない行を高くした集計表 UX-249 もあるため、
      // 表示している行の実際の高さで足す。行が下限より少ないときは共通の行の高さで埋める）
      const shown = clampRows(api.getDisplayedRowCount());
      let rowsPx = 0;
      for (let i = 0; i < shown; i++) {
        rowsPx += api.getDisplayedRowAtIndex(i)?.rowHeight ?? rowPx;
      }
      const fitted = Math.ceil(chromePx + rowsPx);
      const next =
        maxHeight === undefined ? fitted : Math.min(fitted, maxHeight);
      setHeightPx((prev) => (prev === next ? prev : next));
      const floor = Math.ceil(chromePx + rowPx * minRows);
      setFloorPx((prev) => (prev === floor ? prev : floor));
    },
    [clampRows, maxHeight, containerRef, minRows]
  );

  // 最新のグリッドの API。グリッドが作り直されたときは、新しい表示域を見張り直す
  //（消えた表の要素を見張り続けると、横スクロールバーが後から出ても測り直せない）
  const apiRef = useRef<GridApi | null>(null);
  const fit = useCallback(
    (event: AgGridEvent) => {
      if (apiRef.current !== event.api) {
        // 列の幅が変わって横スクロールバーが出た・消えたときも測り直す（列の幅の保存などが onColumnResized を
        // 使うため、props ではなく公式の addEventListener で聞く）
        const api = event.api;
        api.addEventListener('columnResized', () => measure(api));
        api.addEventListener('displayedColumnsChanged', () => measure(api));
      }
      apiRef.current = event.api;
      measure(event.api);
      const viewport =
        containerRef.current?.querySelector<HTMLElement>('.ag-body-viewport');
      if (!viewport || observedRef.current === viewport) return;
      observerRef.current?.disconnect();
      observerRef.current = new MutationObserver(() => {
        if (apiRef.current) measure(apiRef.current);
      });
      // 横スクロールバーが後から出たとき（列の幅を合わせた後など）も測り直す
      const hScroll = containerRef.current?.querySelector<HTMLElement>(
        '.ag-body-horizontal-scroll'
      );
      if (hScroll) {
        observerRef.current.observe(hScroll, {
          attributes: true,
          attributeFilter: ['class', 'style'],
        });
      }
      // 下端のステータスバー（件数の表示）が後から描かれたときも測り直す
      const statusBar =
        containerRef.current?.querySelector<HTMLElement>('.ag-status-bar');
      if (statusBar) {
        observerRef.current.observe(statusBar, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['class', 'style'],
        });
      }
      observedRef.current = viewport;
    },
    [measure, containerRef]
  );

  const estimate = `${INITIAL_CHROME_REM + ROW_HEIGHT_REM * clampRows(rowCount)}rem`;
  const fitted = heightPx === null ? estimate : `${heightPx}px`;
  const containerStyle: CSSProperties = {
    height:
      maxHeightCss !== undefined
        ? // 画面が低くて上限が下限（minRows 行分）より低くなっても、下限の高さは保つ
          `max(${floorPx === null ? `${INITIAL_CHROME_REM + ROW_HEIGHT_REM * minRows}rem` : `${floorPx}px`}, min(${fitted}, ${maxHeightCss}))`
        : (heightPx ??
          (maxHeight === undefined
            ? estimate
            : `min(${estimate}, ${maxHeight}px)`)),
  };

  return {
    containerRef,
    containerStyle,
    // 入れ物の div に広げて渡す（ref と style をまとめたもの）
    containerProps: { ref: containerRef, style: containerStyle },
    // <AgGridReact> に広げて渡す（行の数・絞り込みの変化＝onModelUpdated、表の大きさの変化＝onGridSizeChanged）
    gridProps: { onModelUpdated: fit, onGridSizeChanged: fit },
  };
}
