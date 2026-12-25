// 販売計画(詳細)の表（AG Grid）に原価軸を渡すフック（UI/UX分科会 第2回 決定7・決定9）。
// AG Grid の context は最初の値だけ使われるため、最新の原価軸を返す関数 getCostAxis を context に入れる。
// 原価軸が変わったら、原価に関係する列（COST_AXIS_COLUMNS）を描き直す（行に持つ値は変えない）。
import { useCallback, useEffect, useRef, type RefObject } from 'react';
import type { GridApi } from 'ag-grid-community';

import type { CostAxis } from '@/utils/sales-plan/common/costUnitPrice';

// 原価軸で表示が変わる列（売上原価。売買差益率の合計行は合計行の作り直しで変わる）
const COST_AXIS_COLUMNS = ['delivery'];

export function useCostAxisGrid(
  costAxis: CostAxis,
  gridApiRef: RefObject<GridApi | null>
): () => CostAxis {
  const costAxisRef = useRef(costAxis);
  useEffect(() => {
    if (costAxisRef.current === costAxis) return;
    costAxisRef.current = costAxis;
    gridApiRef.current?.refreshCells({
      columns: COST_AXIS_COLUMNS,
      force: true,
    });
  }, [costAxis, gridApiRef]);
  return useCallback(() => costAxisRef.current, []);
}
