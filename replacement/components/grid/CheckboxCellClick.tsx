import { useEffect } from 'react';

// 表（AG Grid）のチェックボックスのセルは、セルのどこを押してもチェックを切り替える（全グリッド共通。
// Figma 支払詳細(追加口請求書有) #91「セル内のどこを押下してもチェックできるように」・UI/UX UX-217）。
// AG Grid の選択の列（rowSelection の checkboxes）も、画面で置いたチェックボックスの列（函数無効など）も、
// チェックボックスそのもの（とその周りの小さな枠）を押したときしか切り替わらず、セルの余白を押しても何も起きなかった。
// ・セルの余白を押したら、そのセルのチェックボックスを押したのと同じにする（input.click()。画面の onChange・
//   AG Grid の選択の処理がそのまま動く）。
// ・対象は、押せるチェックボックスがちょうど1つで、ほかにボタン・リンク・入力欄が無いセル。
//   チェックボックス・その枠・ラベルを押したときは、もともと切り替わるので何もしない（2回切り替えない）。
// ・編集中のセル、押せない（disabled）チェックボックスは対象外。見出しの「全選択」は対象外（見出しの操作と重なるため）。
// ・押したセルにフォーカスが移る・範囲選択が始まるなどの AG Grid の既定の動きはそのまま。
// 使い方：アプリに1つだけ置く（layout/AppProviders）。画面での指定は不要。
const CHECKBOX_SELECTOR = 'input[type="checkbox"]';
// これらを押したときは、もともとチェックが切り替わる・別の操作なので何もしない
const SELF_HANDLED_SELECTOR = [
  CHECKBOX_SELECTOR,
  'label',
  '.ag-checkbox-input-wrapper',
  '.ag-selection-checkbox',
  'button',
  'a',
  'select',
  'textarea',
  'input:not([type="checkbox"])',
].join(', ');

const handleDocumentClick = (event: MouseEvent) => {
  // 左クリックだけ（Shift・Ctrl を押したままの範囲選択などは AG Grid に任せる）
  if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey)
    return;
  const target = event.target as Element | null;
  if (!target || target.closest(SELF_HANDLED_SELECTOR)) return;
  const cell = target.closest('.ag-cell');
  if (!cell || cell.classList.contains('ag-cell-inline-editing')) return;
  // ボタン・リンク・入力欄のあるセル（行の操作など）は対象外
  if (
    cell.querySelector(
      'button, a, select, textarea, input:not([type="checkbox"])'
    )
  )
    return;
  const boxes = cell.querySelectorAll<HTMLInputElement>(CHECKBOX_SELECTOR);
  if (boxes.length !== 1) return;
  const box = boxes[0];
  if (box.disabled) return;
  box.click();
};

/** チェックボックスのセルの余白を押してもチェックを切り替える（アプリに1つだけ置く） */
export function CheckboxCellClick() {
  useEffect(() => {
    document.addEventListener('click', handleDocumentClick);
    return () => document.removeEventListener('click', handleDocumentClick);
  }, []);
  return null;
}
