// コードと名称を「コード:名称」の1値に結合する（いずれか欠落時は在る方のみ）。
// コードと名称を1つの値で持つ・表示するときは「コード:名称」の順にする（→ 02 §9-1・UI/UX UX-114）。
// 計画系画面（計画詳細／販売計画シミュレーション）の基本情報エリアや、支払詳細（支払按分）の参照専用値の表示に使う。
export function joinCodeName(code?: string, name?: string): string {
  const trimmedCode = code ?? '';
  const trimmedName = name ?? '';
  if (trimmedCode && trimmedName) return `${trimmedCode}:${trimmedName}`;
  return trimmedCode || trimmedName || '';
}

// 「コード:名称」の値からコード・名称を取り出す（複数の値を「,」「、」で並べた値は、それぞれから取り出して「、」で並べる。
// 「,」のままだとコードの並びが桁区切りの数値に見えるため）。
// 区切りの無い値（名称だけ・コードだけ）は、名称を取り出すときはそのまま、コードを取り出すときは空にする
//（表の「〇〇コード」「〇〇」の列で同じ値を分けて見せる → 02 §7「コードと名称の列」・UI/UX分科会 第3回 決定5・UX-199）
const pickCodeName = (value: string, part: 'code' | 'name'): string =>
  value
    .split(/[,、]/)
    .map((item) => {
      const at = item.indexOf(':');
      if (at < 0) return part === 'name' ? item : '';
      return part === 'code' ? item.slice(0, at) : item.slice(at + 1);
    })
    .filter(Boolean)
    .join('、');
export const codeOfCodeName = (value: string): string =>
  pickCodeName(value, 'code');
export const nameOfCodeName = (value: string): string =>
  pickCodeName(value, 'name');
