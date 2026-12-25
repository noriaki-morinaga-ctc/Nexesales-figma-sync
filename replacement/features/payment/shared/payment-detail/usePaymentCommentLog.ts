// 支払詳細のコメント（今回入力したコメントと、フッターの操作で履歴に入れたコメント）。
// フッターの操作（保存・申請・承認・差戻し・検印・取戻し・支払無し）の確定で recordAction を呼ぶと、
// 今回入力したコメントに操作名とその後のステータスを付けて履歴に入れる（UI/UX分科会 20261210 追加回 決定8・9、UX-238）。
// runAction は、それに加えて ASD「フッター動線の整理」の表（PAYMENT_FOOTER_FLOW）のとおりに、確認ダイアログ・
// 完了のトーストを出す（UI/UX分科会 第4回 決定7・13）。
// log は CommentHistoryPane の log に渡す。
// 入力欄の値を画面が持たないときは、このフックが持って返す（commentInput・setCommentInput）。
import { useState } from 'react';

import {
  useCommentLog,
  type CommentHistoryItem,
} from '@/components/shared/common/useCommentLog';
import { runFooterOperation } from '@/components/shared/common/footerOperation';
import { COMMENT_HISTORY_DATA } from '@/components/shared/common/CommentHistoryPane';
import {
  PAYMENT_FOOTER_ACTION_LABEL,
  PAYMENT_FOOTER_FLOW,
  paymentFooterToastText,
  paymentStatusAfterAction,
  type PaymentFooterAction,
} from '@/utils/payment/payment-detail/paymentFooterActions';

interface UsePaymentCommentLogOptions {
  // ログインユーザー名（入力欄に残っているコメントの操作者。共通の処理はモックを読まないため画面から渡す）
  userName: string;
  // コメントの入力欄の値と、その更新（画面が持つとき。渡さなければこのフックが持つ）
  commentInput?: string;
  setCommentInput?: (value: string) => void;
  // 今の支払のステータス（操作の後のステータスを決める）。ステータスを持たない画面は渡さず、
  // 履歴のいちばん新しい行のステータス（無ければ未申請）を使う
  status?: string;
  // 画面が持つ履歴（古い順。既定は共通のモック）
  items?: CommentHistoryItem[];
  // 操作の対象（確認・トーストの文言に使う。既定は支払）
  subject?: string;
  // 支払無しの状態（支払無しのトーストを「解除」にするか決める。ステータスを持たない画面が渡す）
  isNoPayment?: boolean;
}

export function usePaymentCommentLog({
  userName,
  commentInput: givenInput,
  setCommentInput: givenSetInput,
  status,
  items = COMMENT_HISTORY_DATA,
  subject = '支払',
  isNoPayment,
}: UsePaymentCommentLogOptions) {
  const [ownInput, setOwnInput] = useState('');
  const commentInput = givenInput ?? ownInput;
  const setCommentInput = givenSetInput ?? setOwnInput;
  const log = useCommentLog({
    items,
    draftValue: commentInput,
    onDraftChange: setCommentInput,
    userName,
  });
  const currentStatus = () => status ?? (log.currentStatus || '未申請');
  const recordAction = (action: PaymentFooterAction) =>
    log.record(
      PAYMENT_FOOTER_ACTION_LABEL[action],
      paymentStatusAfterAction(action, currentStatus())
    );
  // フッターの操作。確認でキャンセルしたら false（perform も履歴も行わない）
  const runAction = (action: PaymentFooterAction, perform?: () => void) => {
    const label = PAYMENT_FOOTER_ACTION_LABEL[action];
    const before =
      isNoPayment === undefined
        ? currentStatus()
        : isNoPayment
          ? '支払無し'
          : '';
    return runFooterOperation({
      flow: PAYMENT_FOOTER_FLOW[action],
      label,
      subject,
      toastText: paymentFooterToastText(action, subject, before),
      perform: () => {
        perform?.();
        recordAction(action);
      },
    });
  };
  return { commentInput, setCommentInput, log, recordAction, runAction };
}
