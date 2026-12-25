// 追加口カード・拡売費カードの合計表を開閉できるようにしたもの（UI/UX UX-171。Figma 支払詳細(追加口請求書有) #98＝梶田案）。
// ・既定は閉じる（税率は支払処理がひととおり終わってから確かめるため、常に出しておく必要はない）
// ・閉じているときも、合計の「請求」「支払」「差額（請求−支払）」を1行で出す
//   （差額はプラスを黒・マイナスを赤・0 を緑〔UI/UX UX-280〕。請求データを持たない項目〔請求書無〕は「支払」だけ）
// ・「税率別・データ元別の内訳」で開くと、今までの合計表（PaymentAmountBreakdownTable）を出す
// 支払情報カードの合計表（項目が複数ある表）は開閉しない（→ 02 §10.4）。
import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/components/ui/utils';
import { ExpandArea } from '@/components/shared/common/ExpandArea';
import { formatBreakdownAmount } from '@/utils/payment/payment-detail/paymentAmountBreakdown';
import type { DataSource } from '@/constants/dataSource';
import { AmountChip } from './AmountChip';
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

// 金額（合計表は 0 を「-」にするが、ここは合計の1つの値のため 0 も数字で出す。マイナスは ▲）
const formatChipAmount = (value: number): string =>
  Math.round(value) === 0 ? '0' : formatBreakdownAmount(value);

// 差額の文字の色（プラスは既定の黒。UI/UX UX-280）
const diffTextClass = (diff: number): string | undefined => {
  if (diff === 0) return 'text-green-700';
  return diff < 0 ? 'text-red-700' : undefined;
};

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
    // 開いているときは置き場所の行の幅いっぱいを取る（横に並ぶ行〈拡売費カードの明細追加の行〉の中でも縮まず、
    // 合計表に横スクロールを出さない。UX-210）。閉じているときは中身の幅
    <div className={cn(className, isOpen && 'w-full basis-full')}>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="sr-only">{ariaLabel}</span>
        {/* 閉じているときの金額（項目名＋金額の枠 → AmountChip） */}
        {hasBill && (
          <AmountChip label="請求" value={formatChipAmount(bill.total)} />
        )}
        <AmountChip label="支払" value={formatChipAmount(pay.total)} />
        {hasBill && !item.isDiffUnavailable && (
          <AmountChip
            label="差額（請求−支払）"
            value={formatChipAmount(diff)}
            valueClassName={diffTextClass(diff)}
          />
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
      {/* 内訳の表は開閉カードと同じ動きで開閉する（ExpandArea。UX-250）。金額の行との間（0.5rem）も動く中に入れ、
          閉じたときに空きを残さない */}
      <ExpandArea open={isOpen}>
        <div className="pt-2">
          <PaymentAmountBreakdownTable
            className="min-w-0 max-w-full"
            ariaLabel={ariaLabel}
            items={[item]}
            dataSourceColumns={dataSourceColumns}
          />
        </div>
      </ExpandArea>
    </div>
  );
}
