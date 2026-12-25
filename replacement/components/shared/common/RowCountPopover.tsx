// 行数を入れて、まとめて行を足す小さい窓（UI/UX分科会 第4回 決定1・2。UX-273 → 02 §7「行数を指定して足す」）。
// ・行の操作（分割・振替処理）：共通部品 RowActions の popover に RowCountPopover を渡す（アイコンのすぐ下に出す）。
// ・表の上のボタン（明細追加）：RowCountPopoverButton を使う（ボタンのすぐ下に出す）。
// コピーには付けない（1行ずつ足す）。
import { useId, useState, type ReactNode } from 'react';
import { NumericInput } from '@/components/ui/numeric-input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  BUTTON_BASE,
  BUTTON_STYLES,
  FORM_LABEL_CLASS,
} from '@/styles/commonStyles';

// 一度に足せる行の数の上限（店舗から受け取った 100 行程度の明細をまとめて足して貼り付けられるように）
export const ROW_COUNT_MAX = 100;

interface RowCountPopoverProps {
  /** 入力欄の名前（例：「分割先の行数」「追加する行数」） */
  label: string;
  /** 行数を決めたとき（1〜ROW_COUNT_MAX） */
  onSubmit: (count: number) => void;
}

// 窓の中身（行数の入力欄＋「追加」）。Enter でも決める
export function RowCountPopover({ label, onSubmit }: RowCountPopoverProps) {
  const id = useId();
  const [value, setValue] = useState('1');
  const count = Number(value);
  const isValid =
    Number.isInteger(count) && count >= 1 && count <= ROW_COUNT_MAX;

  const handleSubmit = () => {
    if (isValid) onSubmit(count);
  };

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className={FORM_LABEL_CLASS}>
        {label}
      </label>
      <NumericInput
        id={id}
        value={value}
        maxFractionDigits={0}
        min={1}
        max={ROW_COUNT_MAX}
        autoFocus
        onFocus={(e) => e.target.select()}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            handleSubmit();
          }
        }}
        aria-invalid={!isValid}
        title={`1〜${ROW_COUNT_MAX}`}
        className="h-8 w-16 rounded-md border border-gray-400 bg-white px-2 text-right text-sm shadow-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
      />
      <span className="text-sm text-gray-900">行</span>
      <button
        type="button"
        onClick={handleSubmit}
        disabled={!isValid}
        data-input-activity-edit=""
        className={`${BUTTON_BASE} ${BUTTON_STYLES.primary} h-8 px-3 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50`}
      >
        追加
      </button>
    </div>
  );
}

interface RowCountPopoverButtonProps {
  /** 入力欄の名前（例：「追加する行数」） */
  countLabel: string;
  /** 行数を決めたとき */
  onSubmit: (count: number) => void;
  /** ボタンの読み上げ名 */
  ariaLabel: string;
  /** 押せないとき */
  disabled?: boolean;
  /** ボタンの中身（アイコン＋文言） */
  children: ReactNode;
}

// 押すと行数の窓を出すボタン（表の上の「明細追加」など。見た目は表の上のボタン btn-toolbar-outline）
export function RowCountPopoverButton({
  countLabel,
  onSubmit,
  ariaLabel,
  disabled,
  children,
}: RowCountPopoverButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className="btn-toolbar-outline"
          aria-label={ariaLabel}
          aria-haspopup="dialog"
        >
          {children}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-3">
        <RowCountPopover
          label={countLabel}
          onSubmit={(count) => {
            setOpen(false);
            onSubmit(count);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
