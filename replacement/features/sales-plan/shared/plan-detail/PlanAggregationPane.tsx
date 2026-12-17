import React, { useState, useMemo, useEffect, useRef } from 'react';
import { RotateCcw } from 'lucide-react';

import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { RightPane } from '@/components/ui/right-pane';
import { MultiCombobox } from '@/components/ui/multi-combobox';
import {
  AggregationFilter,
  type ExcludePair,
} from '@/features/sales-plan/shared/common/AggregationFilter';
import {
  META_BRAND_OPTIONS,
  CONTAINER_CAPACITY_OPTIONS,
} from '@/constants/aggregationAxisMaster';
import {
  computePeriods,
  computeMonthsRange,
  monthsForPeriod,
  displayOf,
  type AggAmounts,
  type ExpenseMonthBasis,
} from '@/utils/sales-plan/common/aggregationCalc';
import { EMPTY_AGGREGATION_SOURCE } from '@/constants/aggregationSourceData';
import type { AggregationSource } from '@/types/aggregation';
import {
  canViewActualCost,
  resolveCostAxis,
  type CostAxis,
} from '@/utils/sales-plan/common/costUnitPrice';
import { DEFAULT_COMMON_RATE_SETTINGS } from '@/constants/commonRateSettings';
import { DEFAULT_TARGET_MONTH_IDX0 } from '@/constants/defaultAggregationSource';
import {
  useResizableHeight,
  ResizeHandle,
} from '@/components/ui/resizable-panel';
import { makeTreeValueFor } from '@/utils/sales-plan/common/aggregationTreeValue';
import { AggregationItemTreeTable } from '@/features/sales-plan/shared/common/AggregationItemTreeTable';
import { AnnualTotalTab, AnnualTotalLegend } from './AnnualTotalTab';
import { CostAxisToggle } from './CostAxisToggle';
import { HeaderDivider } from '@/components/shared/common/HeaderDivider';
import {
  PromotionCostTotalTab,
  PromotionCostTotalLegend,
} from './PromotionCostTotalTab';
import {
  FORM_LABEL_CLASS,
  BUTTON_STYLES,
  BUTTON_BASE,
} from '@/styles/commonStyles';
import { monthIndex0Of } from '@/utils/common/yearMonth';
import {
  PLAN_DETAIL_DIGITS,
  formatPlanRate,
} from '@/utils/sales-plan/common/planDetailNumberFormat';
import { KpiCard } from '@/features/sales-plan/shared/common/KpiCard';
import {
  PlanAggregationConditionBar,
  PLAN_CARD_TITLE_CLASS,
  PlanAggregationViewSwitch,
  type PlanAggDisplayUnit,
  type PlanAggPeriod,
  type PlanAggView,
} from './PlanAggregationConditionBar';
import { usePlanAggPeriod } from './usePlanAggPeriod';

interface PlanAggregationPaneProps {
  // 対象年月（販売計画エリアの対象年月。集計値・「○月」表記を駆動する）
  targetYearMonth?: string;
  // 集計対象設定ペインの開閉。右ペインは画面で常に1つのみ表示するため、
  // 他の右ペインと同様に親画面（closeAllRightPanes／togglePane）で管理する。
  // 未指定時は本コンポーネント内で開閉を保持する（単体利用時のフォールバック）。
  aggFilterPaneOpen?: boolean;
  onToggleAggFilterPane?: () => void;
  onCloseAggFilterPane?: () => void;
  // 集計ソース（販売計画(詳細)・拡売費計画グリッド由来）。未指定時は空＝全項目0。
  source?: AggregationSource;
  // 詳細タブの項目ドリルダウンの開閉状態を localStorage へ保存するときのキー（画面ごとに一意）。
  // 省略時は保存せず、従来どおり常に全て折りたたんだ状態で表示する。
  expandStateKey?: string;
  // 年間集計・拡売費集計タブの基準月も対象年月に連動させるか（計画詳細の手売り2画面で指定）。
  // 未指定時は各タブ内の累計月選択で基準月を選ぶ。
  linkTotalTabsToTargetMonth?: boolean;
  // 原価軸。開閉カード「販売計画」のタイトル行の切替と連動させるため親が持つ（UI/UX分科会 第2回 決定7・決定9）。
  // 未指定時は本コンポーネント内で保持する（単体利用時のフォールバック）。
  costAxis?: CostAxis;
  onCostAxisChange?: (axis: CostAxis) => void;
}

// 集計表の高さの上限（px）。初めは高さを表示している行の数に合わせ、この高さを超えたら表の中で縦にスクロールする
//（表の下に空きを作らない → 02 §7「集計表の幅と高さ」・UX-242）。値は今までの初期の高さ。
// 下端のつまみをドラッグしたら、その高さで固定する（行の数に合わせるのをやめる）
const DETAIL_TABLE_MAX_HEIGHT_PX = 620;
const TOTAL_TABLE_MAX_HEIGHT_PX = 700;

export function PlanAggregationPane({
  targetYearMonth = '2025/10',
  aggFilterPaneOpen,
  onToggleAggFilterPane,
  onCloseAggFilterPane,
  source = EMPTY_AGGREGATION_SOURCE,
  expandStateKey,
  linkTotalTabsToTargetMonth = false,
  costAxis: costAxisProp,
  onCostAxisChange,
}: PlanAggregationPaneProps = {}) {
  const [isOpen, setIsOpen] = useState(true);
  // 対象年月は基本情報（PlanSearchPane）の対象年月に従う。
  // selectedMonth は「○月合計」の表記・累計の期間の初期値（1〜○月）・集計対象月を駆動する。
  // 月の解釈は utils/common/yearMonth の monthIndex0Of に集約する（page.tsx の月別展開と基準を揃えるため）。
  const monthIdx0 = monthIndex0Of(targetYearMonth) ?? DEFAULT_TARGET_MONTH_IDX0;
  const selectedMonth = String(monthIdx0 + 1);
  // 「A口のみ集計」チェック状態（初期＝チェックなし）。true で拡売費A口2費目のみ集計。
  const [isAOnlyPromo, setIsAOnlyPromo] = useState(false);
  // 拡売費集計対象選択（対象月／計上月）。拡売費の集計月をどちらの年月で見るかを切り替える。
  const [expenseMonthBasis, setExpenseMonthBasis] =
    useState<ExpenseMonthBasis>('target');
  // 原価軸（実原価／支社受渡原価）。補足2-3：権限のあるユーザーのみ切替できる。
  // 親が渡したときは親の値を使い、渡さないときは自分で持つ。
  const [ownCostAxis, setOwnCostAxis] = useState<CostAxis>('transfer');
  const costAxis = costAxisProp ?? ownCostAxis;
  const setCostAxis = onCostAxisChange ?? setOwnCostAxis;
  // 実原価の閲覧権限。無い場合は切替トグル自体を表示しない（補足2-3 FR-0074-11）。
  const canSwitchCostAxis = canViewActualCost();
  // 表示単位（円／千円）。金額の桁が大きいため既定は千円。
  const [displayUnit, setDisplayUnit] =
    useState<PlanAggDisplayUnit>('thousand');
  // 集計単位選択①＝メタブランド、②＝容器容量G（いずれも複数選択）─ 課題0290
  // 確定値：右ペインの「確定」を押下したときのみ更新され、集計対象として扱う。
  const [selectedMetaBrands, setSelectedMetaBrands] = useState<string[]>([]);
  const [selectedContainerCapacities, setSelectedContainerCapacities] =
    useState<string[]>([]);
  // 掛け合わせ（①×②）のうち集計対象外にする除外ペア（確定値）
  const [excludePairs, setExcludePairs] = useState<ExcludePair[]>([]);
  // 編集値：右ペインでの入力内容。確定するまで確定値へは反映しない。
  const [draftMetaBrands, setDraftMetaBrands] = useState<string[]>([]);
  const [draftContainerCapacities, setDraftContainerCapacities] = useState<
    string[]
  >([]);
  const [draftExcludePairs, setDraftExcludePairs] = useState<ExcludePair[]>([]);
  // 集計対象設定の右ペイン（センターフィ率と同様のスライドイン）開閉。
  // 親から開閉を渡された場合はそちらに従い、他の右ペインと排他表示にする。
  // 集計単位①②・除外ペアの値は本コンポーネントで保持するため、開閉しても保持される。
  const [isInternalAggFilterPaneOpen, setIsInternalAggFilterPaneOpen] =
    useState(false);
  const showAggFilterPane = aggFilterPaneOpen ?? isInternalAggFilterPaneOpen;
  const handleToggleAggFilterPane = () => {
    if (onToggleAggFilterPane) onToggleAggFilterPane();
    else setIsInternalAggFilterPaneOpen((v) => !v);
  };
  const handleCloseAggFilterPane = () => {
    if (onCloseAggFilterPane) onCloseAggFilterPane();
    else setIsInternalAggFilterPaneOpen(false);
  };
  // ペインを開いたときに編集値を確定値で初期化する。
  // 確定せずに閉じた場合は編集内容を破棄し、次に開くと確定値から編集し直す。
  useEffect(() => {
    if (!showAggFilterPane) return;
    setDraftMetaBrands(selectedMetaBrands);
    setDraftContainerCapacities(selectedContainerCapacities);
    setDraftExcludePairs(excludePairs);
    // 開いた時点の確定値のみを取り込むため、確定値は依存に含めない
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 開いた時点の確定値だけを取り込む（確定値の変化では下書きを上書きしない）
  }, [showAggFilterPane]);
  // 集計単位①②・除外ペアの編集値をすべて初期化する（確認ダイアログなしで即時リセット）。
  // 確定値は変わらないため、確定を押すまで集計対象は変化しない。
  const handleResetAggFilter = () => {
    setDraftMetaBrands([]);
    setDraftContainerCapacities([]);
    setDraftExcludePairs([]);
  };
  // 編集値を確定値へ反映してペインを閉じる。集計対象が更新されるのはこのタイミングのみ。
  const handleSubmitAggFilter = () => {
    setSelectedMetaBrands(draftMetaBrands);
    setSelectedContainerCapacities(draftContainerCapacities);
    setExcludePairs(draftExcludePairs);
    handleCloseAggFilterPane();
  };
  // 集計単位①（メタブランド）の変更。選択から外れた値を含む除外ペアも同時に取り除く
  // （brand が空＝「除外ペアを追加」直後の未入力行は残す）。集計単位と除外ペアの整合を保つ。
  const handleChangeMetaBrands = (next: string[]) => {
    setDraftMetaBrands(next);
    setDraftExcludePairs((pairs) =>
      pairs.filter((p) => !p.brand || next.includes(p.brand))
    );
  };
  // 集計単位②（容器容量G）の変更。選択から外れた値を含む除外ペアも同時に取り除く
  const handleChangeContainerCapacities = (next: string[]) => {
    setDraftContainerCapacities(next);
    setDraftExcludePairs((pairs) =>
      pairs.filter((p) => !p.capacity || next.includes(p.capacity))
    );
  };

  // 集計対象を初期値（集計単位①②・除外する組合せとも未指定＝全件）から変えて確定しているか。
  // 条件の帯の［集計対象選択］を塗り「指定あり」を出す。除外する組合せは①②とも入った行だけ数える
  // （「除外ペアを追加」直後の未入力の行は集計に効かないため）。
  const isAggTargetSpecified =
    selectedMetaBrands.length > 0 ||
    selectedContainerCapacities.length > 0 ||
    excludePairs.some((p) => p.brand && p.capacity);

  // 表示する集計（タイトル行の切替）と、詳細・グラフの期間（タイトル行の「›」の右の切替）
  const [activeTab, setActiveTab] = useState<PlanAggView>('graph');
  // 累計の期間は 1月〜対象月から始め、「累計」の右の入力欄で変える（UX-237）
  const periodSwitch = usePlanAggPeriod(monthIdx0 + 1);
  const { period, cumulativeRange } = periodSwitch;

  // グラフ用に表示単位（円／千円）の除数を算出する
  // 千円表示時は金額を 1000 で割る（率項目には適用しない）
  const chartDivisor = displayUnit === 'thousand' ? 1000 : 1;

  // 集計フィルタ（集計単位①②＋除外ペア）と、対象月の期間別集計（計算エンジン）。
  const aggFilter = useMemo(
    () => ({
      metaBrands: selectedMetaBrands,
      capacities: selectedContainerCapacities,
      excludePairs,
      aOnlyPromo: isAOnlyPromo,
      expenseMonthBasis,
      // 権限が無ければ支社受渡原価へ倒す
      costAxis: resolveCostAxis(costAxis),
      commonRates: DEFAULT_COMMON_RATE_SETTINGS,
    }),
    [
      selectedMetaBrands,
      selectedContainerCapacities,
      excludePairs,
      isAOnlyPromo,
      expenseMonthBasis,
      costAxis,
    ]
  );

  const periods = useMemo(
    () => computePeriods(source, monthIdx0 + 1, aggFilter, cumulativeRange),
    [source, monthIdx0, aggFilter, cumulativeRange]
  );

  // グラフ（初期表示）に出すカード（6項目固定・資料 課題0623「計画詳細_グラフタブ」の〇項目に統一）：
  // 函数・売上高・社外売上高・管理利益額・拡売費＝金額／管理利益率＝率。
  const CHART_CARD_ITEMS: {
    name: string;
    key: keyof AggAmounts;
    isRate: boolean;
    isQuantity?: boolean;
    // コスト項目（少ないほど良い）。カードの配色を反転する目印（→ aggregationCardColors）
    isCost?: boolean;
  }[] = [
    { name: '函数', key: 'func', isRate: false, isQuantity: true },
    { name: '売上高', key: 'sales', isRate: false },
    { name: '社外売上高', key: 'extSales', isRate: false },
    { name: '管理利益額', key: 'mgmtProfit', isRate: false },
    { name: '管理利益率', key: 'mgmtProfitRate', isRate: true },
    {
      name: '拡売費（売上連動拡売費＋直接固定費）',
      key: 'promo',
      isRate: false,
      // 拡売費はコスト項目のため、予算比・前年比の良し悪しが他の指標と逆になる
      // （予算・前年を下回る＝○、上回る＝×）。カードの色判定を反転させる目印。
      isCost: true,
    },
  ];

  const buildChartData = (prefix: PlanAggPeriod) => {
    const a = periods[prefix];
    return CHART_CARD_ITEMS.map((item) => {
      const d = displayOf(a[item.key], item.isRate);
      // 函数＝数量（函）は金額単位で割らない。率は×100、金額は表示単位で除算。
      const scale = (v: number) =>
        item.isQuantity ? v : item.isRate ? v * 100 : v / chartDivisor;
      return {
        name: item.name,
        isRate: item.isRate,
        isQuantity: item.isQuantity,
        isCost: item.isCost,
        予算: scale(d.budget),
        計画: scale(d.plan),
        前年同月: scale(d.prevYear),
      };
    });
  };

  // ── 詳細タブ（集計単位別行 × 項目列）─ 集計項目xlsx「販売計画（集計）詳細」準拠 ──
  // 〇項目＝初期表示、△項目＝初期非表示（hide:true、AG Gridの列ツールパネルで表示）、×項目＝列に含めない。
  // ＋ボタンは使わず、AG Grid 標準の列表示/非表示機能で△を出す。
  // 詳細タブの項目ツリー（P/Lドリルダウン）。各ノードを計算エンジンのキーに対応づけ、
  // 親項目を展開すると率/金額/内訳（A口・B口・本社口）の子項目を表示する。
  // derive 指定のノードはエンジン値から派生計算（函単価＝金額÷函数、率＝金額÷売上高 等）。

  // 詳細タブ：表示項目ドリルダウン（資料「各項目_折りたたみ表示」準拠）の値。
  // タイトル行の期間の切替で選んだ期間を補足3-1 の計算エンジンで算出して valueFor に渡す
  // （期間の切替を表の中に出さないため、表へは期間別のタブ〔periodTabs〕を渡さない）。
  // 期間の表記の `${selectedMonth}` と monthsForPeriod に渡す月は同じ monthIdx0 由来（表示と値がズレないため）。
  const detailValueFor = useMemo(
    () =>
      makeTreeValueFor(
        computeMonthsRange(
          source,
          monthsForPeriod(period, monthIdx0 + 1, cumulativeRange),
          aggFilter
        ),
        displayUnit
      ),
    [source, period, monthIdx0, aggFilter, displayUnit, cumulativeRange]
  );

  const renderKpiCard = (data: any, index: number) => {
    const budgetRate = (data.計画 / data.予算) * 100;
    const previousYearRate = (data.計画 / data.前年同月) * 100;

    // 表示単位ラベル（円／千円）。比率は単位非依存のため率計算には影響しない
    const unitLabel = displayUnit === 'thousand' ? '千円' : '円';

    // 拡売費（コスト項目）は少ないほど良いため、KPI カードの色の向きを逆にする（→ KpiCard）
    const isCostCard = Boolean(data.isCost);

    // 値の表示整形：率項目（管理利益率・売買差益率）は％、金額項目は接頭辞＋円／千円
    // 率項目は小数点以下2桁を四捨五入し、小数点以下1桁・3桁区切りで表示する
    // 金額項目は円・千円いずれの表示単位でも整数表示にする
    // （円・千円とも端数は四捨五入する）
    const formatValue = (v: number, prefix: string) =>
      data.isRate
        ? formatPlanRate(v, PLAN_DETAIL_DIGITS.rate)
        : data.isQuantity
          ? `${Math.round(v).toLocaleString()} 函`
          : `${prefix}${Math.round(v).toLocaleString()} ${unitLabel}`;

    // 差（計画−予算／計画−前年）の表記。プラスは「+」、マイナスは「▲」を付け、色以外の手がかり（符号）を必ず併用する。
    // 丸めた結果が 0 になる場合は符号を付けない。率項目はポイント差を小数第1位まで表示する。
    const buildDiff = (v: number) => {
      const abs = Math.abs(v);
      const rounded = data.isRate
        ? Number(abs.toFixed(1))
        : data.isQuantity
          ? Math.round(abs)
          : displayUnit === 'thousand'
            ? Math.round(abs)
            : Math.round(abs);
      const body = data.isRate
        ? formatPlanRate(rounded, PLAN_DETAIL_DIGITS.rate)
        : data.isQuantity
          ? `${rounded.toLocaleString()} 函`
          : `${rounded.toLocaleString()} ${unitLabel}`;
      if (rounded === 0) return body;
      return v > 0 ? `+${body}` : `▲${body}`;
    };

    const budgetDiff = buildDiff(data.計画 - data.予算);
    const previousYearDiff = buildDiff(data.計画 - data.前年同月);

    return (
      <KpiCard
        key={index}
        name={data.name}
        valueLabel="計画値"
        valueText={formatValue(data.計画, '¥')}
        budgetRate={budgetRate}
        budgetRateText={formatPlanRate(budgetRate, PLAN_DETAIL_DIGITS.rate)}
        budgetDiffText={budgetDiff}
        previousYearRate={previousYearRate}
        previousYearRateText={formatPlanRate(
          previousYearRate,
          PLAN_DETAIL_DIGITS.rate
        )}
        previousYearDiffText={previousYearDiff}
        isCost={isCostCard}
      />
    );
  };

  // 各項目のTooltip

  // 集計表の列の状態を保存するキーの頭（画面ごとに一意。開閉の保存キーと同じ頭を使う）
  const columnStateBase = expandStateKey ?? 'PlanAgg';

  // 下端のつまみ（ドラッグで高さを変える）。ドラッグを始めたら、そのときの表の高さから変える（→ 02 §7・UX-242）
  const detailResize = useResizableHeight({
    defaultHeight: DETAIL_TABLE_MAX_HEIGHT_PX,
  });
  const annualResize = useResizableHeight({
    defaultHeight: TOTAL_TABLE_MAX_HEIGHT_PX,
  });
  const expenseResize = useResizableHeight({
    defaultHeight: TOTAL_TABLE_MAX_HEIGHT_PX,
  });
  const detailBoxRef = useRef<HTMLDivElement>(null);
  const annualBoxRef = useRef<HTMLDivElement>(null);
  const expenseBoxRef = useRef<HTMLDivElement>(null);

  return (
    <CollapsibleCard
      title="販売計画(集計)"
      open={isOpen}
      onOpenChange={setIsOpen}
      titleClassName={PLAN_CARD_TITLE_CLASS}
      // 上段：原価軸（タイトルのすぐ右。販売計画のカードの原価軸と縦にそろえる。実原価の閲覧権限がある部署のみ）、
      // 表示する集計の切替と、詳細・グラフの期間の切替、表示単位（UI/UX分科会 第2回 決定4・6・7・9・UX-134）
      titleActions={
        <>
          {canSwitchCostAxis && (
            <>
              <CostAxisToggle value={costAxis} onChange={setCostAxis} />
              <HeaderDivider />
            </>
          )}
          <PlanAggregationViewSwitch
            view={activeTab}
            onViewChange={setActiveTab}
            {...periodSwitch}
            month={selectedMonth}
            displayUnit={displayUnit}
            onDisplayUnitChange={setDisplayUnit}
          />
        </>
      }
    >
      {/* 下段：条件の帯（集計対象・拡売費集計対象・拡売費の集計を1行に並べる） */}
      <div className="px-4 pt-3 pb-3">
        <PlanAggregationConditionBar
          isAggTargetSpecified={isAggTargetSpecified}
          aggFilterPaneOpen={showAggFilterPane}
          onToggleAggFilterPane={handleToggleAggFilterPane}
          expenseMonthBasis={expenseMonthBasis}
          onExpenseMonthBasisChange={setExpenseMonthBasis}
          isAOnlyPromo={isAOnlyPromo}
          onAOnlyPromoChange={setIsAOnlyPromo}
          // 年間集計・拡売費集計の凡例は帯の右端に出す（帯と表の間に凡例だけの行を作らない。
          // Figma 計画詳細(NET) #111・UX-245）
          trailing={
            activeTab === 'annual' ? (
              <AnnualTotalLegend />
            ) : activeTab === 'expense' ? (
              <PromotionCostTotalLegend />
            ) : undefined
          }
        />
      </div>

      {/* タブ内容（集計対象設定は画面右ペインで開く） */}
      <div className="px-4 pb-4">
        {/* グラフ表示（期間はタイトル行の期間の切替に従う） */}
        {activeTab === 'graph' && (
          <div className="mb-4 grid grid-cols-6 gap-2">
            {buildChartData(period).map((data, idx) =>
              renderKpiCard(data, idx)
            )}
          </div>
        )}

        {/* 表表示 */}
        {activeTab === 'detail' && (
          <div className="mb-4">
            <div ref={detailBoxRef}>
              {/* 課題0623：詳細タブの集計表を表示項目ドリルダウン（資料「各項目_折りたたみ表示」準拠・
                補足3-1計算・補助項目を表示）へ統一。期間はタイトル行の期間の切替に従う */}
              <AggregationItemTreeTable
                view="monthlyDetail"
                valueFor={detailValueFor}
                // 高さは行の数に合わせ、上限で止めて表の中でスクロールする（表の下に空きを作らない）。
                // つまみをドラッグした後はその高さで固定する（→ 02 §7・UX-242）
                {...(detailResize.isResized
                  ? { height: detailResize.height }
                  : { maxHeight: DETAIL_TABLE_MAX_HEIGHT_PX })}
                // ドリルダウンの開閉状態を画面ごとに保存する
                // （補助項目の表示／非表示それぞれで別に保持される）
                expandStateKey={expandStateKey}
                // v2：数値列の flex をやめ、値に合わせた幅にした（UX-242。保存済みの flex の幅を使わない）
                columnStateKey={`${columnStateBase}.detail.columnState.v2`}
              />
            </div>
            {/* リサイズハンドルはAG Gridの外（表の下端）に配置し、年間集計・拡売費集計と統一する */}
            <div className="relative h-2">
              <ResizeHandle
                onMouseDown={(e) =>
                  detailResize.handleMouseDown(
                    e,
                    detailBoxRef.current?.offsetHeight
                  )
                }
              />
            </div>
          </div>
        )}

        {/* 年間集計表示 */}
        {activeTab === 'annual' && (
          <div className="mb-4">
            <div
              ref={annualBoxRef}
              style={
                annualResize.isResized
                  ? { height: annualResize.height }
                  : undefined
              }
            >
              <AnnualTotalTab
                // 凡例は条件の帯の右端に出す（UX-245）
                hideLegend
                // 高さは行の数に合わせ、上限で止める。つまみをドラッグした後は親の高さいっぱい（→ 02 §7・UX-242）
                maxHeight={
                  annualResize.isResized ? undefined : TOTAL_TABLE_MAX_HEIGHT_PX
                }
                columnStateKey={`${columnStateBase}.annual.columnState`}
                source={source}
                isWholesaleContext
                displayUnit={displayUnit}
                aggFilter={aggFilter}
                // 指定時は詳細・グラフタブと同じく基本情報の対象年月を基準月にする
                targetMonth={
                  linkTotalTabsToTargetMonth ? selectedMonth : undefined
                }
              />
            </div>
            {/* リサイズハンドルはAG Gridの外（表の下端）に配置し、詳細タブと統一する */}
            <div className="relative h-2">
              <ResizeHandle
                onMouseDown={(e) =>
                  annualResize.handleMouseDown(
                    e,
                    annualBoxRef.current?.offsetHeight
                  )
                }
              />
            </div>
          </div>
        )}

        {/* 拡売費集計表示 */}
        {activeTab === 'expense' && (
          <div className="mb-4">
            <div
              ref={expenseBoxRef}
              style={
                expenseResize.isResized
                  ? { height: expenseResize.height }
                  : undefined
              }
            >
              <PromotionCostTotalTab
                // 凡例は条件の帯の右端に出す（UX-245）
                hideLegend
                // 高さは行の数に合わせ、上限で止める。つまみをドラッグした後は親の高さいっぱい（→ 02 §7・UX-242）
                maxHeight={
                  expenseResize.isResized
                    ? undefined
                    : TOTAL_TABLE_MAX_HEIGHT_PX
                }
                columnStateKey={`${columnStateBase}.expense.columnState`}
                source={source}
                displayUnit={displayUnit}
                // 拡売費集計でも集計単位②（容器容量G）を集計に反映する
                aggFilter={aggFilter}
                // 指定時は詳細・グラフタブと同じく基本情報の対象年月を基準月にする
                targetMonth={
                  linkTotalTabsToTargetMonth ? selectedMonth : undefined
                }
              />
            </div>
            {/* リサイズハンドルはAG Gridの外（表の下端）に配置し、詳細タブと統一する */}
            <div className="relative h-2">
              <ResizeHandle
                onMouseDown={(e) =>
                  expenseResize.handleMouseDown(
                    e,
                    expenseBoxRef.current?.offsetHeight
                  )
                }
              />
            </div>
          </div>
        )}
      </div>

      {/* 集計対象設定（画面右ペイン：センターフィ率などと同様のスライドイン） */}
      <RightPane
        open={showAggFilterPane}
        onClose={handleCloseAggFilterPane}
        title="集計対象設定"
        initialWidth={26}
        minWidth={22}
        maxWidth={40}
        footer={
          <div className="flex items-center justify-end gap-3">
            {/* 集計単位①②・除外ペアの編集値を即時リセット（確認ダイアログなし） */}
            <button
              type="button"
              onClick={handleResetAggFilter}
              className={`${BUTTON_STYLES.cancel} ${BUTTON_BASE} inline-flex items-center gap-1.5 h-8 px-3 text-sm font-medium`}
            >
              <RotateCcw className="w-4 h-4" />
              すべてリセット
            </button>
            {/* 集計対象が更新されるのは、この確定を押下したタイミングのみ */}
            <button
              type="button"
              onClick={handleSubmitAggFilter}
              className={`${BUTTON_STYLES.primary} ${BUTTON_BASE} inline-flex items-center h-8 px-4 text-sm font-medium`}
            >
              確定
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          {/* 集計単位①メタブランド × ②容器容量G（複数選択・掛け合わせ）─ 課題0290 */}
          <div className="flex flex-col gap-1.5">
            <label className={FORM_LABEL_CLASS}>
              集計単位①（メタブランド）
            </label>
            <MultiCombobox
              placeholder=""
              options={META_BRAND_OPTIONS}
              value={draftMetaBrands}
              onChange={handleChangeMetaBrands}
            />
            <div className="text-center text-lg font-bold text-blue-700">×</div>
            <label className={FORM_LABEL_CLASS}>集計単位②（容器容量G）</label>
            <MultiCombobox
              placeholder=""
              options={CONTAINER_CAPACITY_OPTIONS}
              value={draftContainerCapacities}
              onChange={handleChangeContainerCapacities}
            />
          </div>

          {/* 集計対象プレビュー（①×②を選択時のみ）＋除外する組合せ（①・②とも2つ以上選択時のみ）─ 課題0290 */}
          {/* プレビューは編集中の内容を確認するためのものなので編集値を表示する */}
          {draftMetaBrands.length > 0 && draftContainerCapacities.length > 0 ? (
            <AggregationFilter
              metaBrandOptions={META_BRAND_OPTIONS}
              containerCapacityOptions={CONTAINER_CAPACITY_OPTIONS}
              selectedMetaBrands={draftMetaBrands}
              selectedContainerCapacities={draftContainerCapacities}
              excludePairs={draftExcludePairs}
              onChangeExcludePairs={setDraftExcludePairs}
            />
          ) : (
            <p className="rounded-md bg-gray-50 px-3 py-4 text-xs text-gray-400">
              集計単位①・②が選ばれていません。
            </p>
          )}
        </div>
      </RightPane>
    </CollapsibleCard>
  );
}
