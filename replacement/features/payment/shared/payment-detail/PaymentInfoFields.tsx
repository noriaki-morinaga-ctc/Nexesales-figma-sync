// 支払詳細の「支払情報」エリアの項目の並び（手売り・自販機の支払詳細で共通）。
// 計画詳細の基本情報と同じ表示ルール（5列・項目名は紺太字の右寄せ・値は項目名のすぐ右）にそろえ、
// 項目を2行に収める（Figma 支払詳細(追加口請求書有) #80・UI/UX UX-179）。
// 「拡売費支払予定日」など 5.625rem に収まらない項目名があるため、項目名の列をその列で一番長い
// 項目名の幅に合わせる並び（FIT_*。→ 05「ラベルが幅に収まらない画面」）にする。
// 1列目の項目名だけは幅を PAYMENT_INFO_FIRST_LABEL_WIDTH_CLASS に固定し、上の支払回数の行
// （PaymentRoundBar）の「支払回数」と縦にそろえる。
import type { ReactNode } from 'react';
import { RequiredBadge } from '@/components/ui/required-badge';
import { valueOrEmpty } from '@/components/ui/empty-value';
import {
  DISPLAY_VALUE_CLASS,
  FIT_CELL_CLASS,
  FIT_GRID_CLASS,
  FIT_LABEL_CLASS,
  FIT_ROW_CLASS,
  FORM_ROW_DIVIDER_CLASS,
} from '@/styles/commonStyles';

// 1列目の項目名の幅（支払回数の行の「支払回数」の項目名も同じ幅にして縦にそろえる）
export const PAYMENT_INFO_FIRST_LABEL_WIDTH_CLASS = 'w-28';
// 行の残りいっぱいに広げる項目（項目名1トラック＋値9トラック。値には col-span-9 を付ける）
const FULL_WIDTH_CELL_CLASS =
  'col-span-full grid grid-cols-subgrid items-center';

export interface PaymentInfoField {
  // 項目名
  label: string;
  // 入力欄の id（項目名の htmlFor に使う）。表示だけの項目は省略する
  htmlFor?: string;
  // 必須の印（※必須）を項目名に付けるか
  required?: boolean;
  // 値。文字（表示だけの値）はグレーの「-」の扱いも含めて表示だけの値の箱で出す。入力欄などはそのまま置く
  value: ReactNode;
  // 行の残りいっぱいに広げるか（備考など、行に1つだけ置く長い入力欄）
  fullWidth?: boolean;
}

interface PaymentInfoFieldsProps {
  // 行ごとの項目（1行は最大5項目）
  rows: PaymentInfoField[][];
  // 並び全体の箱に足すクラス（下に合計表を続けるときの区切り線など）
  className?: string;
}

export function PaymentInfoFields({
  rows,
  className = '',
}: PaymentInfoFieldsProps) {
  return (
    <div className={`${FIT_GRID_CLASS} ${className}`}>
      {rows.map((row, rowIndex) => (
        <div
          key={row.map((field) => field.label).join('/')}
          // 最終行の下には区切り線を付けない（→ 05 行間の区切り線）
          className={`${FIT_ROW_CLASS}${
            rowIndex < rows.length - 1 ? ` ${FORM_ROW_DIVIDER_CLASS}` : ''
          }`}
        >
          {row.map((field, colIndex) => (
            <div
              key={field.label}
              className={
                field.fullWidth ? FULL_WIDTH_CELL_CLASS : FIT_CELL_CLASS
              }
            >
              <label
                htmlFor={field.htmlFor}
                className={`${FIT_LABEL_CLASS} items-center${
                  colIndex === 0
                    ? ` ${PAYMENT_INFO_FIRST_LABEL_WIDTH_CLASS}`
                    : ''
                }`}
              >
                {field.label}
                {field.required && <RequiredBadge />}
              </label>
              <div
                className={`flex min-w-0 items-center${
                  field.fullWidth ? ' col-span-9' : ''
                }`}
              >
                {typeof field.value === 'string' ||
                field.value === null ||
                field.value === undefined ? (
                  <span className={DISPLAY_VALUE_CLASS}>
                    {valueOrEmpty(field.value)}
                  </span>
                ) : (
                  field.value
                )}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
