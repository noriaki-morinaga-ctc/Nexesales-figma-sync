// 商流販売店関連マスタ：本文の 1 行目（表示の切替・表示基準月・全期間表示）。
// ・一覧と計画単位ビューのどちらでも同じ位置・同じ高さで出す。表示基準月・全期間表示は 1 か所だけに置き、タブを切り替えても続く
// ・表示の切替は共通部品 SegmentToggle（→ 02 §6）。計画単位を一度も開いていない間は「計画単位ビュー」を押せない
// ・右端にはモック確認用の権限切替を置く（受け取って並べるだけ）

import type { ReactNode } from 'react';
import { MonthYearPicker } from '@/components/ui/month-year-picker';
import { RequiredBadge } from '@/components/ui/required-badge';
import { Switch } from '@/components/ui/switch';
import { HeaderDivider } from '@/components/shared/common/HeaderDivider';
import { SegmentToggle } from '@/components/shared/common/SegmentToggle';
import { FORM_LABEL_CLASS } from '@/styles/commonStyles';
import {
  MASTER_VIEWS,
  PLAN_UNIT_VIEW_DISABLED_REASON,
  VIEW_ALL_PERIODS_ID,
  VIEW_BASE_MONTH_ID,
  VIEW_OPTION_LABEL,
  type MasterView,
} from '@/features/master/distribution-retailer-master/constants';

interface ViewSwitchBarProps {
  activeView: MasterView;
  /** 「計画単位ビュー」を押せるか（計画単位を保持しているとき） */
  canOpenPlanUnit: boolean;
  onSelectView: (view: MasterView) => void;
  baseMonth: string;
  onBaseMonthChange: (month: string) => void;
  isAllPeriods: boolean;
  onAllPeriodsChange: (isAllPeriods: boolean) => void;
  /** 右端に置く部品（モック用の権限切替） */
  rightSlot?: ReactNode;
}

export function ViewSwitchBar({
  activeView,
  canOpenPlanUnit,
  onSelectView,
  baseMonth,
  onBaseMonthChange,
  isAllPeriods,
  onAllPeriodsChange,
  rightSlot,
}: ViewSwitchBarProps) {
  const options = MASTER_VIEWS.map((view) => {
    const isDisabled = view === 'planUnit' && !canOpenPlanUnit;
    return {
      value: view,
      label: VIEW_OPTION_LABEL[view],
      disabled: isDisabled,
      title: isDisabled ? PLAN_UNIT_VIEW_DISABLED_REASON : undefined,
    };
  });

  return (
    <div className="mb-2 flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2">
      <SegmentToggle
        ariaLabel="表示の切替"
        options={options}
        value={activeView}
        // 選ばれている側をもう一度押しても何もしない（→ 02 §6）
        onChange={(view) => {
          if (view !== activeView) onSelectView(view);
        }}
        // 本文全体を切り替える、この画面でいちばん大事な切替のため大きい版（→ 02 §6）
        size="lg"
      />
      <HeaderDivider />
      <div className="flex items-center gap-2">
        <label
          htmlFor={VIEW_BASE_MONTH_ID}
          className={`${FORM_LABEL_CLASS} flex items-center whitespace-nowrap`}
        >
          <RequiredBadge />
          表示基準月
        </label>
        <MonthYearPicker
          id={VIEW_BASE_MONTH_ID}
          value={baseMonth}
          onChange={onBaseMonthChange}
          required
          ariaLabel="表示基準月を選択"
        />
      </div>
      <div className="flex items-center gap-2">
        <label
          htmlFor={VIEW_ALL_PERIODS_ID}
          className={`${FORM_LABEL_CLASS} whitespace-nowrap`}
        >
          全期間表示
        </label>
        {/* 状態は つまみの位置・色・ON／OFF の文言 で示す（色だけに頼らない） */}
        <Switch
          id={VIEW_ALL_PERIODS_ID}
          checked={isAllPeriods}
          onCheckedChange={onAllPeriodsChange}
          className="h-5 w-9 data-[state=checked]:bg-green-600 data-[state=unchecked]:bg-gray-300"
        />
        {/* 画面の背景（bg-app-background）の上に載るので、文字は 1 段濃い色にする
            （text-gray-500 は約3.9:1、text-green-700 は約4.0:1 で 4.5:1 に届かない → 06 主要カラーコントラスト） */}
        <span
          className={`text-sm font-medium whitespace-nowrap ${
            isAllPeriods ? 'text-green-800' : 'text-gray-600'
          }`}
        >
          {isAllPeriods ? 'ON' : 'OFF'}
        </span>
      </div>
      {rightSlot && <div className="ml-auto">{rightSlot}</div>}
    </div>
  );
}
