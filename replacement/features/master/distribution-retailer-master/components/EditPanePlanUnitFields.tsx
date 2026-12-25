// 商流販売店マスタ：登録・編集ペインの計画単位の項目（計画単位・取引制度区分）と、ペインの下部の
// 「登録したときに起きること」「更新したときに起きること」。
// ・計画単位は入力から自動で判定する（表示だけ。判定に要る入力がそろうまでは「-」）
// ・取引制度区分は、既存の計画単位に入るときはその計画単位の値を表示するだけ。新しい計画単位になるときだけ選ぶ
// ・起きることは、入力に応じてその場で出す。当てはまる文が無いときは「-」

import {
  SingleCombobox,
  type SingleComboboxOption,
} from '@/components/ui/single-combobox';
import { FORM_LABEL_CLASS } from '@/styles/commonStyles';
import {
  NOT_APPLICABLE_LABEL,
  TRADE_SYSTEM_OPTIONS,
  TRADE_SYSTEM_UNSET_LABEL,
  lockedReasonMessage,
} from '@/features/master/distribution-retailer-master/constants';
import type {
  RetailerDraft,
  SaveImpact,
} from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import {
  needsNewTradeSystem,
  saveImpactLines,
} from '@/features/master/distribution-retailer-master/utilsImpactLines';
import { tradeSystemHistoryLines } from '@/features/master/distribution-retailer-master/utilsTradeSystemPeriods';
import {
  type EditPaneSectionProps,
  PaneField,
  editPaneFieldId,
} from './EditPaneParts';
import { ReadOnlyBlock } from './ReadOnlyValue';

const TRADE_SYSTEM_COMBO_OPTIONS: SingleComboboxOption[] =
  TRADE_SYSTEM_OPTIONS.map((o) => ({ value: o.code, label: o.name }));
/** 起きることの文が無いときの表示 */
const NO_IMPACT_LABEL = '-';

interface EditPanePlanUnitFieldsProps extends EditPaneSectionProps {
  /** 保存したときに起きること（計画単位を判定できるだけの入力がそろうまでは null） */
  impact: SaveImpact | null;
}

// 計画単位の表示（入力から自動で判定する。新しい計画単位はコードが決まっていないため言葉で出す）
const planUnitTextOf = (
  impact: SaveImpact | null,
  isUpdate: boolean
): string => {
  if (!impact) return '';
  if (!impact.hasPlanUnit) return `${NOT_APPLICABLE_LABEL}（自販機）`;
  if (impact.isNewPlanUnit)
    return `新しい計画単位（${isUpdate ? '更新' : '登録'}時に採番）`;
  const memberCount =
    impact.targetMemberCount + (isUpdate && !impact.isMoved ? 1 : 0);
  return `${impact.targetPlanUnitCode}（構成する商流販売店 ${memberCount}件）`;
};

// 取引制度区分の表示（入る計画単位の設定。自販機は対象外）
const tradeSystemLinesOf = (impact: SaveImpact | null): string[] => {
  if (!impact) return [];
  if (!impact.hasPlanUnit) return [NOT_APPLICABLE_LABEL];
  const lines = tradeSystemHistoryLines(impact.inheritedPeriods);
  return lines.length > 0 ? lines : [TRADE_SYSTEM_UNSET_LABEL];
};

export function EditPanePlanUnitFields({
  isUpdate,
  draft,
  onChange,
  impact,
}: EditPanePlanUnitFieldsProps) {
  const planUnitText = planUnitTextOf(impact, isUpdate);
  return (
    <>
      <PaneField
        id={editPaneFieldId('plan-unit')}
        label="計画単位"
        isDisplayOnly
      >
        <ReadOnlyBlock
          id={editPaneFieldId('plan-unit')}
          lines={planUnitText ? [planUnitText] : []}
        />
      </PaneField>

      {needsNewTradeSystem(impact) ? (
        <PaneField
          id={editPaneFieldId('trade-system')}
          label="取引制度区分"
          isRequired
        >
          <SingleCombobox
            id={editPaneFieldId('trade-system')}
            ariaRequired
            options={TRADE_SYSTEM_COMBO_OPTIONS}
            value={draft.newTradeSystem}
            onChange={(v) =>
              onChange({
                newTradeSystem: v as RetailerDraft['newTradeSystem'],
              })
            }
            searchable={false}
          />
        </PaneField>
      ) : (
        <PaneField
          id={editPaneFieldId('trade-system')}
          label="取引制度区分"
          isDisplayOnly
          note={
            impact?.hasPlanUnit && !impact.isNewPlanUnit
              ? lockedReasonMessage('計画単位ごとの設定', '取引制度区分')
              : undefined
          }
        >
          <ReadOnlyBlock
            id={editPaneFieldId('trade-system')}
            lines={tradeSystemLinesOf(impact)}
          />
        </PaneField>
      )}
    </>
  );
}

interface EditPaneImpactProps {
  isUpdate: boolean;
  impact: SaveImpact | null;
}

/** ペインの下部の「登録したときに起きること」「更新したときに起きること」（見出しはボタン名にそろえる） */
export function EditPaneImpact({ isUpdate, impact }: EditPaneImpactProps) {
  const lines = impact
    ? saveImpactLines(isUpdate ? 'update' : 'create', impact)
    : [];
  return (
    <section
      className="rounded-md border border-blue-200 bg-blue-50 p-3"
      aria-labelledby={editPaneFieldId('impact-heading')}
    >
      <h3 id={editPaneFieldId('impact-heading')} className={FORM_LABEL_CLASS}>
        {isUpdate ? '更新したときに起きること' : '登録したときに起きること'}
      </h3>
      {lines.length > 0 ? (
        <ul className="mt-1 list-disc pl-5 text-sm text-gray-900">
          {lines.map((line) => (
            // 1 つの文に 2 行あるとき（閾値が同じ値で続く知らせ）は改行して出す
            <li key={line} className="whitespace-pre-line">
              {line}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-gray-700">{NO_IMPACT_LABEL}</p>
      )}
    </section>
  );
}
