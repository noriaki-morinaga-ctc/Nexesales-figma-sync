// 商流販売店マスタ：登録・編集ペインの属性と計画期間の項目（枝番・追加口請求有無・センターフィ対象・重点顧客・飲料事業区分・
// 計画開始月・計画終了月）。
// ・枝番・追加口請求有無・センターフィ対象は手売りだけの項目（自販機は表示欄で出す）
// ・計画開始月：登録は操作時点の年月以降。編集では、保存済みの計画開始月が操作時点の年月より後（未来開始）の商流販売店だけ、
//   操作時点の年月以降〜計画終了月の範囲で変えられる（前倒し・後ろ倒しとも）。それ以外は表示欄と理由の案内
// ・計画終了月：計画開始月以降。編集では前月以降。4000/12（有効なデータの終了）はチェックで切り替える
// ・商流販売店代表（代表フラグ）の項目は 2026-11-30 に無くした（Q-03）

import { Checkbox } from '@/components/ui/checkbox';
import { MonthYearPicker } from '@/components/ui/month-year-picker';
import {
  SingleCombobox,
  type SingleComboboxOption,
} from '@/components/ui/single-combobox';
import {
  ADDITIONAL_BILLING_LABEL,
  BEVERAGE_BUSINESS_OPTIONS,
  CENTER_FEE_LABEL,
  KEY_CUSTOMER_LABEL,
  OPERATION_MONTH,
  lockedReasonMessage,
} from '@/features/master/distribution-retailer-master/constants';
import type {
  BranchNumber,
  DistributionRetailer,
  RetailerDraft,
} from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import {
  isPlanStartEditable,
  isVendingDraft,
} from '@/features/master/distribution-retailer-master/utilsRetailerDraft';
import {
  INDEFINITE_END_MONTH,
  addMonths,
} from '@/features/master/distribution-retailer-master/utilsMonthRanges';
import {
  type EditPaneSectionProps,
  FLAG_OFF,
  FLAG_ON,
  PaneField,
  editPaneFieldId,
  flagOptions,
} from './EditPaneParts';
import { ReadOnlyValue } from './ReadOnlyValue';

const BEVERAGE_COMBO_OPTIONS: SingleComboboxOption[] =
  BEVERAGE_BUSINESS_OPTIONS.map((o) => ({ value: o.code, label: o.name }));
const ADDITIONAL_BILLING_COMBO_OPTIONS = flagOptions(ADDITIONAL_BILLING_LABEL);
const CENTER_FEE_COMBO_OPTIONS = flagOptions(CENTER_FEE_LABEL);
const KEY_CUSTOMER_COMBO_OPTIONS = flagOptions(KEY_CUSTOMER_LABEL);

interface EditPaneTermFieldsProps extends EditPaneSectionProps {
  /** 編集の対象（登録は undefined） */
  original?: DistributionRetailer;
  branchNumbers: BranchNumber[];
}

export function EditPaneTermFields({
  isUpdate,
  draft,
  onChange,
  original,
  branchNumbers,
}: EditPaneTermFieldsProps) {
  // 枝番・追加口請求有無・センターフィ対象は手売りだけの項目
  const isVending = isVendingDraft(draft);
  const isIndefinite = draft.planEndMonth === INDEFINITE_END_MONTH;
  // 計画開始月：登録と、編集の未来開始の商流販売店だけ変えられる
  const isPlanStartLocked =
    isUpdate && !(original && isPlanStartEditable(original));
  // 計画終了月の下限：計画開始月以降。編集では前月以降（当月の 2 か月前以前は不可）
  const previousMonth = addMonths(OPERATION_MONTH, -1);
  const planEndMonthMin =
    isUpdate && draft.planStartMonth < previousMonth
      ? previousMonth
      : draft.planStartMonth || undefined;
  // 計画開始月の上限（編集）：計画終了月以前（計画終了月が 4000/12 なら上限なし）
  const planStartMonthMax =
    isUpdate && draft.planEndMonth && !isIndefinite
      ? draft.planEndMonth
      : undefined;

  return (
    <>
      <PaneField id={editPaneFieldId('branch-number')} label="枝番">
        {isVending ? (
          <ReadOnlyValue id={editPaneFieldId('branch-number')} value="" />
        ) : (
          <SingleCombobox
            id={editPaneFieldId('branch-number')}
            options={branchNumbers.map((b) => ({
              value: b.code,
              label: b.name,
            }))}
            value={draft.branchNumberCode}
            onChange={(v) => onChange({ branchNumberCode: v })}
            placeholder="-（なし）"
            clearable
            searchable={false}
          />
        )}
      </PaneField>

      <PaneField
        id={editPaneFieldId('additional-billing')}
        label="追加口請求有無"
        isRequired={!isVending}
      >
        {isVending ? (
          <ReadOnlyValue
            id={editPaneFieldId('additional-billing')}
            value={ADDITIONAL_BILLING_LABEL.off}
          />
        ) : (
          <SingleCombobox
            id={editPaneFieldId('additional-billing')}
            ariaRequired
            options={ADDITIONAL_BILLING_COMBO_OPTIONS}
            value={draft.hasAdditionalBilling ? FLAG_ON : FLAG_OFF}
            onChange={(v) => onChange({ hasAdditionalBilling: v === FLAG_ON })}
            searchable={false}
          />
        )}
      </PaneField>

      <PaneField
        id={editPaneFieldId('center-fee')}
        label="センターフィ対象"
        isRequired={!isVending}
      >
        {isVending ? (
          <ReadOnlyValue
            id={editPaneFieldId('center-fee')}
            value={CENTER_FEE_LABEL.off}
          />
        ) : (
          <SingleCombobox
            id={editPaneFieldId('center-fee')}
            ariaRequired
            options={CENTER_FEE_COMBO_OPTIONS}
            value={draft.isCenterFeeTarget ? FLAG_ON : FLAG_OFF}
            onChange={(v) => onChange({ isCenterFeeTarget: v === FLAG_ON })}
            searchable={false}
          />
        )}
      </PaneField>

      <PaneField
        id={editPaneFieldId('key-customer')}
        label="重点顧客"
        isRequired
      >
        <SingleCombobox
          id={editPaneFieldId('key-customer')}
          ariaRequired
          options={KEY_CUSTOMER_COMBO_OPTIONS}
          value={draft.isKeyCustomer ? FLAG_ON : FLAG_OFF}
          onChange={(v) => onChange({ isKeyCustomer: v === FLAG_ON })}
          searchable={false}
        />
      </PaneField>

      <PaneField
        id={editPaneFieldId('beverage-business')}
        label="飲料事業区分"
        isRequired
      >
        <SingleCombobox
          id={editPaneFieldId('beverage-business')}
          ariaRequired
          options={BEVERAGE_COMBO_OPTIONS}
          value={draft.beverageBusiness}
          onChange={(v) =>
            onChange({
              beverageBusiness: v as RetailerDraft['beverageBusiness'],
            })
          }
          searchable={false}
        />
      </PaneField>

      <PaneField
        id={editPaneFieldId('plan-start-month')}
        label="計画開始月"
        isRequired={!isPlanStartLocked}
        note={
          isPlanStartLocked
            ? lockedReasonMessage(
                '計画開始月が操作時点の年月以前',
                '計画開始月'
              )
            : undefined
        }
      >
        {isPlanStartLocked ? (
          <ReadOnlyValue
            id={editPaneFieldId('plan-start-month')}
            value={draft.planStartMonth}
          />
        ) : (
          <MonthYearPicker
            id={editPaneFieldId('plan-start-month')}
            required
            value={draft.planStartMonth}
            onChange={(v) => onChange({ planStartMonth: v })}
            // 操作時点の年月以降（編集は、さらに計画終了月以前）
            min={OPERATION_MONTH}
            max={planStartMonthMax}
            ariaLabel="計画開始月を選択"
          />
        )}
      </PaneField>

      <PaneField
        id={editPaneFieldId('plan-end-month')}
        label="計画終了月"
        isRequired
      >
        <div className="flex flex-wrap items-center gap-3">
          {/* 終了月が 4000/12（有効なデータの終了）のときは、下のチェックを外してから年月を選ぶ */}
          {isIndefinite ? (
            <ReadOnlyValue
              id={editPaneFieldId('plan-end-month')}
              value={INDEFINITE_END_MONTH}
              className="w-36"
            />
          ) : (
            <MonthYearPicker
              id={editPaneFieldId('plan-end-month')}
              required
              value={draft.planEndMonth}
              onChange={(v) => onChange({ planEndMonth: v })}
              min={planEndMonthMin}
              ariaLabel="計画終了月を選択"
            />
          )}
          <div className="flex items-center gap-2">
            <Checkbox
              id={editPaneFieldId('plan-end-indefinite')}
              checked={isIndefinite}
              onCheckedChange={(checked) =>
                onChange({
                  planEndMonth: checked === true ? INDEFINITE_END_MONTH : '',
                })
              }
            />
            <label
              htmlFor={editPaneFieldId('plan-end-indefinite')}
              className="cursor-pointer text-sm text-gray-700"
            >
              終了月を {INDEFINITE_END_MONTH} にする
            </label>
          </div>
        </div>
      </PaneField>
    </>
  );
}
