// 必須の印。項目名の後ろに赤字で「※必須」を出す（UI/UX UX-139。Figma コメント 計画詳細(NET) #49）。
// 色は赤 red-700（#b91c1c＝GRID_COLORS.requiredEmptyBorder と同じ。白地でコントラスト比 AA を満たす → 06）。
// 狭い列見出しの中でも「※必須」が折り返して潰れないよう、折り返さず縮めない
export function RequiredBadge() {
  return (
    <span className="inline-flex shrink-0 items-center ml-1 align-middle whitespace-nowrap text-xs font-bold text-red-700">
      ※必須
    </span>
  );
}
