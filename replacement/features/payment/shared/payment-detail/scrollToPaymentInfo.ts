// 支払詳細の支払情報エリアの先頭（支払回数の行 PaymentRoundBar）を画面の上へ送る。
// 支払引用追加の「引用」で新しい支払回を作ったあと、増えた回と支払情報が見えるようにする
//（Figma 支払詳細(追加口請求書有) #70・UI/UX UX-155）。支払詳細4画面で共通。

// 支払情報エリアの先頭の目印（PaymentRoundBar の行に付ける）
export const PAYMENT_INFO_TOP_ATTR = 'data-payment-info-top';

export function scrollToPaymentInfo(): void {
  // 回の切替・下ペインを閉じたあとの描画が済む次の次のフレームで動かす
  window.requestAnimationFrame(() =>
    window.requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(`[${PAYMENT_INFO_TOP_ATTR}]`)
        ?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    })
  );
}
