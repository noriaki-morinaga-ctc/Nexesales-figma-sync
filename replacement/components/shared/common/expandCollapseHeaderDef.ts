import type { ColDef, ColGroupDef } from 'ag-grid-community';

import { ExpandCollapseInnerHeader } from './ExpandCollapseHeader';
import type { ExpandCollapseHeaderStore } from '@/types/expandCollapseHeader';

// 先頭の列（または列グループ）の見出しに「全展開」「折り畳み」を付けた定義を返す（UI/UX UX-148）。
// 列は headerComponentParams.innerHeaderComponent、列グループは headerGroupComponentParams.innerHeaderGroupComponent
// （どちらも AG Grid 公式。見出しの名前の部分だけを差し替える）。状態は store（useExpandCollapseHeaderStore）で
// 届けるため、開閉のたびに列の定義を作り直さない（列幅が戻らない）。
export function withExpandCollapseHeader<T extends ColDef | ColGroupDef>(
  def: T,
  store: ExpandCollapseHeaderStore
): T {
  if ('children' in def) {
    return {
      ...def,
      headerGroupComponentParams: {
        ...def.headerGroupComponentParams,
        innerHeaderGroupComponent: ExpandCollapseInnerHeader,
        innerHeaderGroupComponentParams: { store },
      },
    };
  }
  return {
    ...def,
    headerComponentParams: {
      ...def.headerComponentParams,
      innerHeaderComponent: ExpandCollapseInnerHeader,
      innerHeaderComponentParams: { store },
    },
  };
}

// 分割・伝票の開閉の列（見出しに「全展開」「折り畳み」の小さいボタンを置く列）の幅（px。UI/UX UX-159）。
// 「折り畳み」のボタンとセル左右の余白が収まる最小限。
export const EXPAND_COLLAPSE_COLUMN_WIDTH = 84;
