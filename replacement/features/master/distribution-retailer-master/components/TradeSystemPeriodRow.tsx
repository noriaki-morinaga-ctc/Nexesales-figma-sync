// 商流販売店マスタ：取引制度・閾値設定ペインの期間の 1 行（適用開始月・適用終了月・取引制度区分・実販EDI実績・納価閾値・削除）。
// ・適用開始月が操作時点の年月より前の行（始まっている期間）は、適用終了月だけ（前月以降の範囲で）変えられる。削除はできない。
//   入力できない項目は、入力欄を非活性にせず、値を出す表示欄にする（ReadOnlyValue。T-061）
// ・実販EDI実績・納価閾値は、納価の差を許す片側の幅（円）。入力欄の左に「±」、右に「円」。
//   入力できるのは、取引制度区分がマージン率固定で、適用開始月が操作時点の年月より後の行だけ。桁の超過・符号・指数は入力させない
// ・適用終了月の 4000/12（有効なデータの終了）は年月の部品で選びにくいため、チェックで切り替える

import type { KeyboardEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { MonthYearPicker } from '@/components/ui/month-year-picker';
import { NumericInput } from '@/components/ui/numeric-input';
import {
  SingleCombobox,
  type SingleComboboxOption,
} from '@/components/ui/single-combobox';
import { TableCell, TableRow } from '@/components/ui/table';
import { TEXT_INPUT_CLASS } from '@/styles/commonStyles';
import type { TradeSystemPeriodDraft } from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import {
  OPERATION_MONTH,
  THRESHOLD_FIELD_LABEL,
  THRESHOLD_FRACTION_DIGITS,
  THRESHOLD_UNIT,
  TRADE_SYSTEM_OPTIONS,
  tradeSystemName,
} from '@/features/master/distribution-retailer-master/constants';
import {
  INDEFINITE_END_MONTH,
  addMonths,
} from '@/features/master/distribution-retailer-master/utilsMonthRanges';
import {
  formatThreshold,
  isPastPeriod,
  isThresholdEditable,
  isThresholdTypingAllowed,
} from '@/features/master/distribution-retailer-master/utilsTradeSystemPeriods';
import { ReadOnlyValue } from './ReadOnlyValue';

/** 入力欄の ID の頭 */
export const TRADE_SYSTEM_PANE_ID_PREFIX = 'distribution-retailer-trade-system';
/** 実販EDI実績・納価閾値の上限（入力欄の max。整数 5 桁・小数 2 桁。上限のチェックは設けず、桁の上限だけ） */
const THRESHOLD_MAX = 99999.99;
/** 実販EDI実績・納価閾値で受け付けないキー（符号・指数） */
const THRESHOLD_BLOCKED_KEYS = new Set(['-', '+', 'e', 'E']);
// 実販EDI実績・納価閾値：符号・指数のキーは入力させない
const handleThresholdKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
  if (THRESHOLD_BLOCKED_KEYS.has(e.key)) e.preventDefault();
};
// 行のアイコンボタン（削除）
const ROW_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded p-1 text-red-600 transition-colors hover:bg-red-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:text-gray-400 disabled:hover:bg-transparent';
const TRADE_SYSTEM_COMBO_OPTIONS: SingleComboboxOption[] =
  TRADE_SYSTEM_OPTIONS.map((o) => ({ value: o.code, label: o.name }));
// 閾値の左右の記号（±・円）
const THRESHOLD_AFFIX_CLASS = 'text-sm text-gray-700';

interface TradeSystemPeriodRowProps {
  row: TradeSystemPeriodDraft;
  /** 画面の行の番号（1 始まり） */
  lineNumber: number;
  onPatch: (patch: Partial<TradeSystemPeriodDraft>) => void;
  onDelete: () => void;
}

export function TradeSystemPeriodRow({
  row,
  lineNumber,
  onPatch,
  onDelete,
}: TradeSystemPeriodRowProps) {
  const line = `${lineNumber}行目の`;
  const idOf = (key: string) =>
    `${TRADE_SYSTEM_PANE_ID_PREFIX}-${row.id}-${key}`;
  const isPast = isPastPeriod(row, OPERATION_MONTH);
  const isIndefinite = row.endMonth === INDEFINITE_END_MONTH;
  const isThresholdInput = isThresholdEditable(row, OPERATION_MONTH);
  // 過去の期間の適用終了月は前月以降。それ以外は適用開始月以降
  const previousMonth = addMonths(OPERATION_MONTH, -1);
  const endMonthMin =
    isPast && row.startMonth < previousMonth
      ? previousMonth
      : row.startMonth || undefined;

  return (
    <TableRow data-period-row={row.id}>
      <TableCell className="align-top">
        {isPast ? (
          <ReadOnlyValue
            id={idOf('start')}
            value={row.startMonth}
            ariaLabel={`${line}適用開始月`}
            className="w-32"
          />
        ) : (
          <MonthYearPicker
            id={idOf('start')}
            required
            value={row.startMonth}
            onChange={(v) => onPatch({ startMonth: v })}
            min={OPERATION_MONTH}
            max={row.endMonth || undefined}
            ariaLabel={`${line}適用開始月を選択`}
          />
        )}
      </TableCell>
      <TableCell className="align-top">
        <div className="flex flex-col gap-1">
          {isIndefinite ? (
            <ReadOnlyValue
              id={idOf('end')}
              value={INDEFINITE_END_MONTH}
              ariaLabel={`${line}適用終了月`}
              className="w-32"
            />
          ) : (
            <MonthYearPicker
              id={idOf('end')}
              required
              value={row.endMonth}
              onChange={(v) => onPatch({ endMonth: v })}
              min={endMonthMin}
              ariaLabel={`${line}適用終了月を選択`}
            />
          )}
          <div className="flex items-center gap-2">
            <Checkbox
              id={idOf('indefinite')}
              checked={isIndefinite}
              onCheckedChange={(checked) =>
                onPatch({
                  endMonth: checked === true ? INDEFINITE_END_MONTH : '',
                })
              }
            />
            <label
              htmlFor={idOf('indefinite')}
              className="cursor-pointer text-xs text-gray-700"
            >
              {INDEFINITE_END_MONTH} にする
            </label>
          </div>
        </div>
      </TableCell>
      <TableCell className="align-top">
        {isPast ? (
          <ReadOnlyValue
            id={idOf('trade-system')}
            value={tradeSystemName(row.tradeSystem)}
            ariaLabel={`${line}取引制度区分`}
            className="w-44"
          />
        ) : (
          <SingleCombobox
            id={idOf('trade-system')}
            // 「マージン率固定」「選択してください」が切れない幅
            className="w-44"
            ariaRequired
            ariaLabel={`${line}取引制度区分`}
            options={TRADE_SYSTEM_COMBO_OPTIONS}
            value={row.tradeSystem}
            onChange={(v) =>
              onPatch({
                tradeSystem: v as TradeSystemPeriodDraft['tradeSystem'],
              })
            }
            searchable={false}
          />
        )}
      </TableCell>
      <TableCell className="align-top">
        {/* 片側の幅（円）。左に「±」、右に「円」。入力できない行は表示欄（保存済みの値か「-」） */}
        <div className="flex items-center gap-1">
          <span className={THRESHOLD_AFFIX_CLASS} aria-hidden="true">
            ±
          </span>
          {isThresholdInput ? (
            <NumericInput
              id={idOf('threshold')}
              aria-label={`${line}${THRESHOLD_FIELD_LABEL}（±${THRESHOLD_UNIT}）`}
              value={row.threshold}
              onKeyDown={handleThresholdKeyDown}
              onChange={(e) => {
                if (isThresholdTypingAllowed(e.target.value))
                  onPatch({ threshold: e.target.value });
              }}
              // 欄から出たら小数 2 桁の形にする（0.5 → 0.50。NumericInput が maxFractionDigits で四捨五入して onChange を呼ぶ）
              maxFractionDigits={THRESHOLD_FRACTION_DIGITS}
              min={0}
              max={THRESHOLD_MAX}
              className={`${TEXT_INPUT_CLASS} w-24 text-right`}
            />
          ) : (
            <ReadOnlyValue
              id={idOf('threshold')}
              value={formatThreshold(row.threshold)}
              ariaLabel={`${line}${THRESHOLD_FIELD_LABEL}（±${THRESHOLD_UNIT}）`}
              className="w-24 text-right"
            />
          )}
          <span className={THRESHOLD_AFFIX_CLASS}>{THRESHOLD_UNIT}</span>
        </div>
      </TableCell>
      <TableCell className="align-top">
        <div className="flex h-9.5 items-center">
          <button
            type="button"
            className={ROW_BUTTON_CLASS}
            aria-label={`${line}期間を削除`}
            title={
              isPast
                ? '適用開始月が操作時点の年月より前の期間は削除できません。'
                : '削除'
            }
            disabled={isPast}
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </TableCell>
    </TableRow>
  );
}
