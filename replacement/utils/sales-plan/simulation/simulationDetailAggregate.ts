// 販売計画シミュレーション（集計）パターン別集計表向け ─ 詳細グリッド実集計ユーティリティ
// シミュレーション（詳細）グリッドの各明細行（ProductData 互換）を、パターンごとの
// 「集計確度選択（確定/A/B/C）」で絞り込んで合算し、表示項目ドリルダウン
// （AggregationItemTreeTable）へ渡す valueFor を生成する。
//
// 【全項目を表示するための算出方針】
// 詳細グリッドは補足2-1/2-2 の簡易P/L（社外売上高・NET売上高・管理利益額・拡売費①②）のみを
// 行単位で保持し、補足3-1 のフルP/L（量経追加口・条件口・売上原価・センターフィ・ロケ補填・
// 売買差益・直接固定費 等）は保持しない。そこで計画詳細（マージン率固定）と同じダミーデータ
// （aggregationSourceData）と計算式（aggregationCalc の computeForMonths）から、社外売上高に対する
// 各中間項目の構成比を求め、詳細グリッドの確度絞り込み後の実集計値へ適用してフルP/Lを再構成する。
//   ・函数／社外売上高／納品金額／拡売費①② … 詳細グリッドの実入力を集計（確度連動）
//   ・量経追加口／条件口／売上原価／ロケ補填 … 計画詳細ダミーデータ由来の対社外売上高比で按分
//   ・センターフィ … 詳細の行と同じ既定の設定（DEFAULT_COMMON_RATE_SETTINGS）と算出基準（PB商品を除く／含む）で算出
//   ・売上連動拡売費／直接固定費 … 実拡売費①②合計を計画詳細の内訳比で按分
//   ・管理利益 … 補足3-1 の全チェーン（売買差益 − 直接固定費）で算出
// これにより全項目が値を持ち、かつ確度選択・詳細入力に連動して変化する。
// ※ 管理利益は補足3-1 のフル定義（計画詳細と同一）で算出するため、詳細グリッドの簡易
//   「管理利益額（＝社外売上高−拡売費①②）」とは値が異なる。

import type { AggTreeNodeRef } from '@/types/aggregation';
import type { AggAmounts } from '@/utils/sales-plan/common/aggregationCalc';
import { computeMonthsRange } from '@/utils/sales-plan/common/aggregationCalc';
import { DEFAULT_COMMON_RATE_SETTINGS } from '@/constants/commonRateSettings';
import { isPBProduct } from '@/utils/sales-plan/common/aggregationAxisMapping';
import { computeCommonRateAmount } from '@/utils/sales-plan/common/commonRateAmounts';
import type { AggregationSource } from '@/types/aggregation';
import { makeTreeValueFor } from '@/utils/sales-plan/common/aggregationTreeValue';
import { managementClassFromCode } from '@/utils/common/expenseRelations';

// 集計に必要な項目のみ参照する緩い行型（ProductData と構造互換）。
export interface SimulationDetailRow {
  probability?: string; // 確度（確定/A/B/C/反映済/不採用）
  _isHeader?: boolean; // 合計・グループ見出し行
  plan?: string; // 計画函数
  quantity?: string; // 入数
  planPrice?: string; // 納価
  externalSales?: string; // 社外売上高（算出済・3桁区切り文字列）
  metaBrand?: string; // メタブランド（センターフィの PB 商品の判定に使う）
  managementProfitAmount?: string; // 管理利益額（算出済＝社外売上高−拡売費①②／簡易P/L）
  exp1PlannedAmountBefore?: string; // 拡売費①計画金額
  exp1ManagementClass?: string; // 拡売費①管理区分
  exp1ManagementCode?: string; // 拡売費①管理コード（管理区分が空のときの判定用）
  exp2PlannedAmountBefore?: string; // 拡売費②計画金額
  exp2ManagementClass?: string; // 拡売費②管理区分
  exp2ManagementCode?: string; // 拡売費②管理コード（管理区分が空のときの判定用）
}

// パターンごとの集計確度選択（確定/A/B/C）。
export interface ConfidenceSelection {
  fixed: boolean; // 確定
  a: boolean;
  b: boolean;
  c: boolean;
}

// 集計オプション（計画詳細の集計エリアと同じ切替）
export interface SimulationAggregateOptions {
  aOnlyPromo?: boolean; // 「A口のみ集計」
}

// 「A口のみ集計」の対象管理区分。計画詳細の集計（aggregationCalc の「A口のみ集計」）と同じ、
// 売上連動拡売費A口・拡売費(固定費)A口の2費目（共通対応方針P31。対象費目は計画詳細の結論に合わせる）。
export const A_ONLY_PROMO_CLASSES: readonly string[] = [
  '売上連動拡売費A口',
  '拡売費(固定費)A口',
];

// 管理区分（空なら管理コードの接頭辞）が「A口のみ集計」の対象か
export const isAOnlyPromoTarget = (cls?: string, code?: string): boolean =>
  A_ONLY_PROMO_CLASSES.includes(cls || managementClassFromCode(code ?? ''));

// 3桁区切り・符号付きの文字列を数値へ。空/NaN は 0。
const num = (v?: string): number => {
  if (v == null) return 0;
  const n = Number(String(v).replace(/[,\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

// 選択された確度ラベルの集合。
const selectedProbabilities = (sel: ConfidenceSelection): Set<string> => {
  const s = new Set<string>();
  if (sel.fixed) s.add('確定');
  if (sel.a) s.add('A');
  if (sel.b) s.add('B');
  if (sel.c) s.add('C');
  return s;
};

// 詳細グリッドが持たない中間項目を按分するための構成比（対社外売上高の比と、拡売費の内訳比）。
// 画面が渡す（モックでは計画詳細(マージン率固定)と同じダミーデータから求める。実システムでは API から受け取る）。
export interface SimulationRatios {
  /** 量経追加口 / 社外売上高 */
  volumeAdd: number;
  /** 条件口 / 社外売上高 */
  condition: number;
  /** 売上原価 / 社外売上高 */
  cost: number;
  /** ロケ補填 / 社外売上高 */
  locFill: number;
  /** 売上連動拡売費 / 拡売費（売上連動＋直接固定） */
  salesLinkedShare: number;
  /** 自販機関連費 / 直接固定費 */
  vendingInFixedShare: number;
}

// 集計ソースの12か月分の集計から構成比を求める。
export const simulationRatiosOf = (
  source: AggregationSource
): SimulationRatios => {
  const total: AggAmounts = computeMonthsRange(
    source,
    [...Array(12).keys()],
    {}
  );
  const ratioToExt = (part: number): number =>
    total.extSales ? part / total.extSales : 0;
  const promoTotal = total.salesLinked + total.directFixed;
  return {
    volumeAdd: ratioToExt(total.volumeAdd),
    condition: ratioToExt(total.condition),
    cost: ratioToExt(total.cost),
    locFill: ratioToExt(total.locFill),
    salesLinkedShare: promoTotal ? total.salesLinked / promoTotal : 0,
    vendingInFixedShare: total.directFixed
      ? total.vendingRelated / total.directFixed
      : 0,
  };
};

// 選択確度で絞った明細行を合算し、補足3-1 のフルP/L（AggAmounts）を再構成する（テスト用に export）。
export const aggregateSimulationDetail = (
  rows: SimulationDetailRow[],
  sel: ConfidenceSelection,
  ratios: SimulationRatios,
  options: SimulationAggregateOptions = {}
): AggAmounts => {
  const probs = selectedProbabilities(sel);
  let func = 0;
  let extSales = 0;
  let deliveryAmount = 0;
  // センターフィの算出基準（PB商品を除く）用の合計
  let extSalesExcludingPB = 0;
  let deliveryExcludingPB = 0;
  let promo = 0; // 実入力の拡売費①②合計
  for (const r of rows) {
    if (r._isHeader) continue; // 見出し・合計行は集計対象外
    if (!r.probability || !probs.has(r.probability)) continue; // 未選択確度は除外
    const fn = num(r.plan);
    func += fn;
    const rowExtSales = num(r.externalSales);
    extSales += rowExtSales;
    // 納品金額＝納価×入数×函数（詳細グリッドの補足2-2 と同一導出）
    const rowDelivery = num(r.planPrice) * num(r.quantity) * fn;
    deliveryAmount += rowDelivery;
    if (!isPBProduct(r.metaBrand ?? '')) {
      extSalesExcludingPB += rowExtSales;
      deliveryExcludingPB += rowDelivery;
    }
    // 拡売費＝拡売費①＋②（詳細グリッドの実入力）。A口のみ集計時は対象管理区分の金額だけを合算する
    const exp1 = num(r.exp1PlannedAmountBefore);
    const exp2 = num(r.exp2PlannedAmountBefore);
    promo += options.aOnlyPromo
      ? (isAOnlyPromoTarget(r.exp1ManagementClass, r.exp1ManagementCode)
          ? exp1
          : 0) +
        (isAOnlyPromoTarget(r.exp2ManagementClass, r.exp2ManagementCode)
          ? exp2
          : 0)
      : exp1 + exp2;
  }

  // 詳細グリッドが持たない中間項目は、計画詳細のダミーデータ由来の構成比で按分（補足3-1 計算式）。
  const volumeAdd = extSales * ratios.volumeAdd;
  const condition = extSales * ratios.condition;
  const cost = extSales * ratios.cost;
  const sales = extSales - volumeAdd - condition; // 売上高＝社外売上高−量経追加口−条件口
  const netProfit = sales - cost; // 売上総利益＝売上高−売上原価
  // センターフィ：詳細の行（simulationManagementProfitOf）と同じ既定の設定・算出基準で求める
  const centerFee = computeCommonRateAmount(
    DEFAULT_COMMON_RATE_SETTINGS.centerFee,
    {
      extSalesAll: extSales,
      extSalesExcludingPB,
      deliveryAll: deliveryAmount,
      deliveryExcludingPB,
    }
  );
  const locFill = extSales * ratios.locFill;
  const variableCost = centerFee + locFill; // 変動費＝センターフィ＋ロケ補填
  const tradeProfit = netProfit - variableCost; // 売買差益＝売上総利益−変動費
  // 実入力の拡売費①②合計を、売上連動／直接固定（さらに固定費／自販機関連費）へ計画詳細比率で按分。
  const salesLinked = promo * ratios.salesLinkedShare;
  const directFixed = promo - salesLinked;
  const vendingRelated = directFixed * ratios.vendingInFixedShare;
  const fixed = directFixed - vendingRelated;
  const mgmtProfit = tradeProfit - directFixed; // 管理利益＝売買差益−直接固定費（補足3-1）

  return {
    func,
    extSales,
    deliveryAmount,
    volumeAdd,
    condition,
    sales,
    cost,
    netProfit,
    // 口別（A/B/本社口）内訳は詳細グリッドに無いため計へ集約し、口別は 0。
    salesLinkedA: 0,
    salesLinkedB: 0,
    salesLinkedH: 0,
    salesLinked,
    centerFee,
    locFill,
    variableCost,
    tradeProfit,
    fixedA: 0,
    fixedB: 0,
    fixedH: 0,
    fixed,
    // 自販機関連費（コラム/リース/販売器具費）の内訳も無いため計へ集約。
    column: 0,
    lease: 0,
    equip: 0,
    vendingRelated,
    directFixed,
    mgmtProfit,
    promo: salesLinked + directFixed, // 拡売費（＝実入力の拡売費①②合計）
    // 年契基本分・取組強化マージン（補足4-1）はシミュレーション集計では扱わないため 0。
    // 詳細グリッドは3項目の設定条件を持たず、算出の分母（PB除く社外売上高等）も再現できない。
    annualContractAmount: 0,
    incentiveAmount: 0,
    salesUnitPrice: func ? (extSales - volumeAdd) / func : 0,
    mgmtProfitRate: sales ? mgmtProfit / sales : 0,
    tradeProfitRate: sales ? tradeProfit / sales : 0,
    volumeAddRateAgg: extSales ? volumeAdd / extSales : 0,
    salesLinkedRate: extSales ? salesLinked / extSales : 0,
  };
};

// 詳細グリッド行＋確度選択から、AggregationItemTreeTable 用の valueFor を生成する。
// 表示整形・予算/前年の係数導出は既存 makeTreeValueFor と共通化し、計画詳細（詳細タブ）と
// 同一の見え方・全項目表示にする。
export const makeSimulationTreeValueFor = (
  rows: SimulationDetailRow[],
  sel: ConfidenceSelection,
  ratios: SimulationRatios,
  displayUnit: 'yen' | 'thousand' = 'yen',
  options: SimulationAggregateOptions = {}
): ((row: AggTreeNodeRef, columnKey: string) => string | number) =>
  makeTreeValueFor(
    aggregateSimulationDetail(rows, sel, ratios, options),
    displayUnit
  );
