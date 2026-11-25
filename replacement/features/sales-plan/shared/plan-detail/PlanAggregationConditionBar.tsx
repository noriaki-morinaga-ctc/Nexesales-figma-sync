// 販売計画(集計)（計画詳細の手売り）の条件エリア（UI/UX分科会 第2回 決定6・決定9）。
// ・PlanAggregationViewSwitch：開閉カードのタイトル行（titleActions）に置く表示の切替［年間集計｜拡売費集計｜詳細｜グラフ］
//   と、その右の「›」＋期間の切替［n月合計｜1～n月累計｜年間］。期間は詳細・グラフのときだけ出す
//   （年間集計・拡売費集計では場所を空けたまま隠し、タイトル行の並びがずれないようにする）。
//   表示単位も表示の切替のため、タイトル行の最後（縦の区切り線の右）に置く（→ 02 §6「カードの見出しの行の左右」）。
// ・PlanAggDisplayUnitToggle：タイトル行の表示単位［円｜千円］（販売計画(集計)の手売り・自販機、シミュレーション（集計）で共通）。
// ・PlanAggregationConditionBar：本文の先頭に置く条件の帯。薄い灰色の枠の中に、縦の区切り線で区切った
//   「項目名＋操作」のまとまり（〔対象期間〕・集計対象・拡売費集計対象・拡売費の集計）を横に並べる。
import type { ReactNode } from 'react';
import { ChevronRight, SlidersHorizontal } from 'lucide-react';

import { Checkbox } from '@/components/ui/checkbox';
import { SegmentToggle } from '@/components/shared/common/SegmentToggle';
import { HeaderDivider } from '@/components/shared/common/HeaderDivider';
import { FORM_LABEL_CLASS } from '@/styles/commonStyles';
import type { ExpenseMonthBasis } from '@/utils/sales-plan/common/aggregationCalc';

// 表示する集計（年間集計・拡売費集計・詳細・グラフ）
export type PlanAggView = 'annual' | 'expense' | 'detail' | 'graph';
// 詳細・グラフの期間（対象月合計・1～対象月累計・年間）
export type PlanAggPeriod = 'monthly' | 'cumulative' | 'yearly';
// 表示単位（円／千円）
export type PlanAggDisplayUnit = 'yen' | 'thousand';

const VIEW_OPTIONS: { value: PlanAggView; label: string }[] = [
  { value: 'annual', label: '年間集計' },
  { value: 'expense', label: '拡売費集計' },
  { value: 'detail', label: '詳細' },
  { value: 'graph', label: 'グラフ' },
];

const EXPENSE_MONTH_BASIS_OPTIONS: {
  value: ExpenseMonthBasis;
  label: string;
}[] = [
  { value: 'target', label: '対象月' },
  { value: 'posting', label: '計上月' },
];

const DISPLAY_UNIT_OPTIONS: { value: PlanAggDisplayUnit; label: string }[] = [
  { value: 'yen', label: '円' },
  { value: 'thousand', label: '千円' },
];

interface PlanAggregationViewSwitchProps {
  view: PlanAggView;
  onViewChange: (view: PlanAggView) => void;
  period: PlanAggPeriod;
  onPeriodChange: (period: PlanAggPeriod) => void;
  // 対象月（「10月合計」「1～10月累計」の表記に使う。例：'10'）
  month: string;
  displayUnit: PlanAggDisplayUnit;
  onDisplayUnitChange: (unit: PlanAggDisplayUnit) => void;
}

export function PlanAggregationViewSwitch({
  view,
  onViewChange,
  period,
  onPeriodChange,
  month,
  displayUnit,
  onDisplayUnitChange,
}: PlanAggregationViewSwitchProps) {
  // 期間の切替は詳細・グラフのときだけ使う。ほかでは場所を空けたまま隠す（invisible＝読み上げ・Tab の対象からも外れる）
  const showPeriod = view === 'detail' || view === 'graph';
  return (
    <>
      <SegmentToggle
        ariaLabel="表示する集計"
        options={VIEW_OPTIONS}
        value={view}
        onChange={onViewChange}
      />
      <div
        className={`flex items-center gap-2 ${showPeriod ? '' : 'invisible'}`}
      >
        <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
        <SegmentToggle
          ariaLabel="集計期間"
          options={[
            { value: 'monthly', label: `${month}月合計` },
            { value: 'cumulative', label: `1～${month}月累計` },
            { value: 'yearly', label: '年間' },
          ]}
          value={period}
          onChange={onPeriodChange}
        />
      </div>
      <HeaderDivider />
      <PlanAggDisplayUnitToggle
        value={displayUnit}
        onChange={onDisplayUnitChange}
      />
    </>
  );
}

interface PlanAggDisplayUnitToggleProps {
  value: PlanAggDisplayUnit;
  onChange: (unit: PlanAggDisplayUnit) => void;
}

// タイトル行の表示単位［円｜千円］（表示の切替の並びの最後に置く。左との間は呼び出し側で HeaderDivider）
export function PlanAggDisplayUnitToggle({
  value,
  onChange,
}: PlanAggDisplayUnitToggleProps) {
  return (
    <div className="flex items-center gap-2">
      <span className={`${FORM_LABEL_CLASS} whitespace-nowrap`}>表示単位</span>
      <SegmentToggle
        ariaLabel="表示単位"
        options={DISPLAY_UNIT_OPTIONS}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

// 条件の帯の枠（薄い灰色の帯。UX-134。シミュレーション（詳細）の条件の帯でも使う）
export const CONDITION_BAR_CLASS =
  'items-center gap-y-1.5 rounded-lg border border-gray-200 bg-gray-50 py-1.5';

// 販売計画(集計)と販売計画のカードのタイトルの最小幅。2つのタイトルの幅をそろえ、すぐ右の原価軸の切替を
// 縦にそろえる（UI/UX分科会 第2回 決定7・UX-134。CollapsibleCard の titleClassName に渡す）
export const PLAN_CARD_TITLE_CLASS = 'min-w-28';

interface ConditionGroupProps {
  label: string;
  children: ReactNode;
}

// 条件の帯の1まとまり（項目名＋操作）
function ConditionGroup({ label, children }: ConditionGroupProps) {
  return (
    <div className="flex items-center gap-2 px-3">
      <span className={`${FORM_LABEL_CLASS} whitespace-nowrap`}>{label}</span>
      {children}
    </div>
  );
}

interface PlanAggregationConditionBarProps {
  // 帯の先頭に置く条件（シミュレーション（集計）の対象期間など。縦の区切り線で後ろと区切る）
  leading?: ReactNode;
  // 集計対象（集計単位①②・除外する組合せ）を初期値から変えて確定しているか。true でボタンを塗り「指定あり」を出す
  isAggTargetSpecified: boolean;
  // 集計対象設定の右ペインを開いているか（開いている間もボタンを塗る）
  aggFilterPaneOpen: boolean;
  onToggleAggFilterPane: () => void;
  expenseMonthBasis: ExpenseMonthBasis;
  onExpenseMonthBasisChange: (basis: ExpenseMonthBasis) => void;
  isAOnlyPromo: boolean;
  onAOnlyPromoChange: (checked: boolean) => void;
}

export function PlanAggregationConditionBar({
  leading,
  isAggTargetSpecified,
  aggFilterPaneOpen,
  onToggleAggFilterPane,
  expenseMonthBasis,
  onExpenseMonthBasisChange,
  isAOnlyPromo,
  onAOnlyPromoChange,
}: PlanAggregationConditionBarProps) {
  const filled = isAggTargetSpecified || aggFilterPaneOpen;
  return (
    <div className={`flex flex-wrap ${CONDITION_BAR_CLASS}`}>
      {leading && (
        <>
          <div className="flex items-center px-3">{leading}</div>
          <HeaderDivider />
        </>
      )}
      <ConditionGroup label="集計対象">
        {/* 押すと集計対象設定の右ペインを開く（集計単位①×②・除外・プレビューを設定） */}
        <button
          type="button"
          onClick={onToggleAggFilterPane}
          aria-expanded={aggFilterPaneOpen}
          className={`flex h-7 items-center gap-1.5 rounded-lg border-2 border-blue-600 px-2.5 text-sm font-medium whitespace-nowrap transition-colors focus:ring-2 focus:ring-blue-500 focus:outline-none ${
            filled
              ? 'bg-blue-600 text-white hover:bg-blue-700'
              : 'bg-white text-blue-600 hover:bg-blue-50'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          集計対象選択
          {/* 集計対象を指定しているかをペインを開かずに分かるようにする印 */}
          {isAggTargetSpecified && (
            <span className="rounded-full bg-white px-1.5 text-xs font-bold text-blue-600">
              指定あり
            </span>
          )}
        </button>
      </ConditionGroup>
      <HeaderDivider />
      <ConditionGroup label="拡売費集計対象">
        <SegmentToggle
          ariaLabel="拡売費集計対象"
          size="sm"
          options={EXPENSE_MONTH_BASIS_OPTIONS}
          value={expenseMonthBasis}
          onChange={onExpenseMonthBasisChange}
        />
      </ConditionGroup>
      <HeaderDivider />
      <ConditionGroup label="拡売費の集計">
        {/* チェックで拡売費A口2費目のみ集計。チェック中は枠・文字を青、背景を薄い青にする */}
        <label
          className={`flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2.5 text-sm whitespace-nowrap ${
            isAOnlyPromo
              ? 'border-blue-600 bg-blue-50 text-blue-600'
              : 'border-gray-300 bg-white text-gray-700'
          }`}
        >
          <Checkbox
            checked={isAOnlyPromo}
            onCheckedChange={(checked) => onAOnlyPromoChange(checked === true)}
          />
          A口のみ
        </label>
      </ConditionGroup>
    </div>
  );
}
