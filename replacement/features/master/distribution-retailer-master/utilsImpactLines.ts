// 登録・編集ペインの「登録したときに起きること」「更新したときに起きること」と、保存・削除の確認に出す文（React に依存しない）。
// 文の一覧は修正仕様 B の B17。saveImpactLines・saveConfirmLines・deleteConfirmLines は、
// 2026-11-29 の統合で utils.ts の行数を上限に収めるため utils.ts から移した（中身は変えていない）。
// 2026-11-30 に商流販売店代表（代表フラグ）を無くし、代表の付け替え・代表が決まっていない状態になることの文を消した（Q-03）

import type {
  RetailerPaneMode,
  SaveImpact,
  TradeSystemAlignment,
  TradeSystemPeriod,
} from './distributionRetailer.types';
import { THRESHOLD_UNIT, productClassName } from './constants';
import {
  CHANNEL_OPTIONS,
  RETAILER_OPTIONS,
  SALES_REP_OPTIONS,
  nameOf,
} from './masterOptions';
import { formatMonthRange, formatMonthRanges } from './utilsMonthRanges';
import type { DeleteSimulation } from './utilsRetailerSave';
import { isExtendingChange, isShorteningChange } from './utilsTradeSystemAlign';
import {
  formatThreshold,
  tradeSystemHistoryLines,
} from './utilsTradeSystemPeriods';

// 期間を合わせた理由（変わり方が 1 つのとき）
const ALIGNMENT_REASONS: Record<
  TradeSystemAlignment['changes'][number],
  string
> = {
  extendEnd: '計画期間が延びるため、取引制度区分の期間を延ばします',
  shortenEnd: '計画期間が短くなるため、取引制度区分の期間を短くします',
  extendStart:
    '計画期間の始まりが早くなるため、最初の取引制度区分の期間を前へ延ばします',
  shrinkStart:
    '計画期間の始まりが遅くなるため、まだ始まっていない取引制度区分の期間を縮めます',
};
// 変わり方が 2 つ以上のとき（1 つの計画単位の文は 1 つにまとめる）
const ALIGNMENT_MIXED_REASON =
  '計画期間が変わるため、取引制度区分の期間を合わせます';

/** 実販EDI実績・納価閾値の値の表示（例：0.50円） */
export const thresholdWithUnit = (value: string): string =>
  `${formatThreshold(value)}${THRESHOLD_UNIT}`;

/**
 * 取引制度区分の期間を合わせた文（計画単位ごとに 1 文）。
 * 延ばした・足した期間に実販EDI実績・納価閾値があるときは、同じ値で続くことを次の行に足す
 */
export const alignmentImpactLine = (
  alignment: TradeSystemAlignment,
  beforeText: string,
  afterText: string
): string => {
  const reason =
    alignment.changes.length === 1
      ? ALIGNMENT_REASONS[alignment.changes[0]]
      : ALIGNMENT_MIXED_REASON;
  const line = `計画単位 ${alignment.planUnitCode} の${reason}：${beforeText} → ${afterText}`;
  if (
    !isExtendingChange(alignment.changes) ||
    alignment.extendedThresholds.length === 0
  )
    return line;
  return `${line}\n延ばした期間の実販EDI実績・納価閾値は、元の期間と同じ値（${alignment.extendedThresholds.map(thresholdWithUnit).join('・')}）です。`;
};

/** 保存・削除の確認に出す、取引制度区分の期間が短くなる文（短くする・縮める計画単位があるときだけ。延ばすだけなら出さない） */
export const shortenedConfirmLines = (
  alignments: TradeSystemAlignment[]
): string[] => {
  const codes = alignments
    .filter((a) => isShorteningChange(a.changes))
    .map((a) => a.planUnitCode);
  return codes.length > 0
    ? [`計画単位 ${codes.join('・')} の取引制度区分の期間が短くなります。`]
    : [];
};

/** 新しい計画単位の商品分類の初期状態（Q-26。仮-08。登録のとき） */
export const NEW_PLAN_UNIT_OWNERS_LINE =
  '商品分類は、すべてこの商流販売店の担当にした状態で始めます。';
/** 同じ（移動先が新しい計画単位のとき） */
const MOVED_NEW_PLAN_UNIT_OWNERS_LINE =
  '移動先の新しい計画単位では、商品分類をすべてこの商流販売店の担当にした状態で始めます。';

// 商品分類の件数と名称（例：2件（AS茶系、AS水））
const productClassesText = (codes: string[]): string =>
  `${codes.length}件（${codes.map(productClassName).join('、')}）`;

/**
 * 計画単位の移動の、商品分類・移動元の文（R-07・R-08）。
 * 移動先が新しい計画単位のときは、付け直しの案内を出さない（商品分類はすべてこの商流販売店の担当で始めるため）
 */
export const movedProductClassLines = (impact: SaveImpact): string[] => {
  const released = impact.releasedProductClassCodes;
  if (released.length === 0)
    return [
      'この商流販売店が担当している商品分類はありません（外れる商品分類はありません）。',
    ];
  const lines = [
    `この商流販売店の商品分類 ${productClassesText(released)}が外れます。${impact.isNewPlanUnit ? '' : '移動先の計画単位ビューで付け直してください。'}`,
  ];
  if (impact.sourceUnownedProductClassCodes.length > 0)
    lines.push(
      `移動元の計画単位 ${impact.sourcePlanUnitCode} では、商品分類 ${productClassesText(impact.sourceUnownedProductClassCodes)}の担当が決まっていない状態になります。`
    );
  return lines;
};

/** 計画単位の移動で、移動先が新しい計画単位のとき・移動元を論理削除するときの文（R-04'・R-16） */
export const movedPlanUnitLines = (impact: SaveImpact): string[] => [
  ...(impact.isNewPlanUnit ? [MOVED_NEW_PLAN_UNIT_OWNERS_LINE] : []),
  ...(impact.deletedPlanUnitCode
    ? [
        `移動元の計画単位 ${impact.deletedPlanUnitCode} は、構成する商流販売店が 0 件になるため削除します。`,
      ]
    : []),
];

/** チャネルを変えるときの文（編集。R-31・R-32） */
export const channelChangeLines = (impact: SaveImpact): string[] => {
  const change = impact.channelChange;
  if (!change) return [];
  return [
    `販売店 ${nameOf(RETAILER_OPTIONS, change.retailerCode)} のチャネルを ${nameOf(CHANNEL_OPTIONS, change.before)} から ${nameOf(CHANNEL_OPTIONS, change.after)} に変えます（プライベートコード変換マスタを更新します）。`,
    ...(impact.channelChangeCount > 0
      ? [
          `同じ販売店のほかの商流販売店 ${impact.channelChangeCount}件のチャネルも変わります。`,
        ]
      : []),
  ];
};

/** プライベートコード変換マスタに無い販売店を登録するときの文（登録。R-30） */
export const newPrivateCodeEntryLines = (impact: SaveImpact): string[] =>
  impact.newPrivateCodeEntry
    ? [
        `販売店 ${nameOf(RETAILER_OPTIONS, impact.newPrivateCodeEntry.retailerCode)} をプライベートコード変換マスタに登録します（チャネル：${nameOf(CHANNEL_OPTIONS, impact.newPrivateCodeEntry.channelCode)}）。`,
      ]
    : [];

/** 営業担当をそろえる文（編集。R-40） */
export const salesRepChangeLines = (impact: SaveImpact): string[] =>
  impact.salesRepChange
    ? [
        `計画単位 ${impact.salesRepChange.planUnitCode} のほかの商流販売店 ${impact.salesRepChange.count}件の営業担当も ${nameOf(SALES_REP_OPTIONS, impact.salesRepChange.salesRepCode)} に変わります。`,
      ]
    : [];

/** 保存の確認に出す、チャネル・営業担当・計画単位の論理削除の要点（1 件 1 行） */
export const channelSalesRepDeleteConfirmLines = (
  impact: SaveImpact
): string[] => {
  const lines: string[] = [];
  if (impact.channelChange)
    lines.push(
      impact.channelChangeCount > 0
        ? `同じ販売店のほかの商流販売店 ${impact.channelChangeCount}件のチャネルも変わります。`
        : `販売店 ${nameOf(RETAILER_OPTIONS, impact.channelChange.retailerCode)} のチャネルを変えます。`
    );
  if (impact.salesRepChange)
    lines.push(
      `計画単位 ${impact.salesRepChange.planUnitCode} のほかの商流販売店 ${impact.salesRepChange.count}件の営業担当も変わります。`
    );
  if (impact.deletedPlanUnitCode)
    lines.push(
      `計画単位 ${impact.deletedPlanUnitCode} を削除します（構成する商流販売店が 0 件になるため）。`
    );
  return lines;
};

/** 削除の確認に足す、計画単位を論理削除する文 */
export const deletedPlanUnitConfirmLines = (
  deletedPlanUnitCode: string
): string[] =>
  deletedPlanUnitCode
    ? [
        `計画単位 ${deletedPlanUnitCode} は、構成する商流販売店が 0 件になるため削除します。`,
      ]
    : [];

/** 入る計画単位の表示（新しい計画単位はコードが決まっていないため、言葉で出す） */
const targetPlanUnitLabel = (impact: SaveImpact): string =>
  impact.isNewPlanUnit ? '新しい計画単位' : impact.targetPlanUnitCode;

// 取引制度区分の期間の並びの表示（無ければ「設定なし」）
const periodsText = (periods: TradeSystemPeriod[]): string =>
  tradeSystemHistoryLines(periods).join('、') || '設定なし';

/**
 * 新しい計画単位になり、取引制度区分を選ぶ必要があるか。
 * 計画期間が入力済みで、登録する期間が取れないとき（計画終了月が操作時点の年月より前の商流販売店を移したとき）は選ばない
 */
export const needsNewTradeSystem = (impact: SaveImpact | null): boolean =>
  impact !== null &&
  impact.hasPlanUnit &&
  impact.isNewPlanUnit &&
  (impact.createdPeriodRange !== null || !impact.isPlanPeriodEntered);

// 新しい計画単位に登録する取引制度区分の期間の説明
const newPlanUnitPeriodLine = (
  mode: RetailerPaneMode,
  impact: SaveImpact
): string => {
  if (impact.createdPeriodRange)
    return `取引制度区分は、選んだ値を ${formatMonthRange(impact.createdPeriodRange)} で登録します。`;
  if (!impact.isPlanPeriodEntered)
    return mode === 'create'
      ? '取引制度区分は、選んだ値を 計画開始月〜計画終了月 で登録します。'
      : '取引制度区分は、選んだ値を 操作時点の年月〜計画終了月 で登録します。';
  return '計画終了月が操作時点の年月より前のため、取引制度区分は登録しません。';
};

/**
 * 登録したときに起きること・更新したときに起きること（ペインの下部に並べる文。入力に応じてその場で出す）。
 * 文の並びは修正仕様 B の B17。1 つの文に 2 行あるとき（閾値が同じ値で続く知らせ）は改行でつなぐ
 */
export const saveImpactLines = (
  mode: RetailerPaneMode,
  impact: SaveImpact
): string[] => {
  const lines: string[] = [];
  const action = mode === 'create' ? '登録' : '更新';
  const newPeriodLine = newPlanUnitPeriodLine(mode, impact);

  if (!impact.hasPlanUnit) {
    lines.push(
      '計画単位は持ちません（自販機のレコード）。取引制度区分・商品分類は対象外です。'
    );
  } else if (impact.isMoved) {
    lines.push(
      `計画単位が ${impact.sourcePlanUnitCode} から ${targetPlanUnitLabel(impact)} に変わります（計画単位の移動）。`
    );
    lines.push(...movedProductClassLines(impact));
    lines.push(
      impact.isNewPlanUnit
        ? `移動先は新しい計画単位です（計画単位コードは${action}時に採番）。${newPeriodLine}`
        : `取引制度区分は、移動先の計画単位 ${impact.targetPlanUnitCode} の設定になります。`
    );
    lines.push(...movedPlanUnitLines(impact));
  } else if (impact.isNewPlanUnit) {
    lines.push(
      `新しい計画単位を作ります（計画単位コードは${action}時に採番）。${newPeriodLine}`
    );
    lines.push(NEW_PLAN_UNIT_OWNERS_LINE);
  } else if (mode === 'create') {
    lines.push(
      `計画単位 ${impact.targetPlanUnitCode} に入ります。取引制度区分はこの計画単位の設定を引き継ぎます。`
    );
  } else {
    lines.push(`計画単位（${impact.targetPlanUnitCode}）は変わりません。`);
  }

  // 計画期間に合わせて取引制度区分の期間を延ばす・短くする・縮める（計画単位ごとに 1 文）
  impact.alignments.forEach((alignment) => {
    lines.push(
      alignmentImpactLine(
        alignment,
        periodsText(alignment.before),
        periodsText(alignment.after)
      )
    );
  });
  // 期間が 1 行も無い計画単位で、延ばせずに未設定になる期間
  impact.unsetTradeSystems.forEach((unset) => {
    lines.push(
      `計画単位 ${unset.planUnitCode} で取引制度区分が未設定の期間ができます：${formatMonthRanges(unset.ranges)}。計画単位ビューで設定してください。`
    );
  });
  lines.push(...channelChangeLines(impact));
  lines.push(...salesRepChangeLines(impact));
  // 登録で、プライベートコード変換マスタに無い販売店を登録する
  if (mode === 'create') lines.push(...newPrivateCodeEntryLines(impact));
  return lines;
};

/**
 * 保存の前の確認に出す要点（計画単位の移動・取引制度区分の短縮〔始まりが遅くなって縮めるときを含む。延ばすだけは出さない〕・
 * 未設定になる期間・チャネルの一括変更・営業担当をそろえること・計画単位の論理削除）。
 * 空なら確認は出さない。詳しい内容はペインの下部で見せるため、ここは 1 件 1 行にまとめる
 */
export const saveConfirmLines = (impact: SaveImpact): string[] => {
  const lines: string[] = [];
  if (impact.isMoved)
    lines.push(
      `計画単位が ${impact.sourcePlanUnitCode} から ${targetPlanUnitLabel(impact)} に変わります。${
        impact.releasedProductClassCodes.length > 0
          ? `商品分類 ${impact.releasedProductClassCodes.length}件が外れます。`
          : ''
      }`
    );
  // 延ばすだけのときは確認に出さない（ペインの下部で知らせる）
  lines.push(...shortenedConfirmLines(impact.alignments));
  if (impact.unsetTradeSystems.length > 0)
    lines.push(
      `取引制度区分が未設定の期間ができます（${impact.unsetTradeSystems
        .map((u) => `${u.planUnitCode}：${formatMonthRanges(u.ranges)}`)
        .join('、')}）。`
    );
  lines.push(...channelSalesRepDeleteConfirmLines(impact));
  return lines;
};

/** 削除の確認に、メッセージの後ろに足す文（論理削除する計画単位・取引制度区分の期間が短くなる計画単位） */
export const deleteConfirmLines = (simulation: DeleteSimulation): string[] => [
  ...deletedPlanUnitConfirmLines(simulation.deletedPlanUnitCode),
  ...shortenedConfirmLines(simulation.alignments),
];
