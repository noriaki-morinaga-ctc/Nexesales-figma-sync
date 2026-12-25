import type { ReactNode } from 'react';

import { cn } from '@/components/ui/utils';

interface ExpandAreaProps {
  // 開いているか（開閉の状態は使う側が持つ。開閉ボタンの aria-expanded と同じ値を渡す）
  open: boolean;
  // 中身の要素の id（開閉ボタンの aria-controls に渡す）
  id?: string;
  // 外側の要素（グリッドの中での置き場所など）
  className?: string;
  // 中身の要素（グリッドの列の取り方など。余白・線は中に置いた要素に付ける。動く要素に余白を付けると高さ 0 まで縮まない）
  contentClassName?: string;
  children: ReactNode;
}

// 開閉する欄（「他N件」の一覧・内訳の表・情報欄など）を、開閉カード（CollapsibleCard）と
// 同じ速さ・緩急（ease-in-out）で開閉する。開くときは高さを 0 から中身の高さまで 0.5 秒で伸ばし、閉じるときも 0.5 秒で縮める（globals.css の .expand-motion）。
// 「ぱっ」と出し入れしない（Figma 計画詳細(NET) #18・UI/UX UX-250）。
// 高さは測らず、外側の行の高さ（grid-template-rows）を 0fr ↔ 1fr で動かす。中に AG Grid の表があって開いてから
// 表の高さが決まっても、途中で跳ねずに追従する。閉じても中身は残し（入力・表を作り直さない）、閉じ終わったら
// display: none にして場所を取らない（読み上げ・Tab でも飛ばす）。動きを減らす設定（prefers-reduced-motion）のときは動かさない。
export function ExpandArea({
  open,
  id,
  className,
  contentClassName,
  children,
}: ExpandAreaProps) {
  return (
    <div
      className={cn('expand-motion', className)}
      data-state={open ? 'open' : 'closed'}
    >
      <div id={id} className={cn('expand-motion-content', contentClassName)}>
        {children}
      </div>
    </div>
  );
}
