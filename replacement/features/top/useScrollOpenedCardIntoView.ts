import { useEffect, type RefObject } from 'react';

// 開く動き（animationend）が来なかったときに、待つのをやめて次へ進むまでの時間（ms）。
// 開く動き（0.5 秒。globals.css の --open-motion-duration）より長くする
const ANIMATION_FALLBACK_MS = 700;
// 押したものの位置と一覧の高さが、何フレーム続けて変わらなければ「止まった」とみなすか
const STABLE_FRAMES = 4;
// 止まるのを待つ上限（ms）。ほかのカードが閉じる動きなどが続いても、ここで打ち切る
const MAX_STABLE_WAIT_MS = 1000;
// scrollend が来なかったときに、スクロールが終わったとみなすまでの時間（ms）
const SCROLL_END_FALLBACK_MS = 700;
// 一番上とのずれを許す幅（px）
const TOLERANCE_PX = 0.5;

// 開いたカードをどこに合わせるか
// frame-top：押したものの上端を一覧の枠の上端に合わせる（お知らせ）
// screen-top：押したものの上端を画面の表示領域の最上部に合わせる（今は使っていない）
// screen-bottom：開いたものの下端が画面の表示領域から見切れるときだけ、下端を画面の表示領域の下端に合わせる
//   （ToDo 一覧のカード・完了済）。下端がすでに見えているときは動かさない。
//   開いたものが画面より高いときは、押したものの上端（完了済は見出し）が画面の表示領域の最上部に残る位置までにする
// screen-top・screen-bottom は、一覧の枠の中に加えて、外側の表示領域（スクロールできる親の要素）もスクロールする
export type ScrollAlign = 'frame-top' | 'screen-top' | 'screen-bottom';

// 一覧の枠の外側にある、縦にスクロールできる親の要素（内側から外側の順）。
// 文書全体のスクロール（html）も含める
const outerScrollables = (el: HTMLElement) => {
  const result: HTMLElement[] = [];
  for (let e = el.parentElement; e; e = e.parentElement) {
    if (
      e === document.scrollingElement ||
      /(auto|scroll)/.test(getComputedStyle(e).overflowY)
    ) {
      result.push(e);
    }
  }
  return result;
};

// スクロールする要素の、画面に見えている範囲（上端・下端、px）
const visibleRange = (el: HTMLElement) => {
  if (el === document.scrollingElement) {
    return { top: 0, bottom: window.innerHeight };
  }
  const rect = el.getBoundingClientRect();
  return { top: rect.top, bottom: rect.top + el.clientHeight };
};

// 一覧の枠ごとの最新の依頼番号。新しく押されたら、前の依頼の続きの動きは止める
const latestRequest = new WeakMap<HTMLElement, number>();

// カード（Accordion の項目）を開いたら、押したカード（完了済のまとまりは見出し）が
// 一覧の枠の一番上に来る位置まで、一覧の枠の中だけをスクロールする（alignTo が frame-top のとき）。
// ・開く動きが終わり、ほかのカードが閉じる動きなども含めて位置が止まってから動かす。
// ・スクロールが終わったらもう一度測り、ずれていれば直す。
// ・すでに一番上にあるときは動かさない。一覧の下の端でそれ以上スクロールできないときは、できるところまで動かす。
// ・alignTo が screen-top のときは、一覧の枠の中に続けて外側の表示領域もスクロールし、
//   押したものを画面の表示領域の最上部（ヘッダーの直下）まで上げる。外側がスクロールできない画面の大きさでは、
//   一覧の枠の一番上までになる。
// ・alignTo が screen-bottom のときは、同じように、開いたものの下端が画面の表示領域から見切れるときだけ、
//   下端が画面の表示領域の下端に来る位置までスクロールする（ToDo 一覧のカード・完了済）。
//   下端がすでに見えているときは動かさない。開いたものが画面より高いときは、押したものの上端（完了済は見出し）が
//   画面の表示領域の最上部に来る位置で止め、上端を画面の上へ隠さない。
// カードの要素には data-card-value（Accordion の value と同じ値）を付けておく。
export function useScrollOpenedCardIntoView(
  containerRef: RefObject<HTMLElement | null>,
  openedValue: string,
  alignTo: ScrollAlign = 'frame-top'
) {
  useEffect(() => {
    const container = containerRef.current;
    if (!openedValue || !container) return;
    const card = container.querySelector<HTMLElement>(
      `[data-card-value="${CSS.escape(openedValue)}"]`
    );
    if (!card) return;
    const content = card.querySelector<HTMLElement>(
      '[data-slot="accordion-content"]'
    );

    const request = (latestRequest.get(container) ?? 0) + 1;
    latestRequest.set(container, request);
    let isCancelled = false;
    let rafId = 0;
    let timerId = 0;
    const isActive = () =>
      !isCancelled && latestRequest.get(container) === request;

    // 押したものの上端と、一覧の枠の上端との差（px）
    const topGap = () =>
      card.getBoundingClientRect().top - container.getBoundingClientRect().top;
    // スクロールする要素（一覧の枠、screen-top・screen-bottom は外側の表示領域も）
    const scrollers =
      alignTo === 'frame-top'
        ? [container]
        : [container, ...outerScrollables(container)];
    // 合わせる位置までスクロールし、動かした要素を返す（動かす必要が無い・動かせないときは空）。
    // 内側の要素から順に、動かせる分だけ動かし、残りを外側の要素で動かす
    const scrollToTarget = (behavior: ScrollBehavior) => {
      const rect = card.getBoundingClientRect();
      // 内側の要素のスクロールで、押したものが上へ動く見込みの量（px）
      let shifted = 0;
      const moved: HTMLElement[] = [];
      const ranges = scrollers.map(visibleRange);
      for (const [i, el] of scrollers.entries()) {
        const range = ranges[i];
        // 押したものの上端を、見えている範囲の上端に合わせるまでの量
        const toTop = rect.top - shifted - range.top;
        // screen-bottom は、下端を見えている範囲の下端に合わせるまでの量（下端が見えているときは動かさない）。
        // 押したものの上端が上へ隠れないよう、その要素と外側の要素のどちらにも見えている範囲の上端までにとどめる
        const visibleTopLimit = Math.max(...ranges.slice(i).map((r) => r.top));
        const gap =
          alignTo === 'screen-bottom'
            ? Math.max(
                Math.min(
                  rect.bottom - shifted - range.bottom,
                  rect.top - shifted - visibleTopLimit
                ),
                0
              )
            : toTop;
        const maxScrollTop = el.scrollHeight - el.clientHeight;
        const amount = Math.min(
          Math.max(gap, -el.scrollTop),
          maxScrollTop - el.scrollTop
        );
        if (Math.abs(amount) <= TOLERANCE_PX) continue;
        el.scrollBy({ top: amount, behavior });
        shifted += amount;
        moved.push(el);
      }
      return moved;
    };

    // 3. 動かしたすべての要素のスクロールが終わったらもう一度測り、ずれていれば直す。
    //    内側の要素だけ終わった時点で測ると、外側の要素がまだ動いている途中の位置で直してしまい、行き過ぎることがある
    // scrollend を受ける相手（文書全体のスクロールは document に届く）
    const scrollEndTarget = (el: HTMLElement): EventTarget =>
      el === document.scrollingElement ? document : el;
    let waiting = new Set<EventTarget>();
    const stopWaiting = () => {
      waiting.forEach((t) => t.removeEventListener('scrollend', onScrollEnd));
      waiting = new Set();
      window.clearTimeout(timerId);
    };
    const settle = () => {
      stopWaiting();
      if (isActive()) scrollToTarget('auto');
    };
    function onScrollEnd(e: Event) {
      if (!e.currentTarget) return;
      e.currentTarget.removeEventListener('scrollend', onScrollEnd);
      waiting.delete(e.currentTarget);
      if (waiting.size === 0) settle();
    }
    const align = () => {
      if (!isActive()) return;
      const moved = scrollToTarget('smooth');
      if (moved.length === 0) return;
      waiting = new Set(moved.map(scrollEndTarget));
      waiting.forEach((t) => t.addEventListener('scrollend', onScrollEnd));
      timerId = window.setTimeout(settle, SCROLL_END_FALLBACK_MS);
    };

    // 2. 押したものの位置と一覧の高さが止まるまで待つ（上限あり）
    const waitStable = () => {
      const startedAt = performance.now();
      let lastKey = '';
      let stableCount = 0;
      const step = () => {
        if (!isActive()) return;
        const rect = card.getBoundingClientRect();
        const key = `${Math.round(topGap())}:${Math.round(rect.height)}:${container.scrollHeight}`;
        stableCount = key === lastKey ? stableCount + 1 : 0;
        lastKey = key;
        if (
          stableCount >= STABLE_FRAMES ||
          performance.now() - startedAt > MAX_STABLE_WAIT_MS
        ) {
          align();
          return;
        }
        rafId = requestAnimationFrame(step);
      };
      rafId = requestAnimationFrame(step);
    };

    // 1. 開く動きが終わるのを待つ（子の要素の animationend は使わない）
    let isStarted = false;
    const start = () => {
      if (isStarted) return;
      isStarted = true;
      content?.removeEventListener('animationend', onAnimationEnd);
      window.clearTimeout(timerId);
      waitStable();
    };
    const onAnimationEnd = (e: AnimationEvent) => {
      if (e.target === content) start();
    };
    content?.addEventListener('animationend', onAnimationEnd);
    timerId = window.setTimeout(start, ANIMATION_FALLBACK_MS);

    return () => {
      isCancelled = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      content?.removeEventListener('animationend', onAnimationEnd);
      stopWaiting();
    };
  }, [containerRef, openedValue, alignTo]);
}
