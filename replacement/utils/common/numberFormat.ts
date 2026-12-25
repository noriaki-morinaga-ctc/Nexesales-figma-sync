// 数値の表示の共通書式（UI/UX UX-160 → 02 §7「マイナスの表記」）。
// マイナスは「-」や括弧ではなく先頭に「▲」を付けて表示する（例：▲1,234・▲12.5%）。
// 色は表示側で赤（GRID_COLORS.overText #b91c1c）にする。グリッドは列の既定の cellClassRules
// 'cell-negative'（isNegativeDisplay）で自動で赤になる。
// 入力中の値・保持する値（再計算・保存に使う値）は「-」のまま。表示だけを替える。

// マイナスの印
export const NEGATIVE_MARK = '▲';

// 数値を表示用の文字にする。マイナスは先頭に ▲、絶対値を toLocaleString（ja-JP）で整形する。
// options は Intl.NumberFormat の指定（桁数・桁区切りなど。toLocaleString と同じ）。
// 四捨五入で 0 になる小さいマイナス（-0.4 を整数で出すなど）には ▲ を付けない。
export function formatSignedNumber(
  value: number,
  options?: Intl.NumberFormatOptions
): string {
  const text = Math.abs(value).toLocaleString('ja-JP', options);
  return value < 0 && /[1-9]/.test(text) ? `${NEGATIVE_MARK}${text}` : text;
}

// すでに文字にした数値（"-1,234"・"-12.5%"・"¥-100"・"−3"）の先頭のマイナスを ▲ に替える。
// 値が無い印の「-」だけの文字や、数字の続かない「-」は替えない。
// 四捨五入で 0 になった「-0」「-0.00%」は ▲ を付けず「-」も外す。
export function toNegativeMark(text: string): string {
  if (/^\s*[¥￥]?[-−]\s*[0.,]+%?$/.test(text)) return text.replace(/[-−]/, '');
  return text.replace(/^(\s*[¥￥]?)[-−](?=\s*[\d.])/, `$1${NEGATIVE_MARK}`);
}

// 表示する文字がマイナスの数値か（▲・△・-・− の後に数字が続く。先頭の ¥ は許す）。
// グリッドの 'cell-negative'（赤字）やグリッド外の表の文字色の判定に使う。
export function isNegativeDisplay(value: unknown): boolean {
  if (typeof value === 'number') return value < 0;
  return /^\s*[¥￥]?\s*[▲△\-−]\s*[\d.]*[1-9]/.test(String(value ?? ''));
}
