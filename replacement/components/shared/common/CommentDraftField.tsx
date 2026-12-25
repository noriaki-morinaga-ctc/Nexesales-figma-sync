// コメントの入力欄（右ペイン「コメント履歴」の上に置く。UI/UX UX-167 → 02 §6「フッターのコメント」）
// ・フッターの「コメント」ボタン（FooterCommentButton）で開くペインの先頭に置く
// ・項目名「コメントを入力」＋3行の入力欄（縦に広げられる）。案内文は「コメントを入力（差戻し理由など）」
// ・右下の「コメントを追加」で、入力したコメントを「今回入力したコメント」に足して入力欄を空にする
//   （Figma #16 フッター案1。この時点では操作・ステータスを付けない。onAdd を渡さない画面は、この欄の中で持って出す）
// ・保存・申請・承認・差戻しなどのフッターの操作を押したときに、今回入力したコメントと入力欄に残っている
//   コメントに操作とその後のステータスを付けて履歴に入れる（useCommentLog。UI/UX分科会 追加回 決定8、UX-238）
// ・追加したコメントは消せない（削除のボタンを付けない。決定9）
// ・状態によって入力できないときは disabled
import { useState } from 'react';
import {
  CommentHistoryCard,
  newCommentHistoryItem,
  type CommentHistoryItem,
} from '@/components/shared/common/CommentHistoryCard';

export interface CommentDraftFieldProps {
  // 入力欄の id（項目名の htmlFor に使う）
  id: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  // ログインユーザー名（「コメントを追加」で足す1件の操作者。共通部品はモックを読まないため画面から渡す）
  userName: string;
  // 「コメントを追加」で足す1件を受け取る（履歴を持つ側〔CommentHistoryPane〕が先頭に足す）
  onAdd?: (item: CommentHistoryItem) => void;
}

export function CommentDraftField({
  id,
  value,
  onChange,
  disabled = false,
  userName,
  onAdd,
}: CommentDraftFieldProps) {
  // onAdd を渡さない画面で、今回入力したコメントを持つ（新しい順）
  const [addedItems, setAddedItems] = useState<CommentHistoryItem[]>([]);
  const canAdd = !disabled && value.trim() !== '';

  const handleAdd = () => {
    if (!canAdd) return;
    const item = newCommentHistoryItem(value.trim(), userName);
    if (onAdd) onAdd(item);
    else setAddedItems((prev) => [item, ...prev]);
    onChange('');
  };

  return (
    <>
      {/* コメントの入力は「入力中の内容」に数えない（data-input-activity-ignore → ui/use-input-activity）。
        入力した値は画面が持ち、支払回数・対象年月の切替や次の伝票へで破棄されないため、
        「入力中の内容は破棄されます」の確認を出さない（UX-167） */}
      <div
        data-input-activity-ignore
        className="space-y-1.5 border-b border-gray-200 pb-3"
      >
        <label htmlFor={id} className="block text-sm font-medium text-gray-700">
          コメントを入力
        </label>
        <textarea
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder="コメントを入力（差戻し理由など）"
          rows={3}
          className="w-full resize-y rounded-lg border border-gray-300 px-3 py-1.5 text-sm focus:ring-2 focus:ring-blue-400 focus:outline-none disabled:cursor-not-allowed disabled:bg-gray-100"
        />
        <div className="flex justify-end">
          <button
            type="button"
            className="btn-action-base btn-action-blue shrink-0"
            disabled={!canAdd}
            onClick={handleAdd}
          >
            コメントを追加
          </button>
        </div>
      </div>
      {!onAdd && <PendingCommentList items={addedItems} />}
    </>
  );
}

interface PendingCommentListProps {
  items: CommentHistoryItem[];
}

// 今回入力したコメント（「コメントを追加」で足し、まだフッターの操作を押していないもの。新しい順）。
// 履歴とは見出しと線で分け、操作・ステータスは出さない。削除のボタンは付けない（決定9）
export function PendingCommentList({ items }: PendingCommentListProps) {
  if (items.length === 0) return null;
  return (
    <section
      aria-label="今回入力したコメント"
      className="space-y-2 border-b border-gray-200 pb-3"
    >
      <div className="text-sm font-medium text-gray-700">
        今回入力したコメント
        <span className="ml-2 text-xs font-normal text-gray-500">
          保存・申請などのボタンを押すと、操作とステータスを付けて履歴に入ります
        </span>
      </div>
      {items.map((item, index) => (
        <CommentHistoryCard key={`pending-${index}`} item={item} />
      ))}
    </section>
  );
}
