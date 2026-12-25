import type { GridApi } from 'ag-grid-community';
import { useCallback, useEffect, useState } from 'react';

// 子を持つ行がすべて開いているか（子を持つ行が無ければ false）
function isAllExpanded(api: GridApi): boolean {
  let hasParent = false;
  let isAllOpen = true;
  api.forEachNode((node) => {
    if ((node.allChildrenCount ?? 0) <= 0) return;
    hasParent = true;
    if (!node.expanded) isAllOpen = false;
  });
  return hasParent && isAllOpen;
}

// AG Grid の行（treeData・行グループ）を一括で開閉する状態と処理（ExpandCollapseButton に渡す）。
// 開閉は AG Grid 公式の expandAll／collapseAll。行ごとの開閉・一括の開閉・行の作り直しのたびに
// 公式イベントで「すべて開いているか」を合わせる。api は onGridReady で受け取る（準備前は null）。
export function useGridExpandAll(api: GridApi | null) {
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    if (!api) return;
    const handleSync = () => {
      if (!api.isDestroyed()) setIsExpanded(isAllExpanded(api));
    };
    handleSync();
    api.addEventListener('rowGroupOpened', handleSync);
    api.addEventListener('expandOrCollapseAll', handleSync);
    api.addEventListener('modelUpdated', handleSync);
    return () => {
      if (api.isDestroyed()) return;
      api.removeEventListener('rowGroupOpened', handleSync);
      api.removeEventListener('expandOrCollapseAll', handleSync);
      api.removeEventListener('modelUpdated', handleSync);
    };
  }, [api]);

  const onToggle = useCallback(() => {
    if (!api) return;
    if (isExpanded) {
      api.collapseAll();
    } else {
      api.expandAll();
    }
  }, [api, isExpanded]);

  return { isExpanded, onToggle };
}
