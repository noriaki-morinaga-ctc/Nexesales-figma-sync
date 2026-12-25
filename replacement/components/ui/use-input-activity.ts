// 利用者が入力したか（入力のイベントが起きたか）を覚えるフック。
// 「入力中の内容が破棄されます」の確認を、何も入力していないときは出さないために使う
// （右ペインを閉じるとき・対象年月の切替・支払回数の切替・次の伝票へ。UI/UX分科会 第2回 決定5）。
//
// 値が元と同じに戻ったかは見ない。入力のイベントが起きた時点で「入力あり」とし、reset() で解除する。
// 返す captureHandlers を、見張る範囲を囲む要素に {...captureHandlers} で付ける。
// React のイベントは描画先が別の層（ポータル。コンボボックスの候補・右ペイン・ダイアログ）でも
// React の親まで伝わるため、範囲の中から開いた候補一覧・右ペインでの入力も拾える。
//
// 「入力あり」とするもの：
//   ・input／change（入力欄・チェックボックス・ラジオ・表のエディタ）
//   ・コンボボックスの候補〔role="option"〕・Radix のポッパー内のボタン（年月日のカレンダー等）・
//     入力欄の「〜クリア」ボタン・data-input-activity-edit を付けたボタン（表の行の操作 RowActions）のクリック
//   ・候補一覧〔role="listbox"〕か、候補一覧を操作する絞り込み欄での Enter・Space
//   ・表（AG Grid）のセルで、エディタを開かずに値が変わる操作：Delete・Backspace・Ctrl+V・Ctrl+X、
//     貼り付け（paste）・切り取り（cut）
// 「入力あり」としないもの：
//   ・data-input-activity-ignore を付けた要素の中（DOM の中だけ。表示の切替など入力でない操作）
//   ・ignoreHandlers を付けた要素の中（React の子孫。ポータルで描く候補一覧・右ペインも含む）
//   ・表の絞り込み・列の選択など、表の表示の操作（AG Grid の絞り込み欄・列メニュー）
import { useCallback, useMemo, useRef } from 'react';
import type {
  KeyboardEvent as ReactKeyboardEvent,
  SyntheticEvent,
} from 'react';

// クリックで「入力あり」とする要素
const EDIT_CLICK_SELECTOR = [
  '[role="option"]',
  '[data-radix-popper-content-wrapper] button',
  'button[aria-label$="クリア"]',
  '[data-input-activity-edit]',
].join(', ');

// 入力の対象外（data-input-activity-ignore を付けた要素と、AG Grid の表示の操作）
const IGNORE_SELECTOR = [
  '[data-input-activity-ignore]',
  '.ag-floating-filter',
  '.ag-filter',
  '.ag-column-select',
  '.ag-side-bar',
  '.ag-paging-panel',
].join(', ');

// 表のセル（エディタを開いていないときはセル自体にフォーカスがある）
const GRID_CELL_SELECTOR = '.ag-cell';
// セルにフォーカスして押すと値を消すキー
const GRID_CLEAR_KEYS = ['Delete', 'Backspace'];
// Ctrl（Mac は Command）と組み合わせると値が変わるキー（貼り付け・切り取り）
const GRID_EDIT_SHORTCUT_KEYS = ['v', 'x'];

type CaptureHandler = (e: SyntheticEvent) => void;

export interface InputActivityHandlers {
  onInputCapture: CaptureHandler;
  onChangeCapture: CaptureHandler;
  onClickCapture: CaptureHandler;
  onKeyDownCapture: (e: ReactKeyboardEvent) => void;
  onPasteCapture: CaptureHandler;
  onCutCapture: CaptureHandler;
}

export interface InputActivityIgnoreHandlers {
  onInputCapture: CaptureHandler;
  onChangeCapture: CaptureHandler;
  onClickCapture: CaptureHandler;
  onKeyDownCapture: CaptureHandler;
  onPasteCapture: CaptureHandler;
  onCutCapture: CaptureHandler;
}

export interface UseInputActivityResult {
  /** 入力があったか（reset してから入力のイベントが起きたか） */
  isEdited: () => boolean;
  /** 入力ありにする（ボタンで行を足したなど、入力のイベントが起きない変更のとき） */
  markEdited: () => void;
  /** 入力ありを解除する（切り替えた後・保存した後・確認して破棄した後） */
  reset: () => void;
  /** 見張る範囲を囲む要素に付ける */
  captureHandlers: InputActivityHandlers;
  /** 入力の対象外にする範囲を囲む要素に付ける（見張る範囲の中で使う） */
  ignoreHandlers: InputActivityIgnoreHandlers;
  /**
   * 入力があれば confirm で確かめてから run を実行し、入力ありを解除する。入力が無ければ確かめずに実行する。
   * confirm は実行してよいなら true を返す（requestConfirm 等）。
   */
  runWithDiscardConfirm: (
    run: () => void,
    confirm: () => Promise<boolean>
  ) => Promise<void>;
}

const targetOf = (e: SyntheticEvent): Element | null =>
  e.target instanceof Element ? e.target : null;

// コンボボックスの候補をキー操作（Enter・Space）だけで選んだか
//（候補一覧〔role="listbox"〕か、候補一覧を操作する絞り込み欄〔aria-controls〕でのキー操作）
const isComboKeySelect = (e: ReactKeyboardEvent, target: Element): boolean => {
  if (e.key !== 'Enter' && e.key !== ' ') return false;
  // 開くボタンにも aria-controls が付くため、絞り込み欄（input）のときだけ見る
  const controls =
    target.tagName === 'INPUT' ? target.getAttribute('aria-controls') : null;
  const controlled = controls ? document.getElementById(controls) : null;
  return (
    !!target.closest('[role="listbox"]') ||
    controlled?.getAttribute('role') === 'listbox'
  );
};

// 表のセルで、エディタを開かずに値が変わるキー操作か（Delete・Backspace・Ctrl+V・Ctrl+X）
const isGridKeyEdit = (e: ReactKeyboardEvent, target: Element): boolean => {
  if (!target.closest(GRID_CELL_SELECTOR)) return false;
  if (GRID_CLEAR_KEYS.includes(e.key)) return true;
  return (
    (e.ctrlKey || e.metaKey) &&
    GRID_EDIT_SHORTCUT_KEYS.includes(e.key.toLowerCase())
  );
};

export function useInputActivity(): UseInputActivityResult {
  const editedRef = useRef(false);
  // ignoreHandlers を付けた範囲で起きたイベント（このフックだけの印。右ペインなど別の見張りには影響しない）
  const ignoredRef = useRef(new WeakSet<Event>());
  // reset した回数。イベントの判定は同じイベントのほかの処理の後に行うため、その間に reset されたら付けない
  //（支払回数の候補を選んで切り替えたとき、その選択で「入力あり」にしない）
  const resetCountRef = useRef(0);

  const isEdited = useCallback(() => editedRef.current, []);
  const markEdited = useCallback(() => {
    editedRef.current = true;
  }, []);
  const reset = useCallback(() => {
    editedRef.current = false;
    resetCountRef.current += 1;
  }, []);

  const captureHandlers = useMemo<InputActivityHandlers>(() => {
    // 入力のイベントなら「入力あり」にする。ignoreHandlers は内側の要素で後から呼ばれるため、
    // このイベントの処理が終わってから（マイクロタスクで）対象外かを見る
    const record = (e: SyntheticEvent, isEdit: (target: Element) => boolean) => {
      const target = targetOf(e);
      if (!target || target.closest(IGNORE_SELECTOR) || !isEdit(target)) return;
      const native = e.nativeEvent;
      const resetCount = resetCountRef.current;
      queueMicrotask(() => {
        if (ignoredRef.current.has(native)) return;
        if (resetCountRef.current !== resetCount) return;
        editedRef.current = true;
      });
    };
    const always = () => true;
    const inGridCell = (target: Element) =>
      !!target.closest(GRID_CELL_SELECTOR);
    return {
      onInputCapture: (e) => record(e, always),
      onChangeCapture: (e) => record(e, always),
      onClickCapture: (e) =>
        record(e, (target) => !!target.closest(EDIT_CLICK_SELECTOR)),
      onKeyDownCapture: (e) =>
        record(
          e,
          (target) => isComboKeySelect(e, target) || isGridKeyEdit(e, target)
        ),
      onPasteCapture: (e) => record(e, inGridCell),
      onCutCapture: (e) => record(e, inGridCell),
    };
  }, []);

  const ignoreHandlers = useMemo<InputActivityIgnoreHandlers>(() => {
    const ignore = (e: SyntheticEvent) => {
      ignoredRef.current.add(e.nativeEvent);
    };
    return {
      onInputCapture: ignore,
      onChangeCapture: ignore,
      onClickCapture: ignore,
      onKeyDownCapture: ignore,
      onPasteCapture: ignore,
      onCutCapture: ignore,
    };
  }, []);

  const runWithDiscardConfirm = useCallback(
    async (run: () => void, confirm: () => Promise<boolean>) => {
      if (editedRef.current && !(await confirm())) return;
      run();
      reset();
    },
    [reset]
  );

  return useMemo(
    () => ({
      isEdited,
      markEdited,
      reset,
      captureHandlers,
      ignoreHandlers,
      runWithDiscardConfirm,
    }),
    [
      isEdited,
      markEdited,
      reset,
      captureHandlers,
      ignoreHandlers,
      runWithDiscardConfirm,
    ]
  );
}
