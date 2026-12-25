import { Minus, Plus } from 'lucide-react';

import { BUTTON_BASE, BUTTON_STYLES } from '@/styles/commonStyles';

interface ExpandCollapseButtonProps {
  // すべて開いている（＝押すと折り畳む）か
  isExpanded: boolean;
  // 押したとき（開いていれば折り畳み、閉じていれば全展開）
  onToggle: () => void;
  // 表の見出しの中に置くときの小さい版（見出しの高さ 1.75rem に収める）
  isCompact?: boolean;
  // 開閉する行が1件も無いとき（押せない・灰色）
  disabled?: boolean;
  // 何を開閉するかの説明（マウスを乗せたときに出す。例：「分割の枝番行を全て展開」）
  title?: string;
}

// 表の見出しの中に置く小さいボタンの寸法（見出しの高さ 1.75rem に収める）。
// 見出しに置くほかの文字付きボタン（一括チェックの「全選択」「全解除」など）もこれにそろえる（UX-159）。
// 高さは h-5（1.25rem）で決め、行間は個別に指定しない（→ 01 行間）。
export const HEADER_BUTTON_SIZE_CLASS = 'h-5 px-1.5 py-0';
export const HEADER_BUTTON_ICON_CLASS = 'h-3.5 w-3.5';

// 表の行を一括で開閉する「全展開」「折り畳み」の切り替えボタン（10/27 第4回 決定事項12・13・14。UI/UX UX-148）。
// 1つのボタンで、閉じているときは「全展開」（＋）、すべて開いているときは「折り畳み」（－）と出す。
// 表では先頭の列の見出しの中（表の左上）に置く（ExpandCollapseInnerHeader・withExpandCollapseHeader）。
// 分割・伝票の開閉の列の見出しにも、アイコンだけのボタンではなくこのボタンを置く（UI/UX UX-159）。
// AG Grid の行の開閉に使うときは useGridExpandAll で状態と処理を受け取る。
// 補助項目の表示・非表示のように画面が開閉を持つときは、その状態をそのまま渡す。
export function ExpandCollapseButton({
  isExpanded,
  onToggle,
  isCompact = false,
  disabled = false,
  title,
}: ExpandCollapseButtonProps) {
  const sizeClass = isCompact ? HEADER_BUTTON_SIZE_CLASS : 'px-2 py-1';
  const iconClass = isCompact ? HEADER_BUTTON_ICON_CLASS : 'h-4 w-4';
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      title={title}
      aria-pressed={isExpanded}
      className={`${disabled ? BUTTON_STYLES.disabled : BUTTON_STYLES.cancel} ${BUTTON_BASE} flex shrink-0 items-center gap-1 text-sm font-normal whitespace-nowrap ${sizeClass}`}
    >
      {isExpanded ? (
        <Minus className={iconClass} />
      ) : (
        <Plus className={iconClass} />
      )}
      {isExpanded ? '折り畳み' : '全展開'}
    </button>
  );
}
