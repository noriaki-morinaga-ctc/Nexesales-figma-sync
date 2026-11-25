// 支払詳細のフッターの「次の伝票へ」ボタン（支払詳細の各画面で共通）。
// 一覧の次の支払伝票へ送るためのボタン。押したときの処理（入力があれば確認）は usePaymentDetailGuard の handleNextSlip。
import { ArrowRight } from 'lucide-react';

interface NextSlipButtonProps {
  // 押したとき
  onClick: () => void;
}

export function NextSlipButton({ onClick }: NextSlipButtonProps) {
  return (
    <button
      type="button"
      className="btn-action-base btn-action-outline"
      aria-label="次の伝票へ"
      onClick={onClick}
    >
      <ArrowRight className="h-4 w-4" />
      次の伝票へ
    </button>
  );
}
