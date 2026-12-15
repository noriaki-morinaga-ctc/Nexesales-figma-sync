// 計画詳細・拡売費計画のコメント（今回入力したコメントと、フッターの操作で履歴に入れたコメント）。
// フッターの操作（保存・申請・承認・差戻し・取戻し）の確定で recordAction を呼ぶと、今回入力したコメントに
// 操作名とその後のステータスを付けて履歴に入れる（UI/UX分科会 20261210 追加回 決定8・9、UX-238）。
// handleActionWithToast は、それに加えて操作の完了のトースト（PLAN_FOOTER_ACTION_TOAST）を出す。
// 計画の画面はステータスを持たないため、今のステータスは履歴のいちばん新しい行のステータスとする。
// log は CommentHistoryPane の log に渡す。
import { toast } from 'sonner';

import {
  useCommentLog,
  type CommentHistoryItem,
} from '@/components/shared/common/useCommentLog';
import {
  PLAN_FOOTER_ACTION_LABEL,
  PLAN_FOOTER_ACTION_TOAST,
  planStatusAfterAction,
  type PlanFooterAction,
} from '@/utils/sales-plan/common/planStatusAfterAction';

interface UsePlanCommentLogOptions {
  // ログインユーザー名（入力欄に残っているコメントの操作者。共通の処理はモックを読まないため画面から渡す）
  userName: string;
  // 画面が持つ履歴（古い順）
  items: CommentHistoryItem[];
  // コメントの入力欄の値と、その更新
  commentInput: string;
  setCommentInput: (value: string) => void;
}

export function usePlanCommentLog({
  userName,
  items,
  commentInput,
  setCommentInput,
}: UsePlanCommentLogOptions) {
  const log = useCommentLog({
    items,
    draftValue: commentInput,
    onDraftChange: setCommentInput,
    userName,
  });
  const recordAction = (action: PlanFooterAction) =>
    log.record(
      PLAN_FOOTER_ACTION_LABEL[action],
      planStatusAfterAction(action, log.currentStatus)
    );
  const handleActionWithToast = (action: PlanFooterAction) => {
    recordAction(action);
    toast.success(PLAN_FOOTER_ACTION_TOAST[action]);
  };
  return { log, recordAction, handleActionWithToast };
}
