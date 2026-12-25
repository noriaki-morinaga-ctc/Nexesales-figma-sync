// 詳細画面の明細の表の高さ（UI/UX分科会 第4回 決定20〜22。UX-274 → 05「画面いっぱいのグリッド」・02 §7）。
// ・高さは行の数に合わせ、表の下に空きを作らない（最小は3行分。0行から足していく明細に備える）。
// ・画面の途中の表は maxHeight に「カード全体が画面に収まる高さ」＝ viewportGridHeight(〇〇_GRID_OFFSET_REM) を渡す。
// ・画面のいちばん下の表は maxHeight を省く。上限は「スクロールする領域のいちばん下までスクロールしたとき、列名の行が
//   領域の上端に来る高さ」（表の下にある余白・ボタンの列の高さを画面で測って求める）。いちばん下までスクロールすると、
//   カードの見出し・表の上のボタンは画面の外へ出て、列名の行が画面の上に来る（決定21）。
// ・タブで切り替える表は、atLeastRows にほかのタブの行の数を渡し、行の多いタブに合わせて切り替えても高さを変えない。
// ・画面の途中の表（resizeLabel を渡す）は下端につまみ（ResizeHandle）を付け、ドラッグした後はその高さで止める（行を足しても変えない。
//   画面を開き直すと行の数に合わせた高さに戻る）。いちばん下の表・集計表には付けない（決定20）。
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
  type ReactNode,
} from 'react';
import type { AgGridEvent } from 'ag-grid-community';
import {
  ResizeHandle,
  useResizableHeight,
} from '@/components/ui/resizable-panel';
import { useFitGridHeightToRows } from './useFitGridHeightToRows';
import { viewportGridHeight } from './gridHeight';

// いちばん下の表の上限を測る前に使う上限（rem。アプリのヘッダー・画面の下のボタンの列・カードの下の余白の目安）
const BOTTOM_GRID_FALLBACK_OFFSET_REM = 9.5;

// つまみでドラッグできる高さの下限・上限（px）
const RESIZE_MIN_PX = 120;
const RESIZE_MAX_PX = 2000;

// いちばん近い縦にスクロールする入れ物
const scrollParentOf = (el: HTMLElement): HTMLElement | null => {
  let p = el.parentElement;
  while (p) {
    if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
    p = p.parentElement;
  }
  return null;
};

// いちばん下の表の上限（px）を測る。表の下にある高さ（余白・ボタンの列・下ペインの分の余白）は、
// 中身がスクロールする領域より高いときだけ正しく測れるため、測れたときの値を覚えておく
function useBottomGridMaxHeight(
  enabled: boolean,
  containerRef: RefObject<HTMLDivElement>
) {
  const [maxPx, setMaxPx] = useState<number | null>(null);
  const belowRef = useRef<number | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const observedRef = useRef<HTMLElement | null>(null);

  const recompute = useCallback(() => {
    const box = containerRef.current;
    const scroller = box ? scrollParentOf(box) : null;
    if (!box || !scroller) return;
    const boxRect = box.getBoundingClientRect();
    const scrollerTop = scroller.getBoundingClientRect().top;
    const boxBottom =
      boxRect.bottom - scrollerTop + scroller.scrollTop - scroller.clientTop;
    if (scroller.scrollHeight > scroller.clientHeight + 1) {
      belowRef.current = scroller.scrollHeight - boxBottom;
    }
    if (belowRef.current === null) return;
    const next = Math.ceil(scroller.clientHeight - belowRef.current);
    setMaxPx((prev) => (prev === next ? prev : next));
  }, [containerRef]);

  // 表の入れ物・スクロールする入れ物の大きさが変わったら（下ペインの開閉・ウィンドウの大きさ）測り直す
  const track = useCallback(() => {
    if (!enabled) return;
    recompute();
    const box = containerRef.current;
    const scroller = box ? scrollParentOf(box) : null;
    if (!box || !scroller || observedRef.current === box) return;
    observerRef.current?.disconnect();
    observerRef.current = new ResizeObserver(recompute);
    observerRef.current.observe(box);
    observerRef.current.observe(scroller);
    observedRef.current = box;
  }, [enabled, recompute, containerRef]);

  useEffect(
    () => () => {
      observerRef.current?.disconnect();
      observedRef.current = null;
    },
    []
  );

  const css =
    maxPx === null
      ? viewportGridHeight(BOTTOM_GRID_FALLBACK_OFFSET_REM)
      : `${maxPx}px`;
  return { css, track };
}

interface DetailGridHeightOptions {
  // 表の行の数（測る前の高さの見積もり）
  rowCount: number;
  // 高さの上限（CSS の長さ。画面の途中の表は viewportGridHeight(X)）。省くと画面のいちばん下の表として上限を測る
  maxHeight?: string;
  // 少なくともこの行数の高さにする（タブで切り替える表の、ほかのタブの行の数）
  atLeastRows?: number;
  // 渡すと下端につまみを付け、ドラッグで高さを変えられるようにする（画面の途中の明細の表）。つまみの読み上げ名
  //（例：「追加口明細の高さを変更」）
  resizeLabel?: string;
}

export function useDetailGridHeight({
  rowCount,
  maxHeight,
  atLeastRows,
  resizeLabel,
}: DetailGridHeightOptions) {
  const resizable = resizeLabel !== undefined;
  const containerRef = useRef<HTMLDivElement>(null);
  const bottom = useBottomGridMaxHeight(maxHeight === undefined, containerRef);
  const fit = useFitGridHeightToRows({
    rowCount,
    maxHeightCss: maxHeight ?? bottom.css,
    atLeastRows,
    containerRef,
  });
  const resize = useResizableHeight({
    minHeight: RESIZE_MIN_PX,
    maxHeight: RESIZE_MAX_PX,
  });
  const isResized = resizable && resize.isResized;
  // グリッドの入れ物の高さ（JS で決める値のため inline style）
  const containerStyle: CSSProperties = isResized
    ? { height: resize.height }
    : fit.containerStyle;
  // 表のすぐ下に置くつまみ（resizable のときだけ）。ドラッグを始めたら、そのときの表の高さから変える
  const resizeHandle: ReactNode = resizable ? (
    <div className="relative h-2">
      <ResizeHandle
        ariaLabel={resizeLabel}
        onMouseDown={(e) =>
          resize.handleMouseDown(e, containerRef.current?.offsetHeight)
        }
      />
    </div>
  ) : null;
  const { track } = bottom;
  const { onModelUpdated, onGridSizeChanged } = fit.gridProps;
  // <AgGridReact> に広げて渡す（行の数・表の大きさが変わったら測り直す）
  const gridProps = {
    onModelUpdated: (e: AgGridEvent) => {
      onModelUpdated(e);
      track();
    },
    onGridSizeChanged: (e: AgGridEvent) => {
      onGridSizeChanged(e);
      track();
    },
  };
  return {
    // グリッドの入れ物（余白を付けない div）に付ける。containerProps は ref と style をまとめたもの
    containerRef,
    containerStyle,
    containerProps: { ref: containerRef, style: containerStyle },
    gridProps,
    resizeHandle,
  };
}
