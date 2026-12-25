// 必須の印。赤字の「※」だけを出す（必須バッジ・「必須」の文字は使わない。UI/UX分科会 第3回 決定21・UI/UX UX-197）。
// ・入力エリア・検索エリアの項目名は、項目名の前（左）に付ける（position="before"。既定。項目名の右揃えはそのまま → 決定22）
// ・表の見出しは、見出しの名前の末尾に付ける（position="after" → 決定23。AG Grid の列は withRequiredHeader）
// 色は赤 red-700（#b91c1c＝GRID_COLORS.requiredEmptyBorder と同じ。白地でコントラスト比 AA を満たす → 06）。
// 読み上げでは「必須」と読ませる（「※」は読み上げない）。狭い見出しの中でも折り返して潰れないよう、縮めない
import { cn } from './utils';

interface RequiredBadgeProps {
  // 項目名の前（入力・検索エリア）か、後ろ（表の見出し）か
  position?: 'before' | 'after';
}

export function RequiredBadge({ position = 'before' }: RequiredBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center align-middle font-bold whitespace-nowrap text-red-700',
        position === 'before' ? 'mr-0.5' : 'ml-0.5'
      )}
    >
      <span aria-hidden="true">※</span>
      <span className="sr-only">必須</span>
    </span>
  );
}
