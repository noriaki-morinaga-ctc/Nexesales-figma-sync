// 販売計画(集計)（計画詳細の手売り）の条件エリア（UI/UX分科会 第2回 決定6・決定9）。
// ・PlanAggregationViewSwitch：開閉カードのタイトル行（titleActions）に置く表示の切替［年間集計｜拡売費集計｜詳細｜グラフ］
//   と、その右の「›」＋期間の切替［n月｜累計｜年間］。期間は詳細・グラフのときだけ出す
//   （年間集計・拡売費集計では場所を空けたまま隠し、タイトル行の並びがずれないようにする）。
//   表示単位も表示の切替のため、タイトル行の最後（縦の区切り線の右）に置く（→ 02 §6「カードの見出しの行の左右」）。
// ・PlanAggPeriodSwitch：「›」＋期間の切替［n月｜累計｜年間］。「累計」を選んでいるときだけ、そのすぐ右に
//   累計の期間（開始月〜終了月）の入力欄 CumulativeRangeInput を出す（UI/UX分科会 追加回 決定3・4、UX-237）。
// ・PlanAggDisplayUnitToggle：タイトル行の表示単位［円｜千円］（販売計画(集計)の手売り・自販機、シミュレーション（集計）で共通）。
// ・PlanAggregationConditionBar：本文の先頭に置く条件の帯。薄い灰色の枠の中に、縦の区切り線で区切った
//   「項目名＋操作」のまとまり（〔対象期間〕・集計対象・拡売費集計対象・拡売費の集計）を横に並べる。
import { useState, type ReactNode } from 'react';
import { ChevronRight, SlidersHorizontal } from 'lucide-react';

import { Checkbox } from '@/components/ui/checkbox';
import { NumericInput } from '@/components/ui/numeric-input';
import { SegmentToggle } from '@/components/shared/common/SegmentToggle';
import { HeaderDivider } from '@/components/shared/common/HeaderDivider';
import { FORM_LABEL_CLASS, TEXT_INPUT_CLASS } from '@/styles/commonStyles';
import type {
  CumulativeRange,
  ExpenseMonthBasis,
} from '@/utils/sales-plan/common/aggregationCalc';

// 表示する集計（年間集計・拡売費集計・詳細・グラフ）
export type PlanAggView = 'annual' | 'expense' | 'detail' | 'graph';
// 詳細・グラフの期間（対象月合計・累計・年間）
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
  // 対象月（「10月」の表記に使う。例：'10'）
  month: string;
  cumulativeRange: CumulativeRange;
  onCumulativeRangeChange: (range: CumulativeRange) => void;
  displayUnit: PlanAggDisplayUnit;
  onDisplayUnitChange: (unit: PlanAggDisplayUnit) => void;
}

export function PlanAggregationViewSwitch({
  view,
  onViewChange,
  period,
  onPeriodChange,
  month,
  cumulativeRange,
  onCumulativeRangeChange,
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
      <div className={showPeriod ? '' : 'invisible'}>
        <PlanAggPeriodSwitch
          ariaLabel="集計期間"
          period={period}
          onPeriodChange={onPeriodChange}
          month={month}
          cumulativeRange={cumulativeRange}
          onCumulativeRangeChange={onCumulativeRangeChange}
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

interface PlanAggPeriodSwitchProps {
  ariaLabel: string;
  period: PlanAggPeriod;
  onPeriodChange: (period: PlanAggPeriod) => void;
  // 対象月（「10月」の表記に使う。例：'10'）
  month: string;
  cumulativeRange: CumulativeRange;
  onCumulativeRangeChange: (range: CumulativeRange) => void;
}

// 「›」＋期間の切替［n月｜累計｜年間］。「累計」のボタンには期間を書かず、「累計」を選んでいるときだけ
// すぐ右に累計の期間の入力欄を出す（UI/UX分科会 追加回 決定4。計画詳細の手売り・自販機で共通）
export function PlanAggPeriodSwitch({
  ariaLabel,
  period,
  onPeriodChange,
  month,
  cumulativeRange,
  onCumulativeRangeChange,
}: PlanAggPeriodSwitchProps) {
  return (
    <div className="flex items-center gap-2">
      <ChevronRight className="h-5 w-5 text-gray-400" aria-hidden="true" />
      <SegmentToggle
        kind="child"
        ariaLabel={ariaLabel}
        options={[
          // 「合計」は付けない（Figma 計画詳細(自販機) #51・UX-244）
          { value: 'monthly', label: `${month}月` },
          { value: 'cumulative', label: '累計' },
          { value: 'yearly', label: '年間' },
        ]}
        value={period}
        onChange={onPeriodChange}
      />
      {period === 'cumulative' && (
        <CumulativeRangeInput
          value={cumulativeRange}
          onChange={onCumulativeRangeChange}
        />
      )}
    </div>
  );
}

interface CumulativeRangeInputProps {
  value: CumulativeRange;
  onChange: (range: CumulativeRange) => void;
}

// 累計の期間の入力欄（開始月〜終了月。上下のボタンは出さない＝ NumericInput。決定5）
export function CumulativeRangeInput({
  value,
  onChange,
}: CumulativeRangeInputProps) {
  return (
    <div className="flex items-center gap-1">
      <MonthInput
        ariaLabel="累計の開始月"
        value={value.start}
        onCommit={(start) => onChange({ ...value, start })}
      />
      <span className="text-sm">～</span>
      <MonthInput
        ariaLabel="累計の終了月"
        value={value.end}
        onCommit={(end) => onChange({ ...value, end })}
      />
      <span className="text-sm text-gray-700">月</span>
    </div>
  );
}

interface MonthInputProps {
  ariaLabel: string;
  value: number;
  onCommit: (month: number) => void;
}

// 月（1〜12）の入力欄。入力中は打った文字をそのまま見せ、1〜12 の整数になったときだけ確定する。
// 欄を離れたら確定している月に戻す（消したまま離れても期間が 0月 にならないように）
function MonthInput({ ariaLabel, value, onCommit }: MonthInputProps) {
  const [text, setText] = useState(String(value));
  const [prevValue, setPrevValue] = useState(value);
  if (prevValue !== value) {
    setPrevValue(value);
    setText(String(value));
  }
  return (
    <NumericInput
      min="1"
      max="12"
      maxFractionDigits={0}
      value={text}
      aria-label={ariaLabel}
      onChange={(e) => {
        setText(e.target.value);
        const month = Number(e.target.value);
        if (e.target.value !== '' && month >= 1 && month <= 12) onCommit(month);
      }}
      onBlur={() => setText(String(value))}
      className={`${TEXT_INPUT_CLASS} h-8 w-14 text-right`}
    />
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
        kind="option"
        ariaLabel="表示単位"
        options={DISPLAY_UNIT_OPTIONS}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}

// 条件の帯（UX-134。シミュレーション（詳細）の条件の帯でも使う）。背景の色も枠も付けない（UX-245）
export const CONDITION_BAR_CLASS = 'items-center gap-y-1.5 py-1.5';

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
  // 帯の右端に置くもの（表全体に関わる凡例。帯と表の間に凡例だけの行を作らない → UX-245）
  trailing?: ReactNode;
}

export function PlanAggregationConditionBar({
  leading,
  trailing,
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
          className={`flex h-7 items-center gap-1.5 rounded-lg border-2 border-brand-blue px-2.5 text-sm font-medium whitespace-nowrap transition-colors focus:ring-2 focus:ring-blue-500 focus:outline-none ${
            filled
              ? 'bg-brand-blue text-white hover:bg-brand-blue-dark'
              : 'bg-white text-brand-blue hover:bg-blue-50'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          集計対象選択
          {/* 集計対象を指定しているかをペインを開かずに分かるようにする印 */}
          {isAggTargetSpecified && (
            <span className="rounded-full bg-white px-1.5 text-xs font-bold text-brand-blue">
              指定あり
            </span>
          )}
        </button>
      </ConditionGroup>
      <HeaderDivider />
      <ConditionGroup label="拡売費集計対象">
        <SegmentToggle
          kind="option"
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
              ? 'border-brand-blue bg-blue-50 text-brand-blue'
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
      {trailing && (
        <div className="ml-auto flex items-center px-3">{trailing}</div>
      )}
    </div>
  );
}
