import type {
  Column,
  DefaultMenuItem,
  GetMainMenuItemsParams,
  GridApi,
  MenuItemDef,
} from 'ag-grid-community';

// 右クリックメニューの「この列のフィルタを解除」「すべてのフィルタを解除」（全画面共通。
// UI/UX 確認用モック 計画一覧のコメント #21 → 02 §7「右クリックメニューのフィルタの解除」）。
// ・セルの右クリック：共通の gridFilterContextMenuItems（gridCommon）の「フィルタ」のすぐ下
// ・見出しの右クリック（列のメニュー）：標準の「列フィルター」のすぐ下（gridMainMenuItems。gridSetup で全グリッドに登録）
// ・AG Grid の標準項目（DefaultMenuItem）にフィルタの解除は無いため、項目は MenuItemDef で作り、
//   解除は公式 API（setColumnFilterModel／setFilterModel）で行う。
// ・解除するものが無いときは灰色（disabled）にして、項目の場所は変えない。
// ・画面が掛けている絞り込み（例：計画一覧の自販機の実績登録モードの作成パターン）は解除しない。
//   グリッドの context に lockedFilterColIds（列ID の配列）を渡すと、その列の絞り込みを残す。

type MenuItem = DefaultMenuItem | MenuItemDef;

/** グリッドの context で、フィルタの解除の対象から外す列を渡すキー */
export interface GridFilterLockContext {
  lockedFilterColIds?: readonly string[];
}

const CLEAR_ICON = '<span class="ag-icon ag-icon-cancel"></span>';

/** グリッドの context から、解除しない列の ID を取り出す */
const lockedFilterColIds = (api: GridApi): readonly string[] => {
  const context = api.getGridOption('context') as
    | GridFilterLockContext
    | undefined;
  return context?.lockedFilterColIds ?? [];
};

/** フィルタの解除の2項目 */
export const filterClearMenuItems = (
  api: GridApi,
  column: Column | null | undefined
): MenuItemDef[] => {
  const locked = lockedFilterColIds(api);
  const colId = column?.getColId();
  const model = api.getFilterModel() ?? {};
  const clearableColIds = Object.keys(model).filter(
    (id) => !locked.includes(id)
  );
  const canClearColumn =
    !!colId &&
    !locked.includes(colId) &&
    !!column?.isFilterAllowed() &&
    column.isFilterActive();
  return [
    {
      name: 'この列のフィルタを解除',
      icon: CLEAR_ICON,
      disabled: !canClearColumn,
      action: () => {
        if (!colId) return;
        void api
          .setColumnFilterModel(colId, null)
          .then(() => api.onFilterChanged());
      },
    },
    {
      name: 'すべてのフィルタを解除',
      icon: CLEAR_ICON,
      disabled: clearableColIds.length === 0,
      // 解除しない列（lockedFilterColIds）の絞り込みだけを残す
      action: () =>
        api.setFilterModel(
          Object.fromEntries(
            Object.entries(model).filter(([id]) => locked.includes(id))
          )
        ),
    },
  ];
};

/** items の中の isAnchor に当たる項目のすぐ下に added を入れる（無ければ先頭に区切り線を付けて入れる） */
export const insertMenuItemsAfter = (
  items: MenuItem[],
  added: MenuItem[],
  isAnchor: (item: MenuItem) => boolean
): MenuItem[] => {
  const index = items.findIndex(isAnchor);
  if (index < 0) return [...added, 'separator', ...items];
  return [...items.slice(0, index + 1), ...added, ...items.slice(index + 1)];
};

/** 見出しの右クリック（列のメニュー）。標準の「列フィルター」のすぐ下にフィルタの解除を足す */
export const gridMainMenuItems = (params: GetMainMenuItemsParams): MenuItem[] =>
  insertMenuItemsAfter(
    [...params.defaultItems],
    filterClearMenuItems(params.api, params.column),
    (item) => item === 'columnFilter'
  );
