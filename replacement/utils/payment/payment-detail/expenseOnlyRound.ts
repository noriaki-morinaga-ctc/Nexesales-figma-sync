// 支払対象が拡売費だけの支払回かの判定（支払詳細(追加口請求書有・無)の追加口カードの初期の開閉。UI/UX UX-181）
import type { ExpenseRow } from '@/types/paymentDetail';

// 追加口の明細が無く、拡売費の明細（グループ合計行を除く）がある回だけ true。
// どちらの明細も無い回（支払回数追加で足した直後など）は、これから追加口を入れるかもしれないため false。
export const isExpenseOnlyRound = (
  entryRows: readonly unknown[] = [],
  expenseRows: readonly ExpenseRow[] = []
): boolean => entryRows.length === 0 && expenseRows.some((row) => !row.isGroup);
