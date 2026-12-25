// 支払詳細のフッターの「支払無し」ボタン（支払詳細の各画面で共通）。
// 当月は支払が発生しない伝票にする。押すとステータスが未申請⇔支払無しの間を行き来する（支払一覧のボタンと同じ扱い）。
// 説明はマウスを乗せたらすぐ出す吹き出し（ブラウザの title は1秒ほど遅れるため使わない）。
// 出す位置はボタンの左の空き（コメントとの間）で、下端をボタンの下端にそろえる。フッターの下に余白が無く、
// 上に出すと明細を、右に出すと差戻し・承認などのボタンを隠すため（→ UI/UX分科会 20261210 追加回 決定事項6）。
// 左に収まらないときは部品が自動で右に出し直す。
import { Ban } from 'lucide-react';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { NO_PAYMENT_GUIDE } from '@/utils/payment/payment-detail/paymentFooterActions';

interface NoPaymentButtonProps {
  // 支払無しにしているか（ボタンの文言が「支払無しを解除」になる）
  isNoPayment: boolean;
  // 押したとき（支払無し⇔解除の切替）
  onToggle: () => void;
  // 押せないとき true（ステータスから paymentFooterActionStateOf で決める）
  disabled: boolean;
}

export function NoPaymentButton({
  isNoPayment,
  onToggle,
  disabled,
}: NoPaymentButtonProps) {
  return (
    <Tooltip>
      {/* 押せないボタンはマウスのイベントを受けないため、外側の span で吹き出しを出す */}
      <TooltipTrigger asChild>
        <span className="inline-flex">
          <button
            type="button"
            onClick={onToggle}
            disabled={disabled}
            className="btn-action-base btn-action-outline"
            aria-label={isNoPayment ? '支払無しを解除' : '支払無しにする'}
            aria-description={NO_PAYMENT_GUIDE}
          >
            <Ban className="h-4 w-4" />
            {isNoPayment ? '支払無しを解除' : '支払無し'}
          </button>
        </span>
      </TooltipTrigger>
      <TooltipContent side="left" align="end" sideOffset={4}>
        {NO_PAYMENT_GUIDE}
      </TooltipContent>
    </Tooltip>
  );
}
