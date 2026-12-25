import * as React from 'react';

// コンボボックス（SingleCombobox／MultiCombobox／EditableCombobox）の候補一覧を
// 開く向きと位置を決める共通フック（UI/UX UX-094）。
// ・下に候補一覧が入りきらず、上のほうが広いときは上に開く（入りきるなら常に下）。
// ・判定の範囲は、表の中（AG Grid のセル編集）なら表の外枠（.ag-root-wrapper）と画面の重なり、
//   それ以外は画面（ビューポート）。下に入らない一覧を開くと、フォーカスや候補のスクロールで
//   表・画面ごと動いてしまうため。
// ・画面下部のアクションバー（フッター。data-screen-footer）がトリガーより下にあるときは、
//   下端をフッターの上端までにする（表がフッターの下まで続く画面で、一覧がフッターに隠れないように。UI/UX UX-219）。
// ・表のセル編集（anchorRef にセルを渡す）は、候補一覧を候補 maxVisibleOptions 件分の高さまでにし（UX-219）、
//   上に開くときはセルの上へ出す（一覧は AG Grid のポップアップでセルの真下に置かれるため、セルの高さ分ずらす）。
// ・ポータル描画（usePortal）のときは固定配置の位置（top／bottom・left・width）も返す。
// ・開いた側にも入りきらないときは、一覧の高さの上限（maxHeight）をその側の空きにする。
//   外枠は flex-col、候補の並びは min-h-0 にしておく（上限に合わせて候補の並びが縮み、中でスクロールする）。

/** 候補一覧を開く向き */
export type DropdownSide = 'below' | 'above';

/** トリガーと候補一覧のすき間（px。mt-1／mb-1 と同じ 0.25rem） */
const MENU_GAP_PX = 4;
/** ポータル描画の候補一覧の最小幅（px。min-w-60 と同じ 15rem） */
const MENU_MIN_WIDTH_PX = 240;

interface UseDropdownPlacementParams {
  /** 開いているか */
  open: boolean;
  /** body 直下のポータルで描画するか */
  usePortal: boolean;
  /** トリガー（ボタン・入力欄）を囲む要素 */
  containerRef: React.RefObject<HTMLElement | null>;
  /** 候補一覧の要素（高さを測る） */
  menuRef: React.RefObject<HTMLElement | null>;
  /**
   * 開く向きの基準にする要素（既定は containerRef）。表のセル編集で一覧だけを出すときは、
   * 編集中のセルを渡す（一覧はセルの真下に置かれ、上に開くときはセルの上へ出す）。
   */
  anchorRef?: React.RefObject<HTMLElement | null>;
  /** 候補一覧の高さを、候補この件数分までにする（残りは一覧の中でスクロール）。既定は制限なし */
  maxVisibleOptions?: number;
}

// 画面下部のアクションバー（フッター）の上端。トリガーより下にあるものだけ（フッターの中のトリガーは対象外）。
// 右ペイン・ダイアログ（フッターより前面に重なる）の中のトリガーは、フッターに隠れないため対象外。
const getFooterTop = (el: HTMLElement, triggerBottom: number) => {
  // AG Grid のセル編集のポップアップ（.ag-popup-child）も role="dialog" を持つが、表の中なので対象にする。
  if (
    el.closest(
      '[role="dialog"]:not(.ag-popup-child), [data-slot="sheet-content"]'
    )
  )
    return Infinity;
  let top = Infinity;
  document
    .querySelectorAll<HTMLElement>('[data-screen-footer]')
    .forEach((f) => {
      const r = f.getBoundingClientRect();
      if (r.height > 0 && r.top >= triggerBottom) top = Math.min(top, r.top);
    });
  return top;
};

// 判定の範囲（上端・下端）。表の中は表の外枠と画面の重なり、それ以外は画面。
// 下端は、トリガーより下にあるフッターの上端も超えない。
const getBounds = (el: HTMLElement, triggerBottom: number) => {
  const viewport = {
    top: 0,
    bottom: Math.min(window.innerHeight, getFooterTop(el, triggerBottom)),
  };
  const grid = el.closest('.ag-root-wrapper');
  if (!grid) return viewport;
  const r = grid.getBoundingClientRect();
  return {
    top: Math.max(viewport.top, r.top),
    bottom: Math.min(viewport.bottom, r.bottom),
  };
};

// 候補 count 件分の一覧の高さ（px）。候補（data-index を持つ行）が count 件以下なら null（制限しない）。
// 候補の並び（スクロールする要素）の下の余白と、一覧の外枠の下の線を足す。
const measureCappedHeight = (menu: HTMLElement, count: number) => {
  const options = menu.querySelectorAll<HTMLElement>('[data-index]');
  if (options.length <= count) return null;
  const list = options[0].parentElement ?? menu;
  const menuTop = menu.getBoundingClientRect().top;
  const lastBottom = options[count - 1].getBoundingClientRect().bottom;
  const padBottom = parseFloat(getComputedStyle(list).paddingBottom) || 0;
  const borderBottom =
    parseFloat(getComputedStyle(menu).borderBottomWidth) || 0;
  return Math.ceil(lastBottom - menuTop + padBottom + borderBottom);
};

export function useDropdownPlacement({
  open,
  usePortal,
  containerRef,
  menuRef,
  anchorRef,
  maxVisibleOptions,
}: UseDropdownPlacementParams) {
  const [side, setSide] = React.useState<DropdownSide>('below');
  const [menuStyle, setMenuStyle] = React.useState<React.CSSProperties>({});
  // 開いた時点の候補一覧の高さ（高さの上限を付ける前に測った値。スクロール追従でも使う）
  const naturalHeightRef = React.useRef(0);

  // 候補の件数で決めた高さの上限（maxVisibleOptions。無ければ undefined）
  const cappedHeightRef = React.useRef<number | undefined>(undefined);

  const update = React.useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const anchor = anchorRef?.current ?? null;
    const r = (anchor ?? el).getBoundingClientRect();
    const bounds = getBounds(el, r.bottom);
    const menuHeight = naturalHeightRef.current;
    const spaceBelow = bounds.bottom - r.bottom - MENU_GAP_PX;
    const spaceAbove = r.top - bounds.top - MENU_GAP_PX;
    const next: DropdownSide =
      menuHeight > spaceBelow && spaceAbove > spaceBelow ? 'above' : 'below';
    setSide(next);
    // 開いた側にも入りきらないときは、一覧の高さをその側の空きまでにする
    // （候補は一覧の中でスクロールする。一覧が表・画面の端で切れないようにする）。
    const space = Math.max(0, next === 'above' ? spaceAbove : spaceBelow);
    const capped = cappedHeightRef.current;
    const maxHeight =
      menuHeight > space ? space : capped !== undefined ? capped : undefined;
    // セル編集の一覧（anchorRef あり）は、一覧がセルの真下に置かれている。
    // 上に開くときは、一覧の下端をセルの上端にそろえる（一覧の置き場所からセルの高さ分＋すき間だけ上）。
    if (anchor) {
      setMenuStyle(
        next === 'above'
          ? {
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: el.getBoundingClientRect().top - r.top + MENU_GAP_PX,
              maxHeight,
            }
          : { maxHeight }
      );
      return;
    }
    if (!usePortal) {
      setMenuStyle(maxHeight === undefined ? {} : { maxHeight });
      return;
    }
    // ポータル描画は固定配置。上に開くときは下端をトリガーの上端にそろえる
    // （絞り込みで候補が減っても、一覧はトリガー側へ縮む）。
    setMenuStyle({
      position: 'fixed',
      left: r.left,
      width: Math.max(MENU_MIN_WIDTH_PX, r.width),
      maxHeight,
      ...(next === 'above'
        ? { bottom: window.innerHeight - r.top + MENU_GAP_PX }
        : { top: r.bottom + MENU_GAP_PX }),
    });
  }, [containerRef, anchorRef, usePortal]);

  // 開いた直後（描画前）に候補一覧の高さを測って向きを決める。
  // ポータル描画は開いている間、スクロール・リサイズでトリガーに追従する。
  React.useLayoutEffect(() => {
    if (!open) {
      setSide('below');
      setMenuStyle({});
      return;
    }
    const menu = menuRef.current;
    const natural = menu?.offsetHeight ?? 0;
    const capped =
      menu && maxVisibleOptions
        ? (measureCappedHeight(menu, maxVisibleOptions) ?? undefined)
        : undefined;
    cappedHeightRef.current = capped;
    naturalHeightRef.current =
      capped !== undefined ? Math.min(natural, capped) : natural;
    update();
    if (!usePortal) return;
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
    };
  }, [open, usePortal, update, menuRef, maxVisibleOptions]);

  // menuStyle は候補一覧の外枠の style にそのまま渡す（インライン描画でも高さの上限を含む）
  return { side, menuStyle };
}

// 候補一覧の中だけをスクロールして、ハイライト中の候補を見える位置に出す。
// scrollIntoView は祖先（表・画面）までスクロールさせるため使わない（UI/UX UX-094）。
export const scrollIntoListView = (
  list: HTMLElement | null,
  item: HTMLElement | null
) => {
  if (!list || !item) return;
  const l = list.getBoundingClientRect();
  const i = item.getBoundingClientRect();
  if (i.top < l.top) list.scrollTop -= l.top - i.top;
  else if (i.bottom > l.bottom) list.scrollTop += i.bottom - l.bottom;
};
