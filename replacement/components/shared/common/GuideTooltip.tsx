import { Info } from 'lucide-react';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

interface GuideTooltipProps {
  // マウスを乗せた・フォーカスしたときに出す操作の説明
  text: string;
  // 濃い色の帯（下ペインの見出しの帯など）の上に置くとき true。文字と印を薄いグレー（slate-200）にする
  onDark?: boolean;
}

// 操作の説明（下ペインの手順など）を、本文の行にせずツールチップで出す「説明」の印（UI/UX UX-164）。
// 見出しの行（ステップ・状態の印と同じ行）の右に置き、行を増やさない。
// アイコンだけにせず「説明」の文字を付ける（→ 02 §6「アイコンだけにしない」）。
// キーボードでも開けるよう tabIndex を付ける（→ 06）。
export function GuideTooltip({ text, onDark = false }: GuideTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className={`inline-flex cursor-help items-center gap-1 rounded text-xs whitespace-nowrap focus:ring-2 focus:ring-blue-500 focus:outline-none ${onDark ? 'text-slate-200' : 'text-gray-600'}`}
        >
          <Info className="h-4 w-4" aria-hidden="true" />
          説明
        </span>
      </TooltipTrigger>
      <TooltipContent className="max-w-120 text-left">{text}</TooltipContent>
    </Tooltip>
  );
}
