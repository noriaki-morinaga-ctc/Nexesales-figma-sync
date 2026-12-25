import { useSyncExternalStore, type MouseEvent } from 'react';

import { ExpandCollapseButton } from './ExpandCollapseButton';
import type { ExpandCollapseHeaderStore } from '@/types/expandCollapseHeader';

interface ExpandCollapseInnerHeaderProps {
  // 列・列グループの見出しの名前（AG Grid が渡す）
  displayName: string;
  // 「全展開」「折り畳み」の状態の入れ物（innerHeaderComponentParams で渡す）
  store: ExpandCollapseHeaderStore;
}

// ボタンの押下・ドラッグを見出しへ伝えない（並べ替え・列の移動を始めない）
const handleHeaderEvent = (e: MouseEvent) => e.stopPropagation();

// 表の左上（先頭の列・列グループの見出し）の名前の右に「全展開」「折り畳み」を置く見出しの中身（UI/UX UX-148）。
// AG Grid 公式の innerHeaderComponent／innerHeaderGroupComponent として使い、並べ替え・絞り込みの印は
// AG Grid の見出しのまま残す。ボタンのための行を表の上に作らない。
export function ExpandCollapseInnerHeader({
  displayName,
  store,
}: ExpandCollapseInnerHeaderProps) {
  const { isExpanded, onToggle, isHidden } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot
  );
  return (
    // 右の余白（pr-1）は、フォーカスの青枠（ring-2）が見出しの文字の入れ物（.ag-header-cell-text の overflow: hidden）で切れないため
    <div className="flex min-w-0 items-center gap-2 pr-1">
      <span className="truncate">{displayName}</span>
      {!isHidden && (
        <span
          className="flex shrink-0"
          onClick={handleHeaderEvent}
          onMouseDown={handleHeaderEvent}
        >
          <ExpandCollapseButton
            isExpanded={isExpanded}
            onToggle={onToggle}
            isCompact
          />
        </span>
      )}
    </div>
  );
}
