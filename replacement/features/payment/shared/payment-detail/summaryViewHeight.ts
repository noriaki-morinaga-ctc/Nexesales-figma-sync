// 支払情報サマリの「詳細」と「分割（IN）」「振替（IN）」で、カードの中の高さをそろえる。
// 「詳細」の表の高さを測っておき、分割（IN）・振替（IN）はその高さに固定して、表を残りの高さいっぱいに広げる
// （切り替えてもカードの大きさが変わらない。行が多いときは表の中で縦にスクロールする）。
// 支払詳細(追加口請求書有)・(追加口請求書無)・(紐付けなし)・(自販機) で共通（UI/UX UX-202）。
import { createContext, useCallback, useEffect, useRef, useState } from 'react';

// 分割（IN）・振替（IN）の入れ物に高さが決まっているか（FromOtherDeptList が表を残りの高さいっぱいに広げるかを決める）
export const SummaryInFillContext = createContext(false);

export function useSummaryDetailHeight() {
  // 測った「詳細」の高さ（rem。1rem = 12.8px → 01 ルートフォントサイズ設定）。測る前は undefined
  const [heightRem, setHeightRem] = useState<string | undefined>(undefined);
  const observerRef = useRef<ResizeObserver | null>(null);
  useEffect(() => () => observerRef.current?.disconnect(), []);

  // 「詳細」の入れ物に付ける ref。カードを閉じている間（高さ 0）は測った値を残す
  const detailRef = useCallback((el: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!el) return;
    const measure = () => {
      const px = el.getBoundingClientRect().height;
      if (px > 0) setHeightRem(`${px / 12.8}rem`);
    };
    measure();
    observerRef.current = new ResizeObserver(measure);
    observerRef.current.observe(el);
  }, []);

  return { detailRef, heightRem };
}
