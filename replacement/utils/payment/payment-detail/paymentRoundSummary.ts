// 支払回数のタブ（PaymentRoundBar）に出す、回ごとの要約を作る（UI/UX UX-168 → 02 §10.4 PaymentRoundBar）。
import { DATA_SOURCES } from '@/constants/dataSource';
import type { AmountBreakdown } from '@/utils/payment/payment-detail/paymentAmountBreakdown';
import type { PaymentRoundSummary } from '@/types/paymentDetail';

/**
 * 回の合計表の内訳（追加口・センターフィ・拡売費など）から要約を作る。
 * 請求方法は請求か支払の金額があるデータ元（請求EDI・AIC入力・手入力の順）、
 * 支払金額は内訳の支払の合計を足したもの。
 */
export const paymentRoundSummaryOf = (
  status: string | undefined,
  breakdowns: readonly AmountBreakdown[]
): PaymentRoundSummary => ({
  status: status || undefined,
  billingMethods: DATA_SOURCES.filter((s) =>
    breakdowns.some((b) => b.bill.bySource[s] !== 0 || b.pay.bySource[s] !== 0)
  ),
  payTotal: breakdowns.reduce((sum, b) => sum + b.pay.total, 0),
});
