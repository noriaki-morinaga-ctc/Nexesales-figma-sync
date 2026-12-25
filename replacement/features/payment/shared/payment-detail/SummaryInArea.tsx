// 支払情報サマリの「分割（IN）」「振替（IN）」の入れ物。「詳細」の表と同じ高さにする
//（高さは useSummaryDetailHeight で測った値。測る前は行の数に合わせた高さのまま → summaryViewHeight.ts）。
import type { ReactNode } from 'react';
import { SummaryInFillContext } from './summaryViewHeight';

interface SummaryInAreaProps {
  // 「詳細」の高さ（useSummaryDetailHeight の heightRem）
  heightRem: string | undefined;
  className?: string;
  children: ReactNode;
}

export function SummaryInArea({
  heightRem,
  className,
  children,
}: SummaryInAreaProps) {
  return (
    <SummaryInFillContext.Provider value={heightRem !== undefined}>
      {/* 高さは「詳細」を測った値（JS で決める値のため inline style） */}
      <div
        className={className}
        style={heightRem ? { height: heightRem } : undefined}
      >
        {children}
      </div>
    </SummaryInFillContext.Provider>
  );
}
