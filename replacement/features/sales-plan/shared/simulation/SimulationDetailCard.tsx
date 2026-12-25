// 販売計画シミュレーション（マージン率固定・NET入力／NET固定）の開閉カード「シミュレーション（詳細）」の枠と見出しの行
// （UI/UX分科会 第2回 決定4 → 02 §6「カードの見出しの行の左右」）。
// ・タイトル行の左（titleActions）：表示の切替（商品区分 ｜ 反映済を除く・不採用を除く）
// ・タイトル行の右（headerActions）：販売計画(コピー元)（カード全体への操作）
// ・本文の先頭：その表に対する条件（対象期間）を、販売計画(集計)と同じ灰色の帯に置く。
// ・表のすぐ上の行の右：＋明細追加（右端）（UI/UX UX-135）。凡例は左端の列の見出しのツールチップ（UX-190）
import type { ReactNode } from 'react';
import { FileSearch, Plus } from 'lucide-react';

import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { HeaderDivider } from '@/components/shared/common/HeaderDivider';
import {
  SegmentToggle,
  type SegmentToggleOption,
} from '@/components/shared/common/SegmentToggle';
import {
  BUTTON_BASE,
  BUTTON_STYLES,
  FORM_LABEL_CLASS,
  GRID_CARD_BODY_CLASS,
  CARD_HEADER_BUTTON_HEIGHT_CLASS,
} from '@/styles/commonStyles';
import { CONDITION_BAR_CLASS } from '@/features/sales-plan/shared/plan-detail/PlanAggregationConditionBar';

interface ExcludeCheckboxProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

// 「〜を除く」の表示の絞り込み（チェックで該当の行を表から外す）
function ExcludeCheckbox({ label, checked, onChange }: ExcludeCheckboxProps) {
  return (
    <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-gray-300 text-brand-blue focus:ring-blue-500"
      />
      <span className={FORM_LABEL_CLASS}>{label}</span>
    </label>
  );
}

interface SimulationDetailCardProps {
  // 商品区分の切替（件数付きの選択肢・選んでいる区分）
  productTypeOptions: SegmentToggleOption<string>[];
  productType: string;
  onProductTypeChange: (productType: string) => void;
  shouldExcludeReflected: boolean;
  onExcludeReflectedChange: (checked: boolean) => void;
  shouldExcludeRejected: boolean;
  onExcludeRejectedChange: (checked: boolean) => void;
  // 販売計画(コピー元)：自計画の参照の下ペインを開閉する
  onToggleReference: () => void;
  // ＋明細追加
  onAddRow: () => void;
  // 条件の帯に置く対象期間の入力（SimulationPeriodPicker）
  period: ReactNode;
  children: ReactNode;
}

export function SimulationDetailCard({
  productTypeOptions,
  productType,
  onProductTypeChange,
  shouldExcludeReflected,
  onExcludeReflectedChange,
  shouldExcludeRejected,
  onExcludeRejectedChange,
  onToggleReference,
  onAddRow,
  period,
  children,
}: SimulationDetailCardProps) {
  return (
    <CollapsibleCard
      title="シミュレーション（詳細）"
      titleActions={
        <>
          {/* 商品区分の切替（自販機・計画詳細と同じ共通部品 SegmentToggle → 02 §6・UI/UX UX-090）。
              各区分の明細件数を名前の右に出す（ギフトは1セット1件 → 02 §6・UI/UX UX-118） */}
          <SegmentToggle
            ariaLabel="商品区分"
            options={productTypeOptions}
            value={productType}
            onChange={onProductTypeChange}
          />
          <HeaderDivider />
          <ExcludeCheckbox
            label="反映済を除く"
            checked={shouldExcludeReflected}
            onChange={onExcludeReflectedChange}
          />
          <ExcludeCheckbox
            label="不採用を除く"
            checked={shouldExcludeRejected}
            onChange={onExcludeRejectedChange}
          />
        </>
      }
      headerActions={
        <>
          {/* 参照ボタン：自計画を参照し、コピーで明細へ行追加 */}
          <button
            type="button"
            onClick={onToggleReference}
            className={`${CARD_HEADER_BUTTON_HEIGHT_CLASS} flex items-center gap-1 px-3 py-1 text-sm whitespace-nowrap ${BUTTON_STYLES.outline} ${BUTTON_BASE}`}
          >
            <FileSearch className="h-4 w-4" />
            販売計画(コピー元)
          </button>
        </>
      }
    >
      <div className={GRID_CARD_BODY_CLASS}>
        {/* 表のすぐ上の1行：左に条件の帯（対象期間。詳細の対象期間で、集計の対象期間とは連動しない）、
            右に 明細追加（右端）（→ 02 §6「カードの見出しの行の左右」・UX-135。ユーザー指示で1行にまとめた） */}
        <div className="flex items-center gap-2 pb-3">
          <div className={`flex ${CONDITION_BAR_CLASS}`}>
            <div className="flex items-center px-3">{period}</div>
          </div>
          {/* 行の追加経路（コピー由来）を示すカラーバーの凡例は、対象年月の列の見出しのツールチップで出す（UX-190）。ここから右寄せ */}
          <button
            type="button"
            onClick={onAddRow}
            className="btn-toolbar-outline ml-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            明細追加
          </button>
        </div>
        {children}
      </div>
    </CollapsibleCard>
  );
}
