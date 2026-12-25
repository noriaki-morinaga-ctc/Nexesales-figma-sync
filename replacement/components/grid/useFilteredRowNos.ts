// 列フィルタを通過した行の no（フィルタ無しは null）を持つ共通フック。
// 合計の固定行（pinnedTopRowData）を、列フィルタ中は表示中の行だけで計算し直すために使う
//（画面設計標準 4.4 ③ → 02 §8「合計の固定行」）。
// 公式の onFilterChanged／forEachNodeAfterFilter で取得し、行の追加・編集・削除で行が変わったときも
// フィルタを掛け直した結果で取り直す（onRowDataUpdated）。
// 返す onFilterChanged・onRowDataUpdated をそのまま <AgGridReact> に渡す。
// 行の追加を光らせるフック（useRevealNewRows）などの onRowDataUpdated は、引数で渡すと先に呼ぶ。
import { useCallback, useState } from 'react';
import type {
  FilterChangedEvent,
  GridApi,
  RowDataUpdatedEvent,
} from 'ag-grid-community';

export function useFilteredRowNos(
  onRowDataUpdated?: (e: RowDataUpdatedEvent) => void
) {
  const [filteredRowNos, setFilteredRowNos] = useState<Set<number> | null>(
    null
  );
  const collect = useCallback((api: GridApi) => {
    if (!api.isAnyFilterPresent()) {
      setFilteredRowNos(null);
      return;
    }
    const nos = new Set<number>();
    api.forEachNodeAfterFilter((node) => {
      const no = (node.data as { no?: number } | undefined)?.no;
      if (no !== undefined) nos.add(no);
    });
    setFilteredRowNos(nos);
  }, []);
  const handleFilterChanged = useCallback(
    (e: FilterChangedEvent) => collect(e.api),
    [collect]
  );
  const handleRowDataUpdated = useCallback(
    (e: RowDataUpdatedEvent) => {
      onRowDataUpdated?.(e);
      collect(e.api);
    },
    [onRowDataUpdated, collect]
  );
  return {
    filteredRowNos,
    onFilterChanged: handleFilterChanged,
    onRowDataUpdated: handleRowDataUpdated,
  };
}
