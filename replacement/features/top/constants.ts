// TOP 画面（TopDashboard）の定数（期間・見出しの名前・カードの見た目）。

// ===== 期間 =====
export const DAY_MS = 86400000;
// 掲載日がこの期間内の ToDo を「新着」として扱う
export const TODO_NEW_PERIOD_MS = 7 * DAY_MS;
// 完了済の ToDo を表示する日数（完了日時の日付から 30 日以内を表示し、31 日以上たったものは出さない）
export const TODO_COMPLETED_DISPLAY_DAYS = 30;

// ===== サマリ一覧（統括本部用） =====
// 総件数（合計）行のカテゴリ名
export const SUMMARY_TOTAL_CATEGORY = '総件数';
// 表示する月の X 月からのずれ。販売計画は X-1 月〜X+2 月の4か月分、支払は X 月だけを表示する
export const SUMMARY_PLAN_MONTH_OFFSETS = [-1, 0, 1, 2];
export const SUMMARY_PAYMENT_MONTH_OFFSETS = [0];

// ===== カード（ToDo／お知らせ）の見た目 =====
// ToDo 一覧・お知らせの 2 つのタブで同じ見た目にするため、ここに集約する。
// カード外枠。開いている間は青枠・薄い青背景、閉じている間だけホバーで強調する。
// （AccordionItem 既定の border-b／last:border-b-0 は全周の枠線で上書きする）
export const CARD_ITEM_CLASS =
  'relative rounded-lg border border-gray-200 bg-white shadow-sm last:border-b transition-colors data-[state=open]:border-blue-400 data-[state=open]:bg-blue-50 data-[state=closed]:hover:border-blue-300 data-[state=closed]:hover:bg-gray-50';

// カード上部（バッジ・日時・タイトル・プレビュー）の開閉トリガー。
// min-w-0：flex 子要素の button が長いプレビュー文の幅まで伸びてカードからはみ出すのを防ぎ、
// タイトル・プレビューの truncate（…省略）と右端のシェブロンを効かせる。
export const CARD_TRIGGER_CLASS =
  'min-w-0 items-start gap-2 p-3 rounded-lg font-normal hover:no-underline';

// 展開部の小見出し（本文・遷移先）
export const DETAIL_LABEL_CLASS = 'text-xs text-gray-500 mb-0.5';

// カードの右上に常に置く操作ボタン（ToDo の「完了にする」・お知らせの「既読にする」）。
// 開閉トリガーの外側に置き、上段の右端（シェブロンの左隣）に重ねる
const CARD_ACTION_BASE_CLASS =
  'absolute top-2.5 right-9 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border transition-colors';
export const CARD_ACTION_BUTTON_CLASS = `${CARD_ACTION_BASE_CLASS} border-green-600 bg-white text-green-700 hover:bg-green-50 focus:outline-none focus:ring-2 focus:ring-blue-500`;

// 操作済み（お知らせの「既読」）の表示。灰色で、押すと元に戻す（お知らせは未読に戻す）
export const CARD_ACTION_DONE_CLASS = `${CARD_ACTION_BASE_CLASS} border-gray-300 bg-gray-100 text-gray-500 hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-blue-500`;

// 0 件のときの文言（画面設計標準の文言。EV-03・EV-04 の例外処理）
export const EMPTY_MESSAGE = '該当するデータがありません。';

// 並び替え切替（セグメント）の項目。選択中は青塗り（→ 01 トグル）。ToDo とお知らせで共通
export const SORT_ITEM_CLASS =
  'h-7 px-2.5 text-xs font-normal bg-white text-gray-600 hover:bg-gray-50 data-[state=on]:bg-blue-600 data-[state=on]:text-white';
