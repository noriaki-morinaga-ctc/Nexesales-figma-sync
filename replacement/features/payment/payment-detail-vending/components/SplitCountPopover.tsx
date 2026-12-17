// 支払詳細(自販機)：分割先の行数を入れて、まとめて分割先の行を足す小さい窓の中身。
// 行の「分割」アイコンを押すとアイコンのすぐ下に出す（共通部品 RowActions の popover）。
// ※ UI/UX分科会 検討事項 No.4（明細行追加UIの全画面統一方針）の試作。12/18 の UI/UX 最終回で見せる
import { useState } from 'react';
import { NumericInput } from '@/components/ui/numeric-input';
import {
  BUTTON_BASE,
  BUTTON_STYLES,
  FORM_LABEL_CLASS,
} from '@/styles/commonStyles';

// 一度に足せる分割先の行の数の上限
export const SPLIT_COUNT_MAX = 20;

interface SplitCountPopoverProps {
  /** 行数を決めたとき（1〜SPLIT_COUNT_MAX） */
  onSubmit: (count: number) => void;
}

export function SplitCountPopover({ onSubmit }: SplitCountPopoverProps) {
  const [value, setValue] = useState('1');
  const count = Number(value);
  const isValid =
    Number.isInteger(count) && count >= 1 && count <= SPLIT_COUNT_MAX;

  const handleSubmit = () => {
    if (isValid) onSubmit(count);
  };

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="split-count" className={FORM_LABEL_CLASS}>
        分割先の行数
      </label>
      <NumericInput
        id="split-count"
        value={value}
        maxFractionDigits={0}
        min={1}
        max={SPLIT_COUNT_MAX}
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
        title={`1〜${SPLIT_COUNT_MAX}`}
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
