import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import type {
  CellMouseOverEvent,
  CellRange,
  CellSelectionChangedEvent,
  GridApi,
} from 'ag-grid-community';
import { Check, Copy } from 'lucide-react';

import { copyText } from '@/components/ui/copyable-area';

import { GRID_EMPTY_TEXT } from './gridCommon';

// セルにマウスを乗せるとセルの端にコピーのボタンを出し、押すとセルの表示値をコピーする（全画面共通。
// UI/UX 確認用モック 計画一覧のコメント #22 → 02 §7.4「セルのコピーのボタン」・UX-137）。
// ・コピーする値は画面に見えている文字（セル内の文字）。Ctrl+C（範囲コピー）・右クリック「コピー」はそのまま使える。
// ・マウスを乗せたセルが範囲選択（2セル以上）の中にあるときは、範囲すべてを Ctrl+C と同じ形でコピーする
//   （AG Grid 公式 api.copySelectedRangeToClipboard）。範囲の外のセルでは、そのセルの文字だけをコピーする。
// ・対象は入力できない値のあるセル。入力できるセルは、2セル以上の範囲選択の中にあるときだけ出す（範囲をまとめてコピーするため。
//   UI/UX UX-147）。空欄（「-」）・値を持たない操作ボタンやチェックボックスの列・編集中のセルには出さない。
//   行のドラッグのハンドルがあるセル（計画詳細の実販EDIの追加行の行頭など）にも出さない（ハンドルに重なってドラッグの邪魔になるため）。
//   ボタンは押してもセルにクリックが届かないため、1クリックで編集が始まる表でも編集は始まらない。
// ・範囲選択が変わったら（ドラッグを終えた・選択を外した）、マウスを乗せているセルで出す・出さないを決め直す。
// ・ボタンは値の文字と反対の側に出す（右寄せの数値・金額＝左端、左寄せの文字＝右端。プルダウンのセルは右端の ▼ のすぐ左）。
//   数値の下の桁・文字の先頭・プルダウンの ▼ を隠さないため（UI/UX UX-146）。
// ・セルに開閉の［＞］（AG Grid の agGroupCellRenderer）や開閉のボタン（aria-expanded）があるときは、文字の寄りによらず
//   その反対側に出す。セルが狭く反対側でも重なるときは出さない（重なると開閉が押せないため。
//   計画一覧のコメント #22「アコーディオン等 他のボタンと被らないように」・UI/UX UX-213）。
// ・コピーできたらボタンを1秒チェックの印にする（トーストは出さない。失敗時だけ copyText がトーストで知らせる）。
// ・マウス操作の補助のため、ボタンは Tab で止まらない（キーボードは Ctrl+C で同じことができる）。
// ・スクロール・右クリックしたら隠す。位置はセルの位置から JS で求めるため style で指定する（規約の例外：JS で計算する値）。
// 使い方：
// ・cellHoverCopyHandlers を grid/gridSetup の provideGlobalGridOptions に登録済み（全グリッドに効く）。
//   画面で onCellMouseOver／onCellMouseOut を渡すときは、その中で cellHoverCopyHandlers の同じ名前の関数も呼ぶ
//  （渡すと共通の設定が効かなくなるため）。
// ・ボタン（CellHoverCopyButton）はアプリに1つだけ置く（layout/AppProviders）。
// ※ セルのクリックだけでコピーする形も試したが、クリックのたびにクリップボードが上書きされるため、ボタンにした（11/19）。
// ※ 画面の再描画を起こさないよう、表示の状態は小さな store に持ち、ボタンだけが購読する。

interface HoverTarget {
  text: string;
  /** 範囲選択のコピーに使う（マウスを乗せたセルの位置とグリッド） */
  api: GridApi;
  rowIndex: number | null;
  rowPinned: string | null | undefined;
  colId: string;
  /** セルの縦の中央（rem。画面の左上から） */
  top: number;
  /** ボタンを寄せる位置（rem。画面の左から）。side が right ならボタンの右端、left ならボタンの左端 */
  left: number;
  /** ボタンを出す側（値の文字と反対の側） */
  side: 'left' | 'right';
}

const PX_PER_REM = 12.8;
// プルダウンのセル（cell-pulldown）の右の余白＝▼ の場所（grid.css の padding-right: 1.25rem）
const PULLDOWN_MARK_REM = 1.25;
// ボタンの一辺（size-5）と、セルの端からの内側の空き（-ml-1／ml-1）。開閉のボタンと重なるかを見るのに使う
const BUTTON_REM = 1.25;
const BUTTON_INSET_REM = 0.25;
// セルの中の開閉の［＞］・開閉のボタン（見えているもの）
const TOGGLE_SELECTOR =
  '.ag-group-contracted:not(.ag-hidden), .ag-group-expanded:not(.ag-hidden), [aria-expanded]';
const HIDE_DELAY_MS = 150;
const COPIED_MS = 1000;

/** ボタンの表示の状態（画面を再描画しないため React の state にしない。マウスを乗せられるセルは同時に1つなのでアプリで1つ） */
const createHoverStore = () => {
  let target: HoverTarget | null = null;
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  // マウスがボタンの上にあるか。AG Grid のセルから外れた知らせ（cellMouseOut）はボタンの
  // mouseenter より後に届くため、ボタンの上にいる間は隠さない（隠すと下のセルに乗り直して点滅する）
  let overButton = false;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());
  const cancelHide = () => clearTimeout(hideTimer);
  return {
    enterButton: () => {
      overButton = true;
      cancelHide();
    },
    leaveButton: () => {
      overButton = false;
    },
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    get: () => target,
    show: (next: HoverTarget) => {
      cancelHide();
      target = next;
      emit();
    },
    hideNow: () => {
      cancelHide();
      // ボタンを消すので、ボタンの上にいる印も戻す
      overButton = false;
      if (!target) return;
      target = null;
      emit();
    },
    hideLater: () => {
      cancelHide();
      if (overButton) return;
      hideTimer = setTimeout(() => {
        target = null;
        emit();
      }, HIDE_DELAY_MS);
    },
  };
};

const hoverStore = createHoverStore();

/** セルの中の文字（空白でない文字のまとまり）だけの左右の端（px）。部品の枠は含めない。文字が無ければ null */
const textBounds = (cell: Element): { left: number; right: number } | null => {
  const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let left = Infinity;
  let right = -Infinity;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (r.width === 0) continue;
    left = Math.min(left, r.left);
    right = Math.max(right, r.right);
  }
  return left === Infinity ? null : { left, right };
};

/** セルの中の開閉の［＞］・開閉のボタンの左右の端（px）。大きさの無いものは除く */
const toggleBounds = (cell: Element): { left: number; right: number }[] =>
  [...cell.querySelectorAll(TOGGLE_SELECTOR)]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0)
    .map((r) => ({ left: r.left, right: r.right }));

/** マウスを乗せたセルから、コピーする文字とボタンの位置を求める（対象外は null） */
const resolveTarget = (e: CellMouseOverEvent): HoverTarget | null => {
  const cell = (e.event?.target as Element | null)?.closest('.ag-cell');
  if (!cell || e.node.group) return null;
  // 編集中のセルは対象外（入力欄の中は普通の文字選択でコピーできる）
  if (
    cell.classList.contains('ag-cell-inline-editing') ||
    cell.classList.contains('ag-cell-popup-editing')
  )
    return null;
  // 値を持たない列（操作ボタン・チェックボックスの列）は対象外。計画書番号のようなリンクのボタンは値があるので対象
  if (e.value == null || e.value === '' || cell.querySelector('input'))
    return null;
  // 行のドラッグのハンドルが見えているセルは対象外（ボタンがハンドルに重なるため）。
  // ドラッグできない行のハンドルは AG Grid が ag-invisible／ag-hidden で隠している
  if (cell.querySelector('.ag-row-drag:not(.ag-invisible):not(.ag-hidden)'))
    return null;
  const text = cell.textContent?.trim() ?? '';
  if (!text || text === GRID_EMPTY_TEXT) return null;
  const rect = cell.getBoundingClientRect();
  // 値の文字がセルのどちら側に寄っているかを、文字の実際の位置で見る（右寄せの指定の書き方によらない）
  const textRect = textBounds(cell);
  const rightAligned =
    !!textRect && textRect.left - rect.left > rect.right - textRect.right;
  const top = (rect.top + rect.height / 2) / PX_PER_REM;
  const base = {
    text,
    api: e.api,
    rowIndex: e.node.rowIndex,
    rowPinned: e.node.rowPinned,
    colId: e.column.getColId(),
    top,
  };
  // 入力できるセルは、2セル以上の範囲選択の中にあるときだけ出す（UI/UX UX-147）
  if (e.column.isCellEditable(e.node) && !isInMultiCellRange(base)) return null;
  // 右寄せの値は左端に、左寄せの値は右端（プルダウンは ▼ のすぐ左）に出す。
  // 開閉の［＞］・開閉のボタンがあるときは、その反対側に出す（UI/UX UX-213）
  const toggles = toggleBounds(cell);
  const cellCenter = rect.left + rect.width / 2;
  const side: HoverTarget['side'] =
    toggles.length > 0
      ? toggles.every((t) => (t.left + t.right) / 2 < cellCenter)
        ? 'right'
        : 'left'
      : rightAligned
        ? 'left'
        : 'right';
  const markRem =
    side === 'right' && cell.classList.contains('cell-pulldown')
      ? PULLDOWN_MARK_REM
      : 0;
  const left =
    side === 'left'
      ? rect.left / PX_PER_REM
      : rect.right / PX_PER_REM - markRem;
  // ボタンが開閉の［＞］・開閉のボタンに重なるときは出さない（セルが狭いとき）
  const btnLeft =
    (side === 'left'
      ? left + BUTTON_INSET_REM
      : left - BUTTON_INSET_REM - BUTTON_REM) * PX_PER_REM;
  const btnRight = btnLeft + BUTTON_REM * PX_PER_REM;
  if (toggles.some((t) => t.left < btnRight && t.right > btnLeft)) return null;
  return { ...base, side, left };
};

/** 範囲の中の行の数・列の数（2セル以上かを見る） */
const rangeCellCount = (r: CellRange): number =>
  r.startRow && r.endRow
    ? (Math.abs(r.endRow.rowIndex - r.startRow.rowIndex) + 1) * r.columns.length
    : 0;

/** マウスを乗せたセルが、2セル以上の範囲選択の中にあるか */
function isInMultiCellRange(
  target: Pick<HoverTarget, 'api' | 'rowIndex' | 'rowPinned' | 'colId'>
): boolean {
  const ranges = target.api.getCellRanges() ?? [];
  const total = ranges.reduce((sum, r) => sum + rangeCellCount(r), 0);
  if (total < 2 || target.rowIndex == null) return false;
  return ranges.some((r) => {
    if (!r.startRow || !r.endRow) return false;
    // 固定行（合計行など）と明細の行は別に数える
    if ((r.startRow.rowPinned ?? null) !== (target.rowPinned ?? null))
      return false;
    const top = Math.min(r.startRow.rowIndex, r.endRow.rowIndex);
    const bottom = Math.max(r.startRow.rowIndex, r.endRow.rowIndex);
    return (
      target.rowIndex! >= top &&
      target.rowIndex! <= bottom &&
      r.columns.some((c) => c.getColId() === target.colId)
    );
  });
}

/** グリッドに渡すイベントの処理（gridSetup で全グリッドに登録。画面で同じイベントを渡すときはその中で呼ぶ） */
// マウスを乗せているセルの知らせ（範囲選択が変わったときに出す・出さないを決め直すため）
let lastOver: CellMouseOverEvent | null = null;

const showFor = (e: CellMouseOverEvent) => {
  const target = resolveTarget(e);
  if (target) hoverStore.show(target);
  else hoverStore.hideNow();
};

export const cellHoverCopyHandlers = {
  onCellMouseOver: (e: CellMouseOverEvent) => {
    lastOver = e;
    showFor(e);
  },
  onCellMouseOut: () => {
    lastOver = null;
    hoverStore.hideLater();
  },
  // 右クリックメニューと重ならないよう隠す
  onCellContextMenu: () => hoverStore.hideNow(),
  // ドラッグで範囲を選び終えた・選択を外したときに、入力できるセルのボタンを出す・消す（UI/UX UX-147）
  onCellSelectionChanged: (e: CellSelectionChangedEvent) => {
    if (!e.finished || !lastOver || lastOver.api !== e.api) return;
    showFor(lastOver);
  },
};

/** セルのコピーのボタン（アプリに1つだけ置く → layout/AppProviders） */
export function CellHoverCopyButton() {
  const target = useSyncExternalStore(hoverStore.subscribe, hoverStore.get);
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // 表示中はどこかがスクロールしたら隠す（セルとボタンの位置がずれるため）
  useEffect(() => {
    if (!target) return;
    window.addEventListener('scroll', hoverStore.hideNow, true);
    return () => window.removeEventListener('scroll', hoverStore.hideNow, true);
  }, [target]);

  useEffect(() => {
    if (!copiedText) return;
    const timer = setTimeout(() => setCopiedText(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copiedText]);

  if (!target) return null;
  const copied = copiedText === target.text;

  const handleClick = async () => {
    // 範囲選択の中のセルなら、範囲すべてをコピーする（Ctrl+C と同じ）
    if (isInMultiCellRange(target)) {
      target.api.copySelectedRangeToClipboard();
      setCopiedText(target.text);
      return;
    }
    if (await copyText(target.text)) setCopiedText(target.text);
  };

  return createPortal(
    <button
      type="button"
      tabIndex={-1}
      aria-label="値をコピー"
      // ボタンの一辺は 1.25rem（size-5。アイコンは規約の最小の w-4 のまま。計画一覧のコメント #22「もう一回り小さく」・UI/UX UX-213）
      title="値をコピー"
      // 右に出すときはボタンの右端を、左に出すときはボタンの左端を、セルの端から 0.25rem 内側にそろえる
      className={`fixed z-50 flex size-5 -translate-y-1/2 items-center justify-center rounded border border-gray-300 bg-white text-gray-600 shadow-sm hover:bg-gray-100 hover:text-gray-900 ${
        target.side === 'right' ? '-ml-1 -translate-x-full' : 'ml-1'
      }`}
      style={{ top: `${target.top}rem`, left: `${target.left}rem` }}
      // グリッドのセルのフォーカス・範囲選択を動かさない
      onMouseDown={(e) => e.preventDefault()}
      onMouseEnter={hoverStore.enterButton}
      onMouseLeave={() => {
        hoverStore.leaveButton();
        hoverStore.hideLater();
      }}
      onClick={() => void handleClick()}
    >
      {copied ? (
        <Check className="h-4 w-4 text-green-600" />
      ) : (
        <Copy className="h-4 w-4" />
      )}
    </button>,
    document.body
  );
}
