// エラー表示の見本：入力欄・明細の最初の値と、場面ごとに出すエラーのモック
//（文言はアーキ用リポジトリ nextsales-frontend の見本ページ /dev-sample/error と同じ）。
import {
  cellKey,
  type ErrorSampleRow,
  type GridErrors,
} from '@/features/sample/error-sample/utils';

// 計画名・予算額の最初の値
export const INITIAL_PLAN_NAME = 'サンプル計画 2026 年 12 月';
export const INITIAL_BUDGET = '1500000';

// 明細の最初の行
export const INITIAL_ROWS: readonly ErrorSampleRow[] = [
  { no: 1, name: 'サンプル商品 A', qty: 120, ksnsha: 'sample01' },
  { no: 2, name: 'サンプル商品 B', qty: 80, ksnsha: 'sample01' },
  { no: 3, name: 'サンプル商品 C', qty: 45, ksnsha: 'sample02' },
];

// 入力チェックエラーの場面で入れる値（桁数を超える予算額・範囲の外の数量）
export const TOO_LONG_BUDGET = '12345678901';
export const PANE_OUT_OF_RANGE_QTY = '0';
// 右ペインの数量の最初の値
export const PANE_QTY = '80';

// 更新競合の場面：対象の明細 No と、ほかの利用者が更新したあとの値
export const CONFLICT_ROW_NO = 2;
export const CONFLICT_ROW_NAME = 'サンプル商品 B';
export const LATEST_ROW: Partial<ErrorSampleRow> = {
  qty: 95,
  ksnsha: 'sample03',
};

// サーバーのチェックエラーのメッセージ（画面上部・一覧の上部・右ペインの上部）
export const TOP_MESSAGES: readonly string[] = [
  'この計画は締め処理が済んでいるため、保存できません。',
  '取扱が終わった商品は、明細に登録できません。（明細 No 2：商品）',
];
export const LIST_MESSAGES: readonly string[] = [
  '明細 No 3 は承認済みのため、削除できません。',
];
export const PANE_MESSAGES: readonly string[] = [
  '数量の合計が、計画の上限を超えています。',
];
// 更新競合（コレクション画面）で一覧の上部に出すメッセージ
export const COLLECTION_CONFLICT_MESSAGES: readonly string[] = [
  `明細 No ${CONFLICT_ROW_NO} はほかの利用者が先に更新したため、保存していません。最新の値を表示しました。`,
];

// 一覧のセル・行に出すエラー（画面上部のメッセージに対応するセル・一覧の上部のメッセージに対応する行・更新競合の行）
export const TOP_GRID_ERRORS: GridErrors = {
  cells: new Map([
    [
      cellKey(CONFLICT_ROW_NO, 'name'),
      '取扱が終わった商品は、明細に登録できません。',
    ],
  ]),
  rows: new Map(),
};
export const LIST_GRID_ERRORS: GridErrors = {
  cells: new Map(),
  rows: new Map([[3, '承認済みのため、削除できません。']]),
};
export const CONFLICT_GRID_ERRORS: GridErrors = {
  cells: new Map(),
  rows: new Map([
    [
      CONFLICT_ROW_NO,
      'ほかの利用者が先に更新したため、保存していません。最新の値を表示しました。',
    ],
  ]),
};

// トーストのメッセージ
export const TOAST_MESSAGES = {
  saveFailed: '保存できませんでした。画面のメッセージを確認してください。',
  deleteFailed: '削除できませんでした。画面のメッセージを確認してください。',
  emptyQty: '数量が未入力の明細があります。赤枠のセルを入力してください。',
  exportFailed: 'エクスポートに失敗しました。もう一度お試しください。',
  systemError:
    'エラーが発生しました。時間をおいてもう一度お試しください。（問い合わせ番号: 4bf92f3577b34da6a3ce929d0e0e4736）',
  forbidden:
    'この操作を行う権限がありません。（問い合わせ番号: 4bf92f3577b34da6a3ce929d0e0e4736）',
} as const;
