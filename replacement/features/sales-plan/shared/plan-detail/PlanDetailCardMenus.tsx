// 計画詳細（手売り）の開閉カード「販売計画」のタイトル行の右（headerActions）に置くメニュー。
// 一括操作・率設定・関連画面を、販売計画(詳細)・拡売費計画のどちらを表示していても同じ並びで出す
// （UI/UX分科会 第2回 決定3・4 → 02 §10.4 PlanDetailHeaderMenus）。
// 押したときの処理（右ペインの開閉・函数反映・画面移動の確認）は画面の骨組み PlanDetailScreen が渡す。
import {
  PlanBulkActionsMenu,
  PlanRateMenu,
  PlanRelatedScreensMenu,
  type PlanRateLinkItem,
} from '@/features/sales-plan/shared/plan-detail/PlanDetailHeaderMenus';
import type { PlanDetailPattern } from '@/types/planDetailPattern';
import type { RouteParams } from '@/types/navigation';

// 拡売費計画を表示しているときに函数反映を押せない理由
export const CASE_PLAN_DISABLED_REASON =
  '販売計画(詳細)を表示しているときに使えます';

// 率設定の項目（並びは固定マージン率〔パターンの showFixedMarginRate のときだけ〕・年契基本分・センターフィ・取組強化マージン）
type PlanRateKey = 'fixedMargin' | 'annualContract' | 'centerFee' | 'incentive';
const RATE_LABELS: Record<PlanRateKey, string> = {
  fixedMargin: '固定マージン率',
  annualContract: '年契基本分',
  centerFee: 'センターフィ',
  incentive: '取組強化マージン',
};

interface PlanDetailCardMenusProps {
  /** 計算のパターン（本部計画コピー・固定マージン率を出すか、関連画面の遷移先） */
  pattern: Pick<
    PlanDetailPattern,
    | 'hasHeadquartersCopy'
    | 'showFixedMarginRate'
    | 'simulationMenuId'
    | 'tradingSystem'
  >;
  /** 前月計画コピー・本部計画コピーの右ペインを開く */
  onOpenCopyPane: (mode: 'plan' | 'headquarters') => void;
  /** 函数反映の前年実績比（%） */
  casePlanPercentage: string;
  onCasePlanPercentageChange: (value: string) => void;
  /** 函数反映（確認ダイアログは明細の表が出す） */
  onApplyCasePlan: () => void;
  /** 販売計画(詳細)を表示しているか（拡売費計画の表示中は函数反映だけ押せない） */
  isSalesDetailShown: boolean;
  /** 率設定の項目名の右に出す設定値（単位を含んだ表示用の文字列）と、右ペインを開く処理 */
  rateValues: Record<PlanRateKey, string>;
  onOpenRate: Record<PlanRateKey, () => void>;
  /** 関連画面を押せないか（取引制度を変更した後の対象年月） */
  isNavigationDisabled: boolean;
  /** 関連画面へ移る（画面移動の確認は画面が出す） */
  onNavigate: (menuId: string, params?: RouteParams) => void;
}

export function PlanDetailCardMenus({
  pattern,
  onOpenCopyPane,
  casePlanPercentage,
  onCasePlanPercentageChange,
  onApplyCasePlan,
  isSalesDetailShown,
  rateValues,
  onOpenRate,
  isNavigationDisabled,
  onNavigate,
}: PlanDetailCardMenusProps) {
  const rateKeys: PlanRateKey[] = [
    ...(pattern.showFixedMarginRate ? (['fixedMargin'] as const) : []),
    'annualContract',
    'centerFee',
    'incentive',
  ];
  const rateItems: PlanRateLinkItem[] = rateKeys.map((key) => ({
    label: RATE_LABELS[key],
    value: rateValues[key],
    onClick: onOpenRate[key],
  }));
  return (
    <>
      {/* 一括操作：前月計画コピー・本部計画コピー（右ペインで実行）・函数反映 */}
      <PlanBulkActionsMenu
        onPlanCopy={() => onOpenCopyPane('plan')}
        onHeadquartersCopy={
          pattern.hasHeadquartersCopy
            ? () => onOpenCopyPane('headquarters')
            : undefined
        }
        casePlanPercentage={casePlanPercentage}
        onCasePlanPercentageChange={onCasePlanPercentageChange}
        onApplyCasePlan={onApplyCasePlan}
        applyCasePlanDisabledReason={
          isSalesDetailShown ? undefined : CASE_PLAN_DISABLED_REASON
        }
      />
      {/* 率設定：年契基本分・センターフィ等の右ペインを開く（課題1780：拡売費計画の表示中も開いて編集できる） */}
      <PlanRateMenu items={rateItems} />
      {/* 関連画面：年間計画・シミュレーション（画面移動の確認後に遷移） */}
      <PlanRelatedScreensMenu
        items={[
          {
            label: '年間計画',
            // 年間計画作成の基本情報を本画面と一致させるため取引制度を渡す
            onClick: () =>
              onNavigate('annual-plan-creation', {
                tradingSystem: pattern.tradingSystem,
              }),
            disabled: isNavigationDisabled,
          },
          {
            label: 'シミュレーション',
            onClick: () => onNavigate(pattern.simulationMenuId),
            disabled: isNavigationDisabled,
          },
        ]}
      />
    </>
  );
}
