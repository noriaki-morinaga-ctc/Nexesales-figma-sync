// 未償却案件請求一覧の固定フッター（戻る・コメント・差戻し・承認・取戻し・申請・保存）。
// 計画詳細画面に準拠（高さ h-9 の btn-action-base。画面のルートで min-w-[75rem] 済みのため mt-4・min-w は付けない）。
// 差戻し〜保存は onAction で、今回入力したコメントに操作名とその後のステータスを付けて履歴に入れる（UX-238）。
import { Check, CornerUpLeft, Save, Send, Undo2, X } from 'lucide-react';

import { FooterCommentButton } from '@/components/shared/common/FooterCommentButton';
import type { PaymentFooterAction } from '@/utils/payment/payment-detail/paymentFooterActions';

interface BillingListFooterProps {
  // コメントの入力欄の値（入力があればコメントのボタンに印を出す）
  commentInput: string;
  // コメントの右ペインを開いているか
  isCommentPaneShown: boolean;
  // コメントの右ペインの開閉（UI/UX UX-167）
  onToggleComment: () => void;
  // 差戻し・承認・取戻し・申請・保存
  onAction: (action: PaymentFooterAction) => void;
}

export function BillingListFooter({
  commentInput,
  isCommentPaneShown,
  onToggleComment,
  onAction,
}: BillingListFooterProps) {
  return (
    <div
      data-screen-footer
      className="bg-white border-t border-gray-200 px-3 py-2 sticky bottom-0 z-10"
    >
      <div className="flex flex-wrap gap-3 justify-between">
        <div className="flex flex-wrap gap-3">
          <button
            className="btn-action-base btn-action-outline"
            aria-label="戻る"
          >
            <X className="h-4 w-4" />
            戻る
          </button>
          {/* コメント：入力欄の右ペインを開く（UI/UX UX-167） */}
          <FooterCommentButton
            hasDraft={commentInput.trim() !== ''}
            isOpen={isCommentPaneShown}
            onClick={onToggleComment}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-3">
          <button
            className="btn-action-base btn-action-red"
            aria-label="差戻し"
            onClick={() => onAction('reject')}
          >
            <Undo2 className="h-4 w-4" />
            差戻し
          </button>
          <button
            className="btn-action-base btn-action-green"
            aria-label="承認"
            onClick={() => onAction('approve')}
          >
            <Check className="h-4 w-4" />
            承認
          </button>
          <button
            className="btn-action-base btn-action-outline-blue"
            aria-label="取戻し"
            onClick={() => onAction('withdraw')}
          >
            <CornerUpLeft className="h-4 w-4" />
            取戻し
          </button>
          <button
            className="btn-action-base btn-action-green"
            aria-label="申請"
            onClick={() => onAction('apply')}
          >
            <Send className="h-4 w-4" />
            申請
          </button>
          <button
            className="btn-action-base btn-action-blue"
            aria-label="保存"
            onClick={() => onAction('save')}
          >
            <Save className="h-4 w-4" />
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
