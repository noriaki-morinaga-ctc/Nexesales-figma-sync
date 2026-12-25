// 支払詳細の合計の金額1つ（項目名＋金額）を枠で囲んで1行に出す部品。
// 追加口カード・拡売費カードの合計（CollapsibleBreakdownTable）と、
// 支払情報サマリの分割（IN）・振替（IN）の合計（FromOtherDeptList）で同じ見た目にする
// （UI/UX UX-171・UI/UX分科会 第3回 決定11・UX-193）。項目名を金額の上に小さく重ねない。
import { cn } from '@/components/ui/utils';

interface AmountChipProps {
  // 項目名（例：請求・支払・合計）
  label: string;
  // 表示する金額（書式を整えた文字）
  value: string;
  // 金額の色（既定は濃い灰色。差額の赤・緑などに使う）
  valueClassName?: string;
}

export function AmountChip({
  label,
  value,
  valueClassName = 'text-gray-900',
}: AmountChipProps) {
  return (
    <span className="inline-flex items-baseline gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-xs whitespace-nowrap text-gray-600">
      {label}
      <span className={cn('text-base font-bold tabular-nums', valueClassName)}>
        {value}
      </span>
    </span>
  );
}
