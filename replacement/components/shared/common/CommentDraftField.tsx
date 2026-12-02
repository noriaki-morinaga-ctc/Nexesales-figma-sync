// コメントの入力欄（右ペイン「コメント履歴」の上に置く。UI/UX UX-167 → 02 §6「フッターのコメント」）
// ・フッターの「コメント」ボタン（FooterCommentButton）で開くペインの先頭に置く
// ・項目名「コメントを入力」＋3行の入力欄（縦に広げられる）。案内文は「コメントを入力（差戻し理由など）」
// ・右下の「コメントを追加」で、入力したコメントを履歴の先頭に足して入力欄を空にする
//   （Figma #16 フッター案1。onAdd を渡さない画面は、足したコメントをこの欄のすぐ下に新しい順で出す）
// ・追加せずに入力したまま申請・承認・差戻しなどをすると、操作と一緒に送る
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
  // onAdd を渡さない画面（自前の履歴の一覧を持つ画面）で、足したコメントを出す（新しい順）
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
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs text-gray-500">
            追加せずに申請・承認・差戻しなどをすると、操作と一緒に送ります
          </p>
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
      {addedItems.map((item, index) => (
        <CommentHistoryCard key={`added-${index}`} item={item} />
      ))}
    </>
  );
}
