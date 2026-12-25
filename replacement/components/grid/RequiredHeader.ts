// 表の必須の列は、見出しの名前の末尾に赤字の「※」を付ける（UI/UX分科会 第3回 決定23・UI/UX UX-197）。
// どの列が必須かは、基本設計書の項目一覧の必須（○）に合わせる（条件付きの必須〔△〕は付けない）。
// 印は grid.css の .header-required（見出しの文字 .ag-header-cell-text の後ろ〈::after〉に「※」）で描くため、
// 列の定義に公式の headerClass を足すだけにする（見出しの部品を差し替えない。並べ替え・絞り込みの印はそのまま）。
import type {
  ColDef,
  ColGroupDef,
  HeaderClass,
  HeaderClassParams,
} from 'ag-grid-community';

// 見出しに付ける印のクラス（grid.css）
export const REQUIRED_HEADER_CLASS = 'header-required';

const toClassList = (value: string | string[] | null | undefined): string[] =>
  value == null ? [] : Array.isArray(value) ? value : [value];

// 列の定義（列のまとまりも可）に必須の印を付ける。今の headerClass（文字・配列・関数）は残して足す。
// 列の定義をその場で包む（withRequiredHeader({ headerName: …, … })）か、withRequiredColumns・withHeaderTooltips の requiredColumns で並びから付ける
export function withRequiredHeader<T extends ColDef | ColGroupDef>(def: T): T {
  const prev = def.headerClass as HeaderClass | undefined;
  const headerClass: HeaderClass =
    typeof prev === 'function'
      ? (params: HeaderClassParams) => [
          ...toClassList(prev(params)),
          REQUIRED_HEADER_CLASS,
        ]
      : [...toClassList(prev), REQUIRED_HEADER_CLASS];
  return { ...def, headerClass };
}

// 列の定義の並び（列のまとまり〔children〕を含む）のうち、colId・field・見出しの名前が keys に当たる列に必須の印を付ける。
// 列のまとまりは、見出しの名前が keys に当たるとき、まとまりの見出しに付ける（下の列には付けない）。
// 表ごとの必須の列を並びで書けるようにする（列の定義を作る場所が画面ごとに違うため）。
// 列の定義は useMemo の中で作り直したものに使う（描画のたびに作り直すと AG Grid が列を置き直すため）
export function withRequiredColumns<T extends ColDef | ColGroupDef>(
  defs: T[],
  keys: readonly string[]
): T[] {
  return defs.map((def) => {
    if ('children' in def && def.children) {
      const group = def as ColGroupDef;
      if (group.headerName && keys.includes(group.headerName))
        return withRequiredHeader(def);
      return {
        ...group,
        children: withRequiredColumns(group.children, keys),
      } as T;
    }
    const col = def as ColDef;
    const ids = [
      col.colId,
      typeof col.field === 'string' ? col.field : undefined,
      col.headerName,
    ];
    return ids.some((id) => id !== undefined && keys.includes(id))
      ? (withRequiredHeader(col) as T)
      : def;
  });
}
