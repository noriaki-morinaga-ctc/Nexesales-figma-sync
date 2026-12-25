import type { GridFilterLockContext } from '@/components/grid';

// 自販機の実績登録モードで画面が掛けている作成パターンの絞り込みは、右クリックの
// 「フィルタを解除」で外さない（共通メニュー → components/grid/gridFilterClearMenu・UX-136）
const JIHANKI_CONTEXT: GridFilterLockContext = {
  lockedFilterColIds: ['tradeSystem'],
};
const DEFAULT_CONTEXT: GridFilterLockContext = {};

// 計画一覧のグリッドに足すもの：右クリックのフィルタの解除で残す列（context の lockedFilterColIds）。
// セルのコピーのボタン（コメント #22）は全画面共通になった（→ components/grid/CellHoverCopy・UX-137）。
// gridProps を <AgGridReact> に spread する。
export function usePlanListGridExtras(jihanki: boolean) {
  return {
    gridProps: { context: jihanki ? JIHANKI_CONTEXT : DEFAULT_CONTEXT },
  };
}
