// 支払詳細の支払情報エリアの先頭（支払回数の行 PaymentRoundBar）を画面の上へ送る。
// 支払回数追加（引用）の「引用」で新しい支払回を作ったあと、増えた回と支払情報が見えるようにする
//（Figma 支払詳細(追加口請求書有) #70・UI/UX UX-155）。支払詳細4画面で共通。

// 支払情報エリアの先頭の目印（PaymentRoundBar の行に付ける）
export const PAYMENT_INFO_TOP_ATTR = 'data-payment-info-top';

export function scrollToPaymentInfo(): void {
  // 回の切替・下ペインを閉じたあとの描画が済む次の次のフレームで動かす
  window.requestAnimationFrame(() =>
    window.requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(
        `[${PAYMENT_INFO_TOP_ATTR}]`
      );
      if (!el) return;
      // 画面内のスクロール領域（いちばん近い縦にスクロールする親）だけを動かす。
      // scrollIntoView は外側のページまでスクロールし、グローバルメニューが画面の上へ押し出されるため使わない
      let scroller: HTMLElement | null = el.parentElement;
      while (scroller) {
        const { overflowY } = window.getComputedStyle(scroller);
        if (
          (overflowY === 'auto' || overflowY === 'scroll') &&
          scroller.scrollHeight > scroller.clientHeight
        ) {
          break;
        }
        scroller = scroller.parentElement;
      }
      if (!scroller) return;
      const delta =
        el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      scroller.scrollBy({ top: delta, behavior: 'smooth' });
    })
  );
}
