// 商流販売店関連マスタ：計画単位ビューの「担当が決まっていない商品分類」の行（グリッドの上。未保存の変更を含めて判定する）。
// ・どの行にもチェックが付いていない商品分類：赤系の印「〔名称〕」
// ・担当はいるが、担当がいない月がある商品分類：黄系の印「〔名称〕（YYYY年M月まで）」「（YYYY年M月から）」「（…まで、…から）」（T-062）
// ・印が 1 つも無いときだけ「ありません（すべての商品分類に担当が決まっています）」
// 2026-11-29（範囲 A）に PlanUnitView.tsx から分けた

import { Badge } from '@/components/ui/badge';
import { FORM_LABEL_CLASS } from '@/styles/commonStyles';
import { productClassName } from '@/features/master/distribution-retailer-master/constants';
import type { OwnerGap } from '@/features/master/distribution-retailer-master/utilsProductClassOwners';
import { ownerGapText } from '@/features/master/distribution-retailer-master/utilsView';

// 担当が決まっていない商品分類の印（赤系）と、担当がいない月がある商品分類の印（黄系）
const UNASSIGNED_BADGE_CLASS = 'border-red-300 bg-red-50 text-red-800';
const GAP_BADGE_CLASS = 'border-amber-300 bg-amber-50 text-amber-900';

interface OwnerGapNoteProps {
  /** どの行にもチェックが付いていない商品分類のコード */
  unassignedCodes: string[];
  /** 担当がいない月がある商品分類 */
  gaps: OwnerGap[];
}

export function OwnerGapNote({ unassignedCodes, gaps }: OwnerGapNoteProps) {
  const isAllAssigned = unassignedCodes.length === 0 && gaps.length === 0;
  return (
    <div className="mb-2 flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span className={`${FORM_LABEL_CLASS} whitespace-nowrap`}>
        担当が決まっていない商品分類
      </span>
      {isAllAssigned && (
        <span className="text-gray-700">
          ありません（すべての商品分類に担当が決まっています）
        </span>
      )}
      {unassignedCodes.map((code) => (
        <Badge key={code} className={UNASSIGNED_BADGE_CLASS}>
          {productClassName(code)}
        </Badge>
      ))}
      {gaps.map((gap) => (
        <Badge key={gap.code} className={GAP_BADGE_CLASS}>
          {ownerGapText(productClassName(gap.code), gap)}
        </Badge>
      ))}
    </div>
  );
}
