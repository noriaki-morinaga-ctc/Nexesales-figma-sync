// 支払詳細・振替詳細のフッターの「次の伝票へ」ボタン（共通）。
// 支払一覧に見えていた順で次の伝票へ移る（→ nextSlip.ts。UI/UX分科会 第4回 決定10〜12）。
// 押したときの処理（入力があれば確認）は呼び出し側（支払詳細は usePaymentDetailGuard の handleNextSlip）。
import { ArrowRight } from 'lucide-react';

interface NextSlipButtonProps {
  // 押したとき
  onClick: () => void;
  // 非活性（最後の伝票・支払一覧以外から開いたとき）
  disabled?: boolean;
}

export function NextSlipButton({ onClick, disabled }: NextSlipButtonProps) {
  return (
    <button
      type="button"
      className="btn-action-base btn-action-outline"
      aria-label="次の伝票へ"
      onClick={onClick}
      disabled={disabled}
    >
      <ArrowRight className="h-4 w-4" />
      次の伝票へ
    </button>
  );
}
