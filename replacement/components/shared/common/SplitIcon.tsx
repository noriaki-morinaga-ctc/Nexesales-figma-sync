// 「分割」のアイコン（全画面で共通）。
// Lucide の Split（上向きの枝分かれの矢印）を90度回して右向きにする。分割は1行を2つに分ける操作で、
// 右向きのほうが画面で行う操作に近いため（手売り・自販機共通。→ UI/UX分科会 20261210 追加回 決定事項10）。
// 行の操作（RowActions の icon）にも渡せるよう、Lucide のアイコンと同じ形（LucideIcon）にしている。
import { forwardRef } from 'react';
import { Split, type LucideProps } from 'lucide-react';

import { cn } from '@/components/ui/utils';

export const SplitIcon = forwardRef<SVGSVGElement, LucideProps>(
  ({ className, ...props }, ref) => (
    <Split ref={ref} className={cn('rotate-90', className)} {...props} />
  )
);
SplitIcon.displayName = 'SplitIcon';
