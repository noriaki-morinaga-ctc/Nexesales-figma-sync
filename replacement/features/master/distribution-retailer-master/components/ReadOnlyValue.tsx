// 商流販売店マスタ：入力できない項目の表示欄（登録・編集ペインと取引制度・閾値設定ペインで共用）。
// 入力欄を非活性（薄い文字）にせず、値を出す表示欄にする（T-061。プレースホルダに見えないようにする）。
// 見た目は main の明細追加ペインの ReadOnlyField（features/payment/shared/payment-detail/AddDetailFields.tsx）と同じ
// （枠 border-gray-300・背景 bg-gray-100・文字 text-gray-600、高さは入力欄と同じ。薄くしない）。値が無いときは「-」

import { Input } from '@/components/ui/input';
import { TEXT_INPUT_CLASS } from '@/styles/commonStyles';

// 表示欄の見た目（ReadOnlyField の READONLY_INPUT_CLASS と同じ。TEXT_INPUT_CLASS に重ねる）
const READONLY_VALUE_CLASS =
  'w-full cursor-default border-gray-300 bg-gray-100 text-gray-600';
/** 複数行の表示欄（取引制度区分の期間の並びなど。入力欄の部品ではないため div で同じ見た目にする） */
const READONLY_BLOCK_CLASS =
  'flex min-h-9.5 w-full items-center rounded-md border border-gray-300 bg-gray-100 px-3 py-1 text-sm text-gray-600 whitespace-pre-line';
/** 値が無いときの表示 */
const EMPTY_VALUE = '-';

interface ReadOnlyValueProps {
  /** ラベルの htmlFor と合わせる ID */
  id: string;
  value: string;
  /** アクセシブル名（ラベルと結び付けられないとき。表の中の欄など） */
  ariaLabel?: string;
  className?: string;
}

/** 入力できない項目の値（1 行） */
export function ReadOnlyValue({
  id,
  value,
  ariaLabel,
  className,
}: ReadOnlyValueProps) {
  return (
    <Input
      id={id}
      value={value || EMPTY_VALUE}
      readOnly
      aria-readonly="true"
      aria-label={ariaLabel}
      className={`${TEXT_INPUT_CLASS} ${READONLY_VALUE_CLASS}${className ? ` ${className}` : ''}`}
    />
  );
}

interface ReadOnlyBlockProps {
  id: string;
  /** 1 要素 1 行 */
  lines: string[];
}

/** 入力できない項目の値（複数行。改行で並べる） */
export function ReadOnlyBlock({ id, lines }: ReadOnlyBlockProps) {
  return (
    <div
      id={id}
      role="textbox"
      aria-readonly="true"
      aria-multiline={lines.length > 1 || undefined}
      aria-labelledby={`${id}-label`}
      className={READONLY_BLOCK_CLASS}
    >
      {lines.length > 0 ? lines.join('\n') : EMPTY_VALUE}
    </div>
  );
}
