// 支払詳細(自販機)：基本情報カード（参照専用。開閉はカードの中で持つ）
import { useState } from 'react';

import { Button } from '@/components/ui/button';

import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { BasicInfoCollapsedSummary } from '@/components/shared/common/BasicInfoCollapsedSummary';
import {
  StatusLabel,
  PAYMENT_STATUS_ICONS,
} from '@/components/shared/common/StatusLabel';

import { SplitTransferMarks } from '@/features/payment/shared/payment-detail/PaymentStatusIcons';

import {
  BASIC_INFO_IS_SPLIT,
  BASIC_INFO_IS_TRANSFER,
  OWN_COST_BEARING_DEPT,
  BASIC_INFO_CREATOR,
  BASIC_INFO_SALES_STORE,
  BASIC_INFO_TERTIARY_STORE,
  BASIC_INFO_PRIMARY_STORE,
  PAYMENT_NO,
  SALES_PLAN_NO,
} from '@/mocks/payment/payment-detail-vending/paymentDetail';
import { LabelField } from './LabelField';
import {
  BASIC_INFO_BODY_CLASS,
  BASIC_INFO_WIDE_CELL_CLASS,
  DISPLAY_VALUE_HEIGHT_CLASS,
  FORM_ROW_DIVIDER_CLASS,
  SEARCH_GRID_CLASS,
  SEARCH_LABEL_CLASS,
} from '@/styles/commonStyles';
import { useSlipVoucherNo } from '@/features/payment/shared/payment-detail/nextSlip';

// 基本情報の項目（項目名は計画一覧の検索条件と同じ幅・値の箱は表示だけの高さ → 05・UX-131）
const BASIC_INFO_FIELD_PROPS = {
  labelClassName: SEARCH_LABEL_CLASS,
  valueHeightClassName: DISPLAY_VALUE_HEIGHT_CLASS,
};

// 対象年月（本文と、閉じたときの見出しの要約で共用）
const BASIC_INFO_TARGET_MONTH = '2025年5月';

interface BasicInfoCardProps {
  // 販売計画書No のリンク（計画詳細(自販機)へ）
  onSalesPlanNoClick: () => void;
  // 表示している支払回のステータス（支払無しの回は「支払無し」）。閉じたときの見出しの要約に出す
  status: string;
}

export function BasicInfoCard({
  onSalesPlanNoClick,
  status,
}: BasicInfoCardProps) {
  // 基本情報カードの開閉（既定は展開）
  const [isHeaderOpen, setIsHeaderOpen] = useState(true);
  // 表示している伝票の支払No（支払一覧から開いたときはその伝票の番号 → shared/payment-detail/nextSlip.ts）
  const paymentNo = useSlipVoucherNo(PAYMENT_NO);
  return (
    <CollapsibleCard
      title="基本情報"
      open={isHeaderOpen}
      onOpenChange={setIsHeaderOpen}
      // 閉じている間は、見出しの行に主な項目（対象年月・ステータス・販売店・三次店・一次店）を出す。
      // ステータスは支払回ごとの項目のため、表示している回のもの（UI/UX分科会 第4回 決定3。UX-270 → 02 §10.3）
      headerActions={
        !isHeaderOpen && (
          <BasicInfoCollapsedSummary
            items={[
              { label: '対象年月', value: BASIC_INFO_TARGET_MONTH },
              {
                label: 'ステータス',
                value: (
                  <StatusLabel status={status} config={PAYMENT_STATUS_ICONS} />
                ),
              },
              { label: '販売店', value: BASIC_INFO_SALES_STORE },
              { label: '三次店', value: BASIC_INFO_TERTIARY_STORE },
              { label: '一次店', value: BASIC_INFO_PRIMARY_STORE },
            ]}
          />
        )
      }
    >
      <div className={BASIC_INFO_BODY_CLASS}>
        {/* 1行目: 対象年月 / 販売計画書No / 支払No / 分割・振替有無 */}
        <div
          className={`${SEARCH_GRID_CLASS} items-center ${FORM_ROW_DIVIDER_CLASS}`}
        >
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            label="対象年月"
            value={BASIC_INFO_TARGET_MONTH}
          />
          {/* 販売計画書No は計画詳細(自販機)へのリンク。URL 遷移ではなく
                  画面の切り替え（useAppNavigation）のため、Button の link バリアントで表現する。
                  余白は他のヘッダー項目の値と左端をそろえるため 0 にする。 */}
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            label="販売計画書No"
            value={
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-brand-blue"
                onClick={onSalesPlanNoClick}
                aria-label={`販売計画書No ${SALES_PLAN_NO} の計画詳細を開く`}
              >
                {SALES_PLAN_NO}
              </Button>
            }
          />
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            label="支払No"
            value={paymentNo}
          />
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            label="分割・振替有無"
            value={
              <SplitTransferMarks
                isSplit={BASIC_INFO_IS_SPLIT}
                isTransfer={BASIC_INFO_IS_TRANSFER}
              />
            }
          />
        </div>

        {/* 販売店 / 三次店 / 一次店。
            店名は長いため、空いている4・5列目を使って三次店・一次店を2列分にし、折り返しを減らす（→ 05） */}
        <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            label="販売店"
            value={BASIC_INFO_SALES_STORE}
          />
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            className={BASIC_INFO_WIDE_CELL_CLASS}
            label="三次店"
            value={BASIC_INFO_TERTIARY_STORE}
          />
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            className={BASIC_INFO_WIDE_CELL_CLASS}
            label="一次店"
            value={BASIC_INFO_PRIMARY_STORE}
          />
        </div>

        {/* 事業場 / 部署 / 費用負担部署 / 営業担当者（最終行・下線なし）。
                申請側の組織（申請事業場・申請部署・申請者）は支払情報エリアに持ち、
                「申請」を冠して区別する（→ 20260804_第26回 決定事項18／課題 No.0956）。
                空いている列は1つのため、組織名の部署を2列分にする（→ 05） */}
        <div className={`${SEARCH_GRID_CLASS} mb-2`}>
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            label="事業場"
            value={'10002012:近畿圏本部'}
          />
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            className={BASIC_INFO_WIDE_CELL_CLASS}
            label="部署"
            value={'10000121:近畿圏本部営業一部'}
          />
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            label="費用負担部署"
            value={OWN_COST_BEARING_DEPT}
          />
          <LabelField
            {...BASIC_INFO_FIELD_PROPS}
            label="営業担当者"
            value={BASIC_INFO_CREATOR}
          />
        </div>
      </div>
    </CollapsibleCard>
  );
}
