// 拡売費の表の上の「明細追加」ボタン（支払詳細の拡売費の表で共通）。
// ・入力ペインを持つ画面（手売りの請求書有・無）：押すと右ペインを開く（onOpen）。行数の入力は付けない。
// ・入力ペインを持たない画面（商流販売店に紐づけ無し）：押すと行数の窓を出し、入れた行数をまとめて足す（onAddRows。
//   UI/UX分科会 第4回 決定1。UX-273 → 02 §7「行数を指定して足す」）。
import { Plus } from 'lucide-react';
import { RowCountPopoverButton } from '@/components/shared/common/RowCountPopover';

interface AddExpenseButtonProps {
  // 右ペインを開く（入力ペインを持つ画面）
  onOpen?: () => void;
  // 行数を入れてまとめて足す（入力ペインを持たない画面。渡すと onOpen より優先）
  onAddRows?: (count: number) => void;
  // 押せないとき（未承認NETの一覧を選んでいるとき）
  disabled: boolean;
}

export function AddExpenseButton({
  onOpen,
  onAddRows,
  disabled,
}: AddExpenseButtonProps) {
  if (onAddRows) {
    return (
      <RowCountPopoverButton
        countLabel="追加する行数"
        onSubmit={onAddRows}
        ariaLabel="明細追加"
        disabled={disabled}
      >
        <Plus className="h-4 w-4" />
        明細追加
      </RowCountPopoverButton>
    );
  }
  return (
    <button
      onClick={() => onOpen?.()}
      disabled={disabled}
      className="btn-toolbar-outline"
      aria-label="明細追加"
    >
      <Plus className="h-4 w-4" />
      明細追加
    </button>
  );
}
