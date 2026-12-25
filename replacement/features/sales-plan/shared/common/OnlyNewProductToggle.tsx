import { useId } from 'react';

import { GuideTooltip } from '@/components/shared/common/GuideTooltip';

interface OnlyNewProductToggleProps {
  // チェックしているか（サマリ商品名の候補を新商品だけにする）
  checked: boolean;
  onChange: (checked: boolean) => void;
  // 押せないとき（基準の対象年月が未入力など）
  disabled?: boolean;
  // 絞り込みの基準などの説明。渡すとチェックの右に「ⓘ 説明」のツールチップを出す
  guide?: string;
}

// 「新商品のみ表示」のチェック（計画詳細・シミュレーションの右ペイン共通）。
// サマリ商品名の候補を絞るチェックのため、「サマリ商品名」の項目名のすぐ右に置く
// （項目名と同じ行。販売計画・拡売費計画で位置をそろえる → Figma 計画詳細(マージン率固定、NET入力) #70・UI/UX UX-216）。
// 説明（絞り込みの基準・使えない理由）は行に並べず、GuideTooltip に入れる。
export function OnlyNewProductToggle({
  checked,
  onChange,
  disabled = false,
  guide,
}: OnlyNewProductToggleProps) {
  const id = useId();
  return (
    <span className="inline-flex items-center gap-2">
      <span className="inline-flex items-center gap-1">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
        />
        <label
          htmlFor={id}
          className={`text-sm ${disabled ? 'text-gray-400' : 'text-gray-700'}`}
        >
          新商品のみ表示
        </label>
      </span>
      {guide && <GuideTooltip text={guide} />}
    </span>
  );
}
