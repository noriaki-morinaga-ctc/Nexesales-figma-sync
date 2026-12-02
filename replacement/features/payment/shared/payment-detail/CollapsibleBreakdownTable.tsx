// 追加口カード・拡売費カードの合計表を開閉できるようにしたもの（UI/UX UX-171。Figma 支払詳細(追加口請求書有) #98＝梶田案）。
// ・既定は閉じる（税率は支払処理がひととおり終わってから確かめるため、常に出しておく必要はない）
// ・閉じているときも、合計の「請求」「支払」「差額（請求−支払）」を1行で出す
//   （差額は 0 以外を赤・0 を緑。請求データを持たない項目〔請求書無〕は「支払」だけ）
// ・「税率別・データ元別の内訳」で開くと、今までの合計表（PaymentAmountBreakdownTable）を出す
// 支払情報カードの合計表（項目が複数ある表）は開閉しない（→ 02 §10.4）。
import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/components/ui/utils';
import { formatBreakdownAmount } from '@/utils/payment/payment-detail/paymentAmountBreakdown';
import type { DataSource } from '@/constants/dataSource';
import {
  PaymentAmountBreakdownTable,
  type PaymentAmountBreakdownItem,
} from './PaymentAmountBreakdownTable';

interface CollapsibleBreakdownTableProps {
  // 合計表の1項目（追加口・拡売費の「合計」）
  item: PaymentAmountBreakdownItem;
  // 表の説明（スクリーンリーダー向け。開閉のボタンの名前にも使う）
  ariaLabel: string;
  // 合計の行・表の外側の余白など
  className?: string;
  // データ元別の列（PaymentAmountBreakdownTable と同じ）
  dataSourceColumns?: readonly DataSource[];
  // 初めに開いておくか（既定は閉じる）
  defaultOpen?: boolean;
}

// 閉じているときの金額1つ（項目名＋金額）
const CHIP_CLASS =
  'inline-flex items-baseline gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-0.5 text-xs whitespace-nowrap text-gray-600';
const CHIP_VALUE_CLASS = 'text-base font-bold tabular-nums';
// 金額（合計表は 0 を「-」にするが、ここは合計の1つの値のため 0 も数字で出す。マイナスは ▲）
const formatChipAmount = (value: number): string =>
  Math.round(value) === 0 ? '0' : formatBreakdownAmount(value);

export function CollapsibleBreakdownTable({
  item,
  ariaLabel,
  className,
  dataSourceColumns,
  defaultOpen = false,
}: CollapsibleBreakdownTableProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const { bill, pay } = item.breakdown;
  const diff = Math.round(bill.total - pay.total);
  const hasBill = !item.isBillUnavailable;

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="sr-only">{ariaLabel}</span>
        {hasBill && (
          <span className={CHIP_CLASS}>
            請求
            <span className={cn(CHIP_VALUE_CLASS, 'text-gray-900')}>
              {formatChipAmount(bill.total)}
            </span>
          </span>
        )}
        <span className={CHIP_CLASS}>
          支払
          <span className={cn(CHIP_VALUE_CLASS, 'text-gray-900')}>
            {formatChipAmount(pay.total)}
          </span>
        </span>
        {hasBill && !item.isDiffUnavailable && (
          <span className={CHIP_CLASS}>
            差額（請求−支払）
            <span
              className={cn(
                CHIP_VALUE_CLASS,
                diff === 0 ? 'text-green-700' : 'text-red-700'
              )}
            >
              {formatChipAmount(diff)}
            </span>
          </span>
        )}
        <button
          type="button"
          className="btn-toolbar-outline ml-1"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((prev) => !prev)}
        >
          {isOpen ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
          {isOpen ? '内訳を閉じる' : '税率別・データ元別の内訳'}
        </button>
      </div>
      {isOpen && (
        <PaymentAmountBreakdownTable
          className="min-w-0 max-w-full"
          ariaLabel={ariaLabel}
          items={[item]}
          dataSourceColumns={dataSourceColumns}
        />
      )}
    </div>
  );
}
