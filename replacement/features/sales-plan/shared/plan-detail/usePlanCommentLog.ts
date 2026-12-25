// 計画詳細・拡売費計画のコメント（今回入力したコメントと、フッターの操作で履歴に入れたコメント）。
// フッターの操作（保存・申請・承認・差戻し・取戻し）の確定で recordAction を呼ぶと、今回入力したコメントに
// 操作名とその後のステータスを付けて履歴に入れる（UI/UX分科会 20261210 追加回 決定8・9、UX-238）。
// runAction は、それに加えて ASD「フッター動線の整理」の表（PLAN_FOOTER_FLOW）のとおりに、確認ダイアログ・
// 完了のトースト・計画一覧への遷移を行う（UI/UX分科会 第4回 決定7）。
// 計画の画面はステータスを持たないため、今のステータスは履歴のいちばん新しい行のステータスとする。
// log は CommentHistoryPane の log に渡す。
import { runFooterOperation } from '@/components/shared/common/footerOperation';

import {
  useCommentLog,
  type CommentHistoryItem,
} from '@/components/shared/common/useCommentLog';
import {
  PLAN_FOOTER_ACTION_LABEL,
  PLAN_FOOTER_ACTION_TOAST,
  PLAN_FOOTER_FLOW,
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
  // 申請・承認・差戻しの後に移る一覧（前回の検索条件を保持した計画一覧）
  onToList?: () => void;
}

export function usePlanCommentLog({
  userName,
  items,
  commentInput,
  setCommentInput,
  onToList,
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
  // フッターの操作。確認でキャンセルしたら false（perform も履歴も行わない）
  const runAction = (action: PlanFooterAction, perform?: () => void) =>
    runFooterOperation({
      flow: PLAN_FOOTER_FLOW[action],
      label: PLAN_FOOTER_ACTION_LABEL[action],
      subject: '販売計画',
      toastText: PLAN_FOOTER_ACTION_TOAST[action],
      perform: () => {
        perform?.();
        recordAction(action);
      },
      toList: onToList,
    });
  return { log, recordAction, runAction };
}
