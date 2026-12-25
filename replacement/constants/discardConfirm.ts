// 入力中の内容を破棄する操作の確認ダイアログの文言（requestConfirm に渡す）。
// 入力のある画面だけ確認を出す（入力の有無は ui/use-input-activity。UI/UX分科会 第2回 決定5）。

/** 画面移動の確認（一覧へ戻る・次の伝票へなど、画面を離れる操作） */
export const NAVIGATION_DISCARD_CONFIRM = {
  title: '画面移動の確認',
  description: '入力中のデータが破棄されます。本当によろしいですか？',
  confirmLabel: '移動',
};

/** 対象年月変更の確認（計画詳細の対象年月の切替） */
export const TARGET_MONTH_RESET_CONFIRM = {
  title: '対象年月変更の確認',
  description: '入力中のデータがリセットされます。本当によろしいですか？',
  confirmLabel: '変更',
};
