// 集計表（年間集計・拡売費集計）の項目のセル（行を結合したセル）を、絞り込んだ後の行に合わせる。
// ・結合する行の数は、表示している（開閉・絞り込みの後に残った）項目の中の行の数にする（絞り込み前の数のままだと、
//   結合したセルが下の項目の行に重なり、項目名の2行目以降が下の行に隠れる）。数が変わった項目の先頭の行だけ作り直す
//   （行の id に結合の数を入れて作り直させると、開閉のたびに先頭の行が「加わった行」として現れ直して点滅するため。UX-250）。
// ・項目名が結合したセルに収まらないとき（例：サブ項目で「計画／実績」だけに絞り、2行の項目名が1行に
//   なったとき）は、その項目の先頭の行だけを項目名が収まる高さにする（AG Grid 公式 getRowHeight・resetRowHeights）。
// Figma 計画詳細(NET) #20・UI/UX UX-249（→ 02 §7「集計表の項目と計画／実績の行」）
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import type {
  AgGridEvent,
  GridApi,
  IRowNode,
  RowHeightParams,
  RowSpanParams,
} from 'ag-grid-community';

interface AggSpanRow {
  groupName?: string;
  isFirstInGroup?: boolean;
  groupRowSpan?: number;
}

// 項目名の下の余白（px。1rem = 12.8px で 0.375rem）。上の余白は項目のセルの中身の pt-2.5
const ITEM_BOTTOM_GAP_PX = 0.375 * 12.8;

/** 項目名の高さを知らせる関数（セル描画部品から呼ぶ） */
export type ReportAggItemHeight = (groupName: string, heightPx: number) => void;

export function useAggItemSpanFit() {
  // 項目ごとの、表示している行の数（数える前は null＝groupRowSpan を使う）
  const spanByGroupRef = useRef<Map<string, number> | null>(null);
  // 項目ごとの、項目名（セルの中身）の高さ（px）
  const itemHeightRef = useRef(new Map<string, number>());
  const apiRef = useRef<GridApi | null>(null);
  const frameRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (frameRef.current != null) cancelAnimationFrame(frameRef.current);
    },
    []
  );

  // 表示している行を項目ごとに数え、数が変わった項目の先頭の行を返す
  const recountSpans = useCallback((api: GridApi) => {
    const next = new Map<string, number>();
    api.forEachNodeAfterFilter((node) => {
      const g = (node.data as AggSpanRow | undefined)?.groupName ?? '';
      next.set(g, (next.get(g) ?? 0) + 1);
    });
    const prev = spanByGroupRef.current;
    spanByGroupRef.current = next;
    const changedFirstRows: IRowNode[] = [];
    api.forEachNodeAfterFilter((node) => {
      const data = node.data as AggSpanRow | undefined;
      if (!data?.isFirstInGroup) return;
      const g = data.groupName ?? '';
      const before = prev?.get(g) ?? data.groupRowSpan ?? 1;
      if (before !== next.get(g)) changedFirstRows.push(node);
    });
    return changedFirstRows;
  }, []);

  const spanOf = useCallback((data: AggSpanRow | undefined) => {
    if (!data?.isFirstInGroup) return 1;
    const counted = spanByGroupRef.current?.get(data.groupName ?? '');
    return counted ?? data.groupRowSpan ?? 1;
  }, []);

  // 行の高さを測り直す（項目名の高さの知らせが続けて来ても1回にまとめる）
  const scheduleResetRowHeights = useCallback(() => {
    if (frameRef.current != null) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      const api = apiRef.current;
      if (api && !api.isDestroyed()) api.resetRowHeights();
    });
  }, []);

  /** 結合する行の数（列定義の rowSpan に渡す） */
  const rowSpan = useCallback(
    (params: RowSpanParams) => spanOf(params.data as AggSpanRow | undefined),
    [spanOf]
  );

  /** 項目名が結合したセルに収まらない項目の先頭の行だけ高くする（グリッドの getRowHeight に渡す） */
  const getRowHeight = useCallback(
    (params: RowHeightParams) => {
      const data = params.data as AggSpanRow | undefined;
      if (!data?.isFirstInGroup) return undefined;
      const need = itemHeightRef.current.get(data.groupName ?? '');
      if (need == null) return undefined;
      const base = params.api.getSizesForCurrentTheme().rowHeight;
      // 結合した行のうち先頭以外の行は普通の高さのため、足りない分を先頭の行に足す
      const extra = need + ITEM_BOTTOM_GAP_PX - spanOf(data) * base;
      return extra > 0 ? Math.ceil(base + extra) : undefined;
    },
    [spanOf]
  );

  /** 項目名の高さを知らせる（変わったときだけ行の高さを測り直す） */
  const reportItemHeight = useCallback<ReportAggItemHeight>(
    (groupName, heightPx) => {
      const prev = itemHeightRef.current.get(groupName);
      if (prev != null && Math.abs(prev - heightPx) < 1) return;
      itemHeightRef.current.set(groupName, heightPx);
      scheduleResetRowHeights();
    },
    [scheduleResetRowHeights]
  );

  // 開閉・絞り込みのたびに数え直し、数が変わった項目の先頭の行だけ作り直して行の高さを測り直す
  // （AG Grid の rowSpan はセルを作るときにしか見ないため redrawRows で作り直す）
  const handleModelUpdated = useCallback(
    (event: AgGridEvent) => {
      apiRef.current = event.api;
      const changed = recountSpans(event.api);
      if (changed.length === 0) return;
      event.api.redrawRows({ rowNodes: changed });
      scheduleResetRowHeights();
    },
    [recountSpans, scheduleResetRowHeights]
  );

  return useMemo(
    () => ({
      rowSpan,
      getRowHeight,
      reportItemHeight,
      handleModelUpdated,
    }),
    [rowSpan, getRowHeight, reportItemHeight, handleModelUpdated]
  );
}

/**
 * 項目のセルの中身の高さを測って知らせる（セル描画部品の中で呼ぶ。列の幅が変わって折り返しが変わったときも知らせる）。
 * 項目の先頭の行でないセル（中身を描かないセル）では groupName を渡さない。
 */
export function useReportAggItemHeight(
  ref: RefObject<HTMLElement | null>,
  groupName: string | undefined,
  report: ReportAggItemHeight | undefined
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || groupName == null || !report) return;
    // 中身の要素はセルの高さまで伸びることがあるため、要素の高さではなく「中身の上端から子要素の下端まで」を測る
    //（セルの高さで測ると、行を高くするたびに高く測れて行が伸び続ける）
    const send = () => {
      const top = el.getBoundingClientRect().top;
      const bottom = Math.max(
        top,
        ...[...el.children].map((c) => c.getBoundingClientRect().bottom)
      );
      report(groupName, bottom - top);
    };
    send();
    const observer = new ResizeObserver(send);
    observer.observe(el);
    [...el.children].forEach((c) => observer.observe(c));
    return () => observer.disconnect();
  }, [ref, groupName, report]);
}
