// 商流販売店マスタ：登録・編集ペインの業務キーの項目（販売店・手売り／自販機・チャネル・三次店・三次店企業・一次店・二次店）。
// ・業務キー（販売店・三次店・一次店）と二次店は、編集では変えられない（入力欄ではなく表示欄で出す）
// ・手売り／自販機は入力させず、チャネルから判定して表示する（DB に持たない）
// ・チャネル：登録で販売店がプライベートコード変換マスタにあるときは、そのチャネルを自動で設定して表示欄で出す。
//   変換マスタに無い販売店（新しい販売店）は選ぶ（登録のときに変換マスタに登録する）。編集では変えられる（変換マスタを更新する）。
//   候補は販売店の種別で絞る（オペレータは自販機のチャネル、それ以外は手売りのチャネル）
// ・三次店企業は、販売店が「その他販売店」のときだけ三次店から決まる（表示だけ）
// ・二次店は、一次店・三次店に当たる商流の候補が 2 件以上のときだけ選ぶ（1 件なら自動で決まり、表示欄で出す）

import { SingleCombobox } from '@/components/ui/single-combobox';
import { toComboOptions } from '@/features/master/shared';
import {
  SALES_TYPE_FIELD_LABEL,
  SALES_TYPE_LABEL,
  TRADE_ROUTE_FIELD_LABEL,
  lockedReasonMessage,
} from '@/features/master/distribution-retailer-master/constants';
import {
  CHANNEL_OPTIONS,
  PRIMARY_WHOLESALER_OPTIONS,
  RETAILER_OPTIONS,
  TERTIARY_COMPANY_OPTIONS,
  TERTIARY_WHOLESALER_OPTIONS,
  channelOptionsForRetailer,
  isOtherRetailer,
  nameOf,
  tertiaryCompanyCodeOf,
  tradeRouteCandidates,
} from '@/features/master/distribution-retailer-master/masterOptions';
import { salesTypeOf } from '@/features/master/distribution-retailer-master/utilsPlanUnit';
import {
  CHOICE_PLACEHOLDER,
  type EditPaneSectionProps,
  PaneField,
  editPaneFieldId,
} from './EditPaneParts';
import { ReadOnlyBlock, ReadOnlyValue } from './ReadOnlyValue';

const RETAILER_COMBO_OPTIONS = toComboOptions(RETAILER_OPTIONS);
const TERTIARY_COMBO_OPTIONS = toComboOptions(TERTIARY_WHOLESALER_OPTIONS);
const PRIMARY_COMBO_OPTIONS = toComboOptions(PRIMARY_WHOLESALER_OPTIONS);

interface EditPaneKeyFieldsProps extends EditPaneSectionProps {
  /** 登録で、販売店がプライベートコード変換マスタにあり、そのチャネルを自動で設定したか */
  isChannelFromPrivateCode: boolean;
}

export function EditPaneKeyFields({
  isUpdate,
  draft,
  onChange,
  isChannelFromPrivateCode,
}: EditPaneKeyFieldsProps) {
  const tradeRoutes = tradeRouteCandidates(
    draft.primaryWholesalerCode,
    draft.tertiaryWholesalerCode
  );
  const tertiaryCompanyCode = isOtherRetailer(draft.retailerCode)
    ? tertiaryCompanyCodeOf(draft.tertiaryWholesalerCode)
    : '';
  // 二次店は、登録で候補が 2 件以上のときだけ選ぶ
  const isTradeRouteSelectable = !isUpdate && tradeRoutes.length >= 2;

  return (
    <>
      <PaneField
        id={editPaneFieldId('retailer')}
        label="販売店"
        isRequired={!isUpdate}
      >
        {isUpdate ? (
          <ReadOnlyValue
            id={editPaneFieldId('retailer')}
            value={nameOf(RETAILER_OPTIONS, draft.retailerCode)}
          />
        ) : (
          <SingleCombobox
            id={editPaneFieldId('retailer')}
            ariaRequired
            options={RETAILER_COMBO_OPTIONS}
            value={draft.retailerCode}
            onChange={(v) => onChange({ retailerCode: v })}
            placeholder={CHOICE_PLACEHOLDER}
          />
        )}
      </PaneField>

      {/* 手売り／自販機：入力させず、チャネルから判定して表示する（位置は販売店とチャネルの間のまま） */}
      <PaneField
        id={editPaneFieldId('sales-type')}
        label={SALES_TYPE_FIELD_LABEL}
        isDisplayOnly
      >
        <ReadOnlyBlock
          id={editPaneFieldId('sales-type')}
          lines={
            draft.channelCode
              ? [SALES_TYPE_LABEL[salesTypeOf(draft.channelCode)]]
              : []
          }
        />
      </PaneField>

      <PaneField
        id={editPaneFieldId('channel')}
        label="チャネル"
        isRequired={!isChannelFromPrivateCode}
        note={
          isChannelFromPrivateCode
            ? 'この販売店のチャネル（プライベートコード変換マスタ）を設定しました。'
            : undefined
        }
      >
        {isChannelFromPrivateCode ? (
          <ReadOnlyValue
            id={editPaneFieldId('channel')}
            value={nameOf(CHANNEL_OPTIONS, draft.channelCode)}
          />
        ) : (
          <SingleCombobox
            id={editPaneFieldId('channel')}
            ariaRequired
            // 販売店の種別で絞る（オペレータは自販機のチャネル、それ以外は手売りのチャネル。販売店が未選択なら全件）
            options={toComboOptions(
              channelOptionsForRetailer(draft.retailerCode)
            )}
            value={draft.channelCode}
            onChange={(v) => onChange({ channelCode: v })}
            placeholder={CHOICE_PLACEHOLDER}
          />
        )}
      </PaneField>

      <PaneField
        id={editPaneFieldId('tertiary-wholesaler')}
        label="三次店"
        isRequired={!isUpdate}
      >
        {isUpdate ? (
          <ReadOnlyValue
            id={editPaneFieldId('tertiary-wholesaler')}
            value={nameOf(
              TERTIARY_WHOLESALER_OPTIONS,
              draft.tertiaryWholesalerCode
            )}
          />
        ) : (
          <SingleCombobox
            id={editPaneFieldId('tertiary-wholesaler')}
            ariaRequired
            options={TERTIARY_COMBO_OPTIONS}
            value={draft.tertiaryWholesalerCode}
            onChange={(v) => onChange({ tertiaryWholesalerCode: v })}
            placeholder={CHOICE_PLACEHOLDER}
          />
        )}
      </PaneField>

      <PaneField
        id={editPaneFieldId('tertiary-company')}
        label="三次店企業"
        isDisplayOnly
      >
        <ReadOnlyBlock
          id={editPaneFieldId('tertiary-company')}
          lines={
            tertiaryCompanyCode
              ? [
                  `${tertiaryCompanyCode} ${nameOf(TERTIARY_COMPANY_OPTIONS, tertiaryCompanyCode)}`,
                ]
              : []
          }
        />
      </PaneField>

      <PaneField
        id={editPaneFieldId('primary-wholesaler')}
        label="一次店"
        isRequired={!isUpdate}
      >
        {isUpdate ? (
          <ReadOnlyValue
            id={editPaneFieldId('primary-wholesaler')}
            value={nameOf(
              PRIMARY_WHOLESALER_OPTIONS,
              draft.primaryWholesalerCode
            )}
          />
        ) : (
          <SingleCombobox
            id={editPaneFieldId('primary-wholesaler')}
            ariaRequired
            options={PRIMARY_COMBO_OPTIONS}
            value={draft.primaryWholesalerCode}
            onChange={(v) => onChange({ primaryWholesalerCode: v })}
            placeholder={CHOICE_PLACEHOLDER}
          />
        )}
      </PaneField>

      <PaneField
        id={editPaneFieldId('trade-route')}
        label={TRADE_ROUTE_FIELD_LABEL}
        isRequired={isTradeRouteSelectable}
        note={
          !isUpdate && tradeRoutes.length === 1
            ? lockedReasonMessage('候補が 1 件', TRADE_ROUTE_FIELD_LABEL)
            : undefined
        }
      >
        {isTradeRouteSelectable ? (
          <SingleCombobox
            id={editPaneFieldId('trade-route')}
            ariaRequired
            // 直送店商流内部コードは内部コードのため、画面に出さない（名称だけ）
            options={tradeRoutes.map((r) => ({ value: r.code, label: r.name }))}
            value={draft.tradeRouteCode}
            onChange={(v) => onChange({ tradeRouteCode: v })}
            placeholder={CHOICE_PLACEHOLDER}
            searchable={false}
          />
        ) : (
          <ReadOnlyValue
            id={editPaneFieldId('trade-route')}
            value={nameOf(tradeRoutes, draft.tradeRouteCode)}
          />
        )}
      </PaneField>
    </>
  );
}
