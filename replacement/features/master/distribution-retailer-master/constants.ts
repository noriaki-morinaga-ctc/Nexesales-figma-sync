// 商流販売店関連マスタ画面の定数（画面名・操作時点の年月・区分の表示・月別バーの色・画面ごとの文言、
// 画面の骨組み〔表示の切替・表示基準月〕・一覧・計画単位ビューで使う ID・保存キー・理由の文）。

import { PRODUCT_CLASS_CODE_NAME } from '@/constants/masterCodeNameOptions';
import type {
  BeverageBusinessCode,
  CodeName,
  MonthBarCell,
  TradeSystemCode,
} from './distributionRetailer.types';

/** 画面名（ヘッダー・メニュー・アップロード用シートのファイル名に出す。決定 Q-19。エンティティ名「商流販売店マスタ」は変えない） */
export const SCREEN_TITLE = '商流販売店関連マスタ';
/** メッセージに差し込む対象の名前 */
export const ENTITY_LABEL = '商流販売店';

/** 操作時点の年月（モックでは固定。実装ではシステム日付の年月） */
export const OPERATION_MONTH = '2026/11';

/** 計画単位コードの頭の文字と数字の桁数（例：P00012。システムが採番） */
export const PLAN_UNIT_CODE_PREFIX = 'P';
export const PLAN_UNIT_CODE_DIGITS = 5;

/** 枝番の名称の文字数の上限（全角 20 文字） */
export const BRANCH_NUMBER_NAME_MAX_LENGTH = 20;
/** 枝番の件数の上限（999 件）と枝番コードの桁数（001〜999。システムが採番。型・桁は定義書との突き合わせ待ち） */
export const BRANCH_NUMBER_MAX_COUNT = 999;
export const BRANCH_NUMBER_CODE_DIGITS = 3;

/** 取引制度区分設定ペインを開くボタンの名前とペインのタイトル（同じ文言。修正仕様の調整メモ §1-1） */
export const TRADE_SYSTEM_SETTING_LABEL = '取引制度・閾値設定';

/** 取引制度区分（月別バーは、続く月をまとめた帯に名称を書く。色だけに頼らないため） */
export const TRADE_SYSTEM_OPTIONS: {
  code: TradeSystemCode;
  name: string;
}[] = [
  { code: 'marginRateFixed', name: 'マージン率固定' },
  { code: 'netInput', name: 'NET入力' },
  { code: 'netFixed', name: 'NET固定' },
];

/**
 * 実販EDI実績・納価閾値（納価の差を許す片側の幅。円）の項目名・単位・桁（整数 5 桁・小数 2 桁まで＝0〜99999.99）。
 * 例：現行の 1 円（上下 0.5 円ずつ）は 0.50。上限のチェックは設けない（桁の上限だけ）
 */
export const THRESHOLD_FIELD_LABEL = '実販EDI実績・納価閾値';
export const THRESHOLD_UNIT = '円';
export const THRESHOLD_INTEGER_DIGITS = 5;
export const THRESHOLD_FRACTION_DIGITS = 2;

/** 取引制度区分が未設定のときの値と表示 */
export const TRADE_SYSTEM_UNSET_KEY = 'unset';
export const TRADE_SYSTEM_UNSET_LABEL = '未設定';
/** 計画単位を持たない行（自販機）の表示 */
export const NOT_APPLICABLE_LABEL = '対象外';
/** 表示基準月が計画期間の外の行に付ける表示 */
export const OUT_OF_PERIOD_LABEL = '期間外';

/** 取引制度区分の名称（コードから引く） */
export const tradeSystemName = (code: string): string =>
  TRADE_SYSTEM_OPTIONS.find((o) => o.code === code)?.name ?? '';

/** 商品分類（列はこの並びで出す。分類の正は商品分類マスタで、マスタの内容に合わせて列が増減する） */
export const PRODUCT_CLASS_OPTIONS: CodeName[] = PRODUCT_CLASS_CODE_NAME;

/** 商品分類の名称（コードから引く） */
export const productClassName = (code: string): string =>
  PRODUCT_CLASS_OPTIONS.find((o) => o.code === code)?.name ?? code;

/** 商品分類の列 ID（一覧・計画単位ビューで同じ形にする） */
export const productClassColumnId = (code: string): string =>
  `productClass-${code}`;

/** 飲料事業区分 */
export const BEVERAGE_BUSINESS_OPTIONS: {
  code: BeverageBusinessCode;
  name: string;
}[] = [
  { code: 'common', name: '共通' },
  { code: 'asahi', name: 'アサヒ' },
  { code: 'calpis', name: 'カルピス' },
];

/** 手売り／自販機の表示 */
export const SALES_TYPE_LABEL = {
  direct: '手売り',
  vending: '自販機',
} as const;

/** 手売り／自販機の項目名（一覧の列・右ペインの項目・メッセージで同じ名前を使う） */
export const SALES_TYPE_FIELD_LABEL = '手売り／自販機';

/** 商流（商流マスタの商流）を選ぶ項目の名前。二次店で選ぶ（三次店担当者・二次店の担当者は出さない。C13・M-13） */
export const TRADE_ROUTE_FIELD_LABEL = '二次店';

/** 区分の表示（一覧の値と、右ペインの選択肢の両方に使う） */
export const ADDITIONAL_BILLING_LABEL = { on: '有', off: '無' } as const;
export const CENTER_FEE_LABEL = { on: '対象', off: '対象外' } as const;
export const KEY_CUSTOMER_LABEL = { on: '重点', off: '通常' } as const;

/** 一覧の記号（扱う商品分類） */
export const MARK_ON = '〇';

/** 月別バーに並べる月数と、表示基準月の前に見せる月数 */
export const MONTH_BAR_LENGTH = 24;
export const MONTH_BAR_LEAD_MONTHS = 5;

/** 月別バーの色（Tailwind の標準色。クラス名は組み立てず、完全な形で持つ） */
export const MONTH_BAR_STATE_CLASS: Record<MonthBarCell['state'], string> = {
  marginRateFixed: 'bg-blue-100 text-blue-900',
  netInput: 'bg-amber-100 text-amber-900',
  netFixed: 'bg-teal-100 text-teal-900',
  unset: 'bg-red-100 text-red-800',
  outside: 'bg-gray-200 text-gray-600',
};

/**
 * 画面ごとの文言。共通メッセージ一覧（docs/基本設計書/tools/specs/messages.cjs）にあって
 * constants/masterMessages（型1 用の生成物）に無い ID は、同じ文言をここに書く
 */
export const SCREEN_MESSAGES = {
  // 未保存の入力の破棄（右ペインの共通の確認と同じ文言。計画単位ビューの未保存の変更にも使う）
  discardTitle: '入力内容の破棄の確認',
  discardDescription:
    '入力中の内容は保存されていません。破棄してよろしいですか？',
  // 使われている商流販売店の削除（MSG-E-017「{0}は{1}で使用されているため、{2}できません。」）
  inUseTitle: '削除できません',
  inUseGuide: '取引を終えるときは、編集で計画終了月を入力してください。',
  // 商品分類の保存（MSG-S-001「{0}を保存しました。」）
  productClassSaved: '商品分類を保存しました。',
} as const;

/**
 * 状態により入力できない項目の案内（MSG-I-006「{0}のため、{1}は変更できません。」の文言）。
 * 画面の使い方を説明する固定の文（説明文）は置かず、操作できない理由だけをこの形で出す
 */
export const lockedReasonMessage = (reason: string, field: string): string =>
  `${reason}のため、${field}は変更できません。`;

/** 使われている商流販売店を削除しようとしたときの文（MSG-E-017 の文言） */
export const inUseMessage = (target: string): string =>
  `${target}は計画・支払で使用されているため、削除できません。`;

// ---- 画面の骨組み（表示の切替・表示基準月）・一覧・計画単位ビュー ----

/** 表示の切替（本文の上の 1 行目）。一覧と計画単位ビュー */
export const MASTER_VIEWS = ['list', 'planUnit'] as const;
export type MasterView = (typeof MASTER_VIEWS)[number];
export const VIEW_OPTION_LABEL: Record<MasterView, string> = {
  list: '商流販売店一覧',
  planUnit: '計画単位ビュー',
};
/** 計画単位を一度も開いていない間、「計画単位ビュー」を押せない理由 */
export const PLAN_UNIT_VIEW_DISABLED_REASON =
  '一覧の計画単位コードをクリックすると表示できます。';

/** 表示基準月・全期間表示の入力欄の ID（画面を開いたときのフォーカス先にも使う） */
export const VIEW_BASE_MONTH_ID = 'distribution-retailer-view-base-month';
export const VIEW_ALL_PERIODS_ID = 'distribution-retailer-view-all-periods';

/** ツールチップの待ち時間（ミリ秒。出るまで・消えるまで。一覧と計画単位ビューでそろえる） */
export const GRID_TOOLTIP_SHOW_DELAY = 300;
export const GRID_TOOLTIP_HIDE_DELAY = 5000;

/** 参照のみの権限で、行の操作が押せない理由 */
export const VIEWER_EDIT_REASON = '参照のみの権限のため、編集できません。';
export const VIEWER_DELETE_REASON = '参照のみの権限のため、削除できません。';

/**
 * 計画終了済みの行の商品分類を変えられない理由（MSG-I-006 の形。仕様 A §5.2 の文のまま。
 * lockedReasonMessage は「{0}のため」とつなぐため「過ぎているのため」になり使えない）
 */
export const PLAN_ENDED_PRODUCT_CLASS_REASON =
  '計画終了月を過ぎているため、商品分類は変更できません。';

/** 取引制度区分の帯（月別バー）の、計画期間の外の月の文字 */
export const MONTH_BAR_OUTSIDE_LABEL = '計画期間の外';
/** 月別バーの凡例の数字の説明 */
export const MONTH_BAR_COUNT_NOTE =
  '下の数字＝その月に計画期間内の商流販売店の数';

/** 一覧の列状態の保存キー（v5：商流販売店代表の列を消した。v4：見出しを 2 段にし、枝番・計画単位コードを三次店企業名称の右へ動かした） */
export const LIST_COLUMN_STATE_KEY =
  'master.distribution-retailer-master.list.columnState.v5';
/** 計画単位ビューの列状態の保存キー（v5：初期表示を自動調整にした〔UX-225〕。v4：商流販売店代表の列を消した。v3：名称の列のフィルタ・商品分類の見出しを変えた） */
export const PLAN_UNIT_COLUMN_STATE_KEY =
  'master.distribution-retailer-master.planUnit.columnState.v5';
