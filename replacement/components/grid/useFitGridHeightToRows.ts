// 表の高さを行の数に合わせ、上限の行数を超えたら上限の行数の高さで止めて、表の中を縦にスクロールさせる
// （UI/UX分科会 第3回 決定10・UI/UX UX-193 → 02 §7「集計表の幅と高さ」）。
// 公式の domLayout="autoHeight" は行をすべて描いて高さの上限を持てないため、普段の作り（domLayout="normal"）のまま、
// 行以外の高さ（見出し・件数表示・横スクロールバー＝入れ物の高さ − 明細の表示域の高さ）に
// 「行の高さ × 見せる行の数」を足した高さを、グリッドの入れ物に付ける（JS で決める値のため inline style）。
// 行の数・絞り込み・表の大きさが変わるたびと、明細の表示域の高さが変わったとき（列の幅を合わせた後に横スクロールバーが出るなど）に測り直す。
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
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
}

export function useFitGridHeightToRows({
  rowCount,
  maxRows = DEFAULT_MAX_ROWS,
  minRows = DEFAULT_MIN_ROWS,
  maxHeight,
}: FitGridHeightToRowsOptions) {
  // グリッドの入れ物（余白を付けない div に付ける）
  const containerRef = useRef<HTMLDivElement>(null);
  // 測った高さ（px）。測る前は null
  const [heightPx, setHeightPx] = useState<number | null>(null);

  const clampRows = useCallback(
    (count: number) => Math.min(Math.max(count, minRows), maxRows),
    [maxRows, minRows]
  );

  // 明細の表示域の高さの変化を見張る（横スクロールバーが後から出たときなど）
  const observerRef = useRef<ResizeObserver | null>(null);
  useEffect(() => () => observerRef.current?.disconnect(), []);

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
    },
    [clampRows, maxHeight]
  );

  const fit = useCallback(
    (event: AgGridEvent) => {
      measure(event.api);
      const viewport =
        containerRef.current?.querySelector<HTMLElement>('.ag-body-viewport');
      if (viewport && !observerRef.current) {
        observerRef.current = new ResizeObserver(() => measure(event.api));
        observerRef.current.observe(viewport);
      }
    },
    [measure]
  );

  const estimate = `${INITIAL_CHROME_REM + ROW_HEIGHT_REM * clampRows(rowCount)}rem`;
  const containerStyle: CSSProperties = {
    height:
      heightPx ??
      (maxHeight === undefined ? estimate : `min(${estimate}, ${maxHeight}px)`),
  };

  return {
    containerRef,
    containerStyle,
    // <AgGridReact> に広げて渡す（行の数・絞り込みの変化＝onModelUpdated、表の大きさの変化＝onGridSizeChanged）
    gridProps: { onModelUpdated: fit, onGridSizeChanged: fit },
  };
}
