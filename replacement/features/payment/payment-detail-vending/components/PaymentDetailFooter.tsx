// 支払詳細(自販機)：固定フッター（一覧へ戻る・次の伝票へ・コメント｜支払無し・差戻し／承認／検印／取戻し／申請／保存）。
// 並びは UI/UX UX-167（フッター案1）：コメントは左のまとまりのボタン、支払無しは操作ボタンの先頭。
// data-screen-footer は下ペインがこのバーの上へドックするための目印。

import {
  Save,
  Send,
  Check,
  Undo2,
  Stamp,
  CornerUpLeft,
  ArrowLeft,
} from 'lucide-react';

import type { PaymentFooterAction } from '@/utils/payment/payment-detail/paymentFooterActions';
import { FooterCommentButton } from '@/components/shared/common/FooterCommentButton';
import { NextSlipButton } from '@/features/payment/shared/payment-detail/NextSlipButton';
import { type PaymentFooterActionState } from '@/utils/payment/payment-detail/paymentFooterActions';
import { NoPaymentButton } from '@/features/payment/shared/payment-detail/NoPaymentButton';

interface PaymentDetailFooterProps {
  // 承認・差戻し等のコメント（入力は右ペインの上。入力があればボタンに印を出す）
  commentInput: string;
  // コメント（入力欄と履歴の右ペイン）を開く・閉じる（UI/UX UX-167）
  onOpenHistory: () => void;
  // コメントの右ペインを開いているか
  isHistoryOpen: boolean;
  // 支払無し（当月は支払が発生しない伝票）
  isNoPayment: boolean;
  // 支払無しの切替
  onToggleNoPayment: () => void;
  // 一覧へ戻る（確認ダイアログを開く）
  onBack: () => void;
  // 申請／取戻し／承認／検印／差戻しの確認を開く
  onConfirmAction: (
    action: Exclude<PaymentFooterAction, 'save' | 'noPayment'>
  ) => void;
  // 保存
  onSave: () => void;
  // 次の伝票へ（入力があれば画面移動の確認を出す → usePaymentDetailGuard）
  onNextSlip: () => void;
  // 次の伝票が無い（最後の伝票・支払一覧以外から開いたとき）。「次の伝票へ」を非活性にする
  nextSlipDisabled: boolean;
  // ボタンの活性（ステータスで決める → paymentFooterActionStateOf。押せないボタンは灰色）
  actions: PaymentFooterActionState;
}

export function PaymentDetailFooter({
  commentInput,
  onOpenHistory,
  isHistoryOpen,
  isNoPayment,
  onToggleNoPayment,
  onBack,
  onConfirmAction,
  onSave,
  onNextSlip,
  nextSlipDisabled,
  actions,
}: PaymentDetailFooterProps) {
  return (
    <div
      data-screen-footer
      className="bg-white border-t border-gray-200 px-3 py-2 sticky bottom-0 z-10 mt-4 min-w-300"
    >
      <div className="flex flex-wrap gap-3 justify-between">
        <div className="flex flex-wrap gap-3">
          <button
            className="btn-action-base btn-action-outline"
            onClick={onBack}
            aria-label="一覧へ戻る"
          >
            <ArrowLeft className="h-4 w-4" />
            一覧へ戻る
          </button>
          {/* 次の伝票へ：支払一覧に見えていた順で次の伝票へ移る。最後の伝票・支払一覧以外から開いたときは非活性
                （→ shared/payment-detail/nextSlip.ts。UI/UX分科会 第4回 決定10〜12）。入力があれば画面移動の確認を出す（第2回 決定5）。 */}
          <NextSlipButton onClick={onNextSlip} disabled={nextSlipDisabled} />
          {/* コメント：入力欄と履歴の右ペインを開く（UI/UX UX-167） */}
          <FooterCommentButton
            hasDraft={commentInput.trim() !== ''}
            isOpen={isHistoryOpen}
            onClick={onOpenHistory}
          />
        </div>

        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-3">
          {/* 支払無し：当月は支払が発生しない伝票にする。置き場所は操作ボタンの先頭（UI/UX UX-167）。
              説明はマウスを乗せるとすぐ出る（NoPaymentButton） */}
          <NoPaymentButton
            isNoPayment={isNoPayment}
            onToggle={onToggleNoPayment}
            disabled={!actions.noPayment}
          />
          <button
            className="btn-action-base btn-action-red"
            onClick={() => onConfirmAction('reject')}
            disabled={!actions.sendBack}
            aria-label="差戻し"
          >
            <Undo2 className="h-4 w-4" />
            差戻し
          </button>
          <button
            className="btn-action-base btn-action-green"
            onClick={() => onConfirmAction('approve')}
            disabled={!actions.approve}
            aria-label="承認"
          >
            <Check className="h-4 w-4" />
            承認
          </button>
          <button
            className="btn-action-base btn-action-green"
            onClick={() => onConfirmAction('seal')}
            disabled={!actions.seal}
            aria-label="検印"
          >
            <Stamp className="h-4 w-4" />
            検印
          </button>
          <button
            className="btn-action-base btn-action-outline-blue"
            onClick={() => onConfirmAction('withdraw')}
            disabled={!actions.retrieve}
            aria-label="取戻し"
          >
            <CornerUpLeft className="h-4 w-4" />
            取戻し
          </button>
          <button
            className="btn-action-base btn-action-green"
            onClick={() => onConfirmAction('apply')}
            disabled={!actions.apply}
            aria-label="申請"
          >
            <Send className="h-4 w-4" />
            申請
          </button>
          <button
            className="btn-action-base btn-action-blue"
            onClick={onSave}
            disabled={!actions.save}
            aria-label="保存"
          >
            <Save className="h-4 w-4" />
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
