// 今回入力したコメント（「コメントを追加」で足したもの）を持ち、フッターの操作（保存・申請・承認・差戻しなど）を
// 押したときに、操作とその後のステータスを付けてコメント履歴に入れる（UI/UX分科会 20261210 追加回 決定8・9、UX-238）。
// ・「コメントを追加」の時点ではステータスを付けない（何のステータスのときのコメントか分からないため）
// ・入力欄に残っているコメント（追加を押していないもの）も、操作を押したときに同じく履歴に入れて入力欄を空にする
// ・追加したコメントは消せない（誤りは、誤りである旨のコメントを改めて足す）
// 画面は record を各フッターの操作の確定（確認ダイアログがあれば「はい」）で呼び、戻り値を CommentHistoryPane の log に渡す。
// TODO: API 連携時は、操作の登録と一緒にサーバーへ送り、返ってきた履歴で置き換える。
import { useState } from 'react';

import {
  commentDatetimeOf,
  type CommentHistoryItem,
  type CommentLog,
} from '@/components/shared/common/CommentHistoryCard';

// 画面ごとのフック（支払・計画）が履歴の型を一緒に読み込めるようにする
export type { CommentHistoryItem };

interface UseCommentLogOptions {
  // 画面が持つ履歴（古い順）。今のステータス（いちばん新しい行）を求めるのに使う
  items: CommentHistoryItem[];
  // 入力欄の値と、その更新（操作で履歴に入れたら空にする）
  draftValue: string;
  onDraftChange: (value: string) => void;
  // ログインユーザー名（入力欄に残っているコメントの操作者）
  userName: string;
}

export function useCommentLog({
  items,
  draftValue,
  onDraftChange,
  userName,
}: UseCommentLogOptions): CommentLog {
  const [pending, setPending] = useState<CommentHistoryItem[]>([]);
  const [logged, setLogged] = useState<CommentHistoryItem[]>([]);

  const addPending = (item: CommentHistoryItem) =>
    setPending((prev) => [item, ...prev]);

  const record = (actionType: string, status: string) => {
    const draft = draftValue.trim();
    const datetime = commentDatetimeOf(new Date());
    // 古い順（追加した順）に並べ、入力欄に残っていたコメントをいちばん後にする
    const comments = [
      ...[...pending].reverse().map((p) => ({
        comment: p.comment,
        userName: p.userName,
      })),
      ...(draft ? [{ comment: draft, userName }] : []),
    ];
    if (comments.length === 0) return;
    const recorded = comments.map((c) => ({
      ...c,
      actionType,
      status,
      datetime,
    }));
    setLogged((prev) => [...recorded.reverse(), ...prev]);
    setPending([]);
    if (draft) onDraftChange('');
  };

  const currentStatus =
    logged[0]?.status ?? items[items.length - 1]?.status ?? '';

  return { pending, logged, addPending, record, currentStatus };
}
