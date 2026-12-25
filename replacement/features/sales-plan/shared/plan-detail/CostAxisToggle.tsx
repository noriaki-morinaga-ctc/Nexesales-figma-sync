// 原価軸（支社受渡原価／実原価）の切替（補足2-3）。計画詳細（手売り）の販売計画(集計)の見出しの行と、
// 開閉カード「販売計画」のタイトル行の両方に置き、同じ値を渡して連動させる（UI/UX分科会 第2回 決定7・決定9）。
// 実原価の閲覧権限が無いユーザーには出さない（canViewActualCost。呼ぶ側で判定する → FR-0074-11）。
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  SegmentToggle,
  type SegmentToggleOption,
} from '@/components/shared/common/SegmentToggle';
import { FORM_LABEL_CLASS } from '@/styles/commonStyles';
import {
  COST_AXIS_LABELS,
  type CostAxis,
} from '@/utils/sales-plan/common/costUnitPrice';

// 選択肢（COST_AXIS_LABELS の順）
const COST_AXIS_OPTIONS: SegmentToggleOption<CostAxis>[] = [
  { value: 'transfer', label: COST_AXIS_LABELS.transfer },
  { value: 'actual', label: COST_AXIS_LABELS.actual },
];

// モック表現の注記：実原価は支社受渡原価からの仮算出値、閲覧権限もモックログインユーザー固定であることを示す
const MOCK_NOTE =
  '実原価は支社受渡原価×0.94で仮算出した参考値です（実原価マスタが未実装のため）。閲覧権限もモックログインユーザーに固定して表現しています。';

interface CostAxisToggleProps {
  value: CostAxis;
  onChange: (axis: CostAxis) => void;
  // 項目名「原価軸」を出すか（販売計画(集計)の条件の帯では帯の側で項目名を出すため false にする）
  showLabel?: boolean;
  // 切替の大きさ（SegmentToggle の size。条件の帯では sm）
  size?: 'md' | 'sm';
}

export function CostAxisToggle({
  value,
  onChange,
  showLabel = true,
  size = 'md',
}: CostAxisToggleProps) {
  return (
    <div className="flex items-center gap-2">
      {showLabel && (
        <span className={`${FORM_LABEL_CLASS} whitespace-nowrap`}>原価軸</span>
      )}
      <SegmentToggle
        kind="option"
        ariaLabel="原価軸"
        options={COST_AXIS_OPTIONS}
        value={value}
        onChange={onChange}
        size={size}
      />
      {/* モック表現の注記はホバー時に出す（実装は行わずモック上の表現のみ） */}
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            tabIndex={0}
            className="cursor-help text-xs whitespace-nowrap text-gray-600"
          >
            ※モック表現
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-80">{MOCK_NOTE}</TooltipContent>
      </Tooltip>
    </div>
  );
}
