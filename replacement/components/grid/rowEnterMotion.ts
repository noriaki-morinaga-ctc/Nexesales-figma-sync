// 行の開閉で表に加わった行を、下の行がずれ始めてから現れるようにする（全グリッド共通。Figma 計画詳細(NET) #18・UI/UX UX-250）。
// AG Grid 標準の行の動き（animateRows）は、下の行をずらすが、加わった行は（行を top で置く表〈suppressRowTransform〉や
// 行データを差し替えて開閉する表では）その場にいきなり出るため「ぱっ」と開いて見える。
// 表示している行が変わったとき（modelUpdated）に、前に表示していなかった行の要素へ grid-row-enter を付け、
// grid.css のアニメーション（0.17 秒待って 0.33 秒で現れる。下の行のずれと同じ 0.5 秒で終わる）で出す。
// 出さないとき：初めて行を表示したとき・行データを丸ごと入れ替えたとき（newData）・前の行が無かったとき（読み込み・画面の切替）。
// スクロールで描き足す行は表示している行の集まりが変わらないため対象にならない。
// 共通の設定（gridSetup の onNewColumnsLoaded）から登録する。画面で呼ばない。
import type { GridApi, ModelUpdatedEvent } from 'ag-grid-community';

// 加わった行に付けるクラス（grid.css）
export const ROW_ENTER_CLASS = 'grid-row-enter';

// 登録済みのグリッド（同じグリッドに2回登録しない）
const installed = new WeakSet<GridApi>();

// 表示している行の id の集まり
const displayedRowIds = (api: GridApi): Set<string> => {
  const ids = new Set<string>();
  const count = api.getDisplayedRowCount();
  for (let i = 0; i < count; i++) {
    const id = api.getDisplayedRowAtIndex(i)?.id;
    if (id != null) ids.add(id);
  }
  return ids;
};

// 加わった行の要素（左右に固定した列の部分も含む）にクラスを付け、動き終わったら外す
const markEnteredRows = (gridEl: Element, ids: Set<string>) => {
  gridEl.querySelectorAll<HTMLElement>('.ag-row[row-id]').forEach((row) => {
    const id = row.getAttribute('row-id');
    if (id == null || !ids.has(id)) return;
    row.classList.add(ROW_ENTER_CLASS);
    row.addEventListener(
      'animationend',
      () => row.classList.remove(ROW_ENTER_CLASS),
      { once: true }
    );
  });
};

/** グリッドに「加わった行を現れさせる」動きを登録する（共通の設定から呼ぶ） */
export function installRowEnterMotion(api: GridApi): void {
  if (installed.has(api) || api.isDestroyed()) return;
  installed.add(api);
  let prevIds = displayedRowIds(api);
  const handleModelUpdated = (event: ModelUpdatedEvent) => {
    if (api.isDestroyed()) return;
    const ids = displayedRowIds(api);
    const prev = prevIds;
    prevIds = ids;
    if (event.newData || prev.size === 0 || !api.getGridOption('animateRows'))
      return;
    const entered = new Set([...ids].filter((id) => !prev.has(id)));
    if (entered.size === 0) return;
    // 行の要素は描き直しのあとにできるため、次の描画で探す
    requestAnimationFrame(() => {
      if (api.isDestroyed()) return;
      // グリッドの外枠は AG Grid が付ける grid-id（公式 getGridId と同じ値）で探す（画面に表が複数あっても取り違えない）
      const gridEl = document.querySelector(
        `[grid-id="${CSS.escape(api.getGridId())}"]`
      );
      if (gridEl) markEnteredRows(gridEl, entered);
    });
  };
  api.addEventListener('modelUpdated', handleModelUpdated);
}
