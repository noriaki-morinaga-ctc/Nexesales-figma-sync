// 支払詳細(追加口請求書有)・(追加口請求書無)共通の基本情報エリア（両画面で同じ中身のため1つにまとめた → 02 §12.2）
// Todo：朴：C追加口・拡売費支払モック修正中
import { useState, type ReactNode } from 'react';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { Button } from '@/components/ui/button';
import { SplitTransferMarks } from './PaymentStatusIcons';
import { joinCodeName } from '@/utils/common/nameCode';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useAppNavigation } from '@/components/ui/use-app-navigation';
import { valueOrEmpty } from '@/components/ui/empty-value';
import { BasicInfoCollapsedSummary } from '@/components/shared/common/BasicInfoCollapsedSummary';
import {
  StatusLabel,
  PAYMENT_STATUS_ICONS,
} from '@/components/shared/common/StatusLabel';
import {
  BASIC_INFO_BODY_CLASS,
  BASIC_INFO_WIDE_CELL_CLASS,
  DISPLAY_VALUE_CLASS,
  FORM_ROW_DIVIDER_CLASS,
  SEARCH_GRID_CLASS,
  SEARCH_LABEL_CLASS,
} from '@/styles/commonStyles';
import { useSlipVoucherNo } from './nextSlip';

// 基本情報の項目値（モック）。費用分割の分割元情報など、他画面から参照するため export する。
// コード付き項目は joinCodeName で「コード:名称」に揃える（支払詳細(自販機)と同じ表記）。
export const BASIC_INFO = {
  targetMonth: '2025年10月', // 対象年月
  paymentStatementNo: 'C2400NTO3', // 支払No（支払No.タブ見出しと同じ値）
  primaryStore: joinCodeName('10888030', '三菱食品株式会社（イオン）'), // 一次店
  tertiaryStore: joinCodeName('10863223', 'イオン東北ＲＤＣ'), // 三次店
  store: joinCodeName('21100677', 'イオンリテール'), // 販売店
  office: joinCodeName('10000623', '首都圏本部'), // 事業場
  dept: joinCodeName('10002990', '首都圏営業第二部'), // 部署
  // 営業担当者（複数。カンマ区切り）
  staff: [
    joinCodeName('5172733', 'アサヒ　太郎'),
    joinCodeName('5172734', 'アサヒ　花子'),
  ].join(','),
  // 末端組織＝拡売費計画を担当する組織。本支払は代行入力ではないため部署と同値
  terminalOrg: joinCodeName('10002990', '首都圏営業第二部'),
  // 担当エリア・三次店企業（基本情報には出さない）。計画引用の見出しの帯で、
  // 引用する計画を一意に特定する情報として出す（Figma 支払詳細(追加口請求書有) #65・UI/UX UX-226）
  area: joinCodeName('AR11', '東京東'),
  tertiaryCompany: joinCodeName('10863200', 'イオン株式会社'),
  // 申請者・申請日は支払回ごとの情報のため、支払情報エリア（PaymentDetailPane）へ移動。
  // 分割・振替有無。本支払は分割済み。振替は検印後にしか行えず、
  // 本画面のステータスは検印済でない（承認待ち）ため振替は発生しない。
  isSplit: true,
  isTransfer: false,
} as const;

// 販売計画書No のリンク先（大本の販売計画書を表示する計画詳細）。
// 本画面の拡売費は計画詳細(マージン率固定・NET入力)の拡売費計画にそろえているため、
// その計画詳細へ遷移する。
const PLAN_DETAIL_MENU_ID = 'plan-detail-margin-rate-fixed';

interface AdditionalPaymentBasicInfoPaneProps {
  // 表示している支払回のステータス（支払無しの回は「支払無し」）。閉じたときの見出しの要約に出す
  status: string;
}

export function AdditionalPaymentBasicInfoPane({
  status,
}: AdditionalPaymentBasicInfoPaneProps) {
  // 画面の切り替え（→ ui/use-app-navigation）
  const navigate = useAppNavigation();
  // 表示している伝票の支払No（支払一覧から開いたときはその伝票の番号 → nextSlip.ts）
  const paymentNo = useSlipVoucherNo(BASIC_INFO.paymentStatementNo);
  // 基本情報の折り畳み状態（既定は展開）
  const [isBasicInfoOpen, setIsBasicInfoOpen] = useState(true);
  // 販売計画書No リンク押下後の画面遷移の確認ダイアログの表示状態。
  const [isPlanNavigationOpen, setIsPlanNavigationOpen] = useState(false);

  // 確認ダイアログの「はい」→ 計画詳細へ遷移する（支払詳細(自販機)と同じ）。
  const handlePlanNavigationConfirm = () => {
    setIsPlanNavigationOpen(false);
    navigate(PLAN_DETAIL_MENU_ID);
  };

  // 販売計画書No（先頭を表示値とする）
  const planNoList = [
    'D2420TK08',
    'D2420TK09',
    'D2420TK10',
    'D2421TK01',
    'D2421TK02',
  ];

  // ヘッダー項目（テキストラベル）の共通描画。
  // 値はアイコン等も置けるよう ReactNode で受ける。
  // className は項目の箱に足すクラス（長い値を空いている列まで広げる BASIC_INFO_WIDE_CELL_CLASS など → 05）。
  const renderLabelField = (
    label: string,
    value: ReactNode,
    className = ''
  ) => (
    <div className={`flex items-center gap-2 ${className}`}>
      <label className={SEARCH_LABEL_CLASS}>{label}</label>
      <span className={DISPLAY_VALUE_CLASS}>
        {/* 値が無いときはグレーの「-」（→ 05 値が空の項目・UX-068） */}
        {valueOrEmpty(value)}
      </span>
    </div>
  );

  return (
    <>
      {/* 基本情報エリア（支払詳細(その他)と同じ折り畳みカード） */}
      <CollapsibleCard
        title="基本情報"
        open={isBasicInfoOpen}
        onOpenChange={setIsBasicInfoOpen}
        // 閉じている間は、見出しの行に主な項目（対象年月・ステータス・販売店・三次店・一次店）を出す。
        // ステータスは支払回ごとの項目のため、表示している回のもの（UI/UX分科会 第4回 決定3。UX-270 → 02 §10.3）
        headerActions={
          !isBasicInfoOpen && (
            <BasicInfoCollapsedSummary
              items={[
                { label: '対象年月', value: BASIC_INFO.targetMonth },
                {
                  label: 'ステータス',
                  value: (
                    <StatusLabel
                      status={status}
                      config={PAYMENT_STATUS_ICONS}
                    />
                  ),
                },
                { label: '販売店', value: BASIC_INFO.store },
                { label: '三次店', value: BASIC_INFO.tertiaryStore },
                { label: '一次店', value: BASIC_INFO.primaryStore },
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
            {renderLabelField('対象年月', BASIC_INFO.targetMonth)}
            {/* 販売計画書No は計画詳細へのリンク（支払詳細(自販機)と同じ）。URL 遷移ではなく
                画面の切り替え（useAppNavigation）のため、Button の link バリアントで表現する。
                余白は他のヘッダー項目の値と左端をそろえるため 0 にする。 */}
            {renderLabelField(
              '販売計画書No',
              <Button
                type="button"
                variant="link"
                size="sm"
                className="h-auto p-0 text-brand-blue"
                onClick={() => setIsPlanNavigationOpen(true)}
                aria-label={`販売計画書No ${planNoList[0]} の計画詳細を開く`}
              >
                {planNoList[0]}
              </Button>
            )}
            {renderLabelField('支払No', paymentNo)}
            {renderLabelField(
              '分割・振替有無',
              <SplitTransferMarks
                isSplit={BASIC_INFO.isSplit}
                isTransfer={BASIC_INFO.isTransfer}
              />
            )}
          </div>

          {/* 2行目: 販売店 / 三次店 / 一次店。
              店名は長いため、空いている4・5列目を使って三次店・一次店を2列分にし、折り返しを減らす（→ 05） */}
          <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
            {renderLabelField('販売店', BASIC_INFO.store)}
            {renderLabelField(
              '三次店',
              BASIC_INFO.tertiaryStore,
              BASIC_INFO_WIDE_CELL_CLASS
            )}
            {renderLabelField(
              '一次店',
              BASIC_INFO.primaryStore,
              BASIC_INFO_WIDE_CELL_CLASS
            )}
          </div>

          {/* 3行目: 事業場 / 部署 / 末端組織 / 営業担当者
              （基本情報の最終行・下ボーダーなし）。申請側の組織は支払情報エリアに持ち、
              「申請」を冠して区別する（→ 20260804_第26回 決定事項18／課題 No.0956）。
              営業担当者は複数人を並べることがあるため、空いている5列目まで広げる（→ 05） */}
          <div className={`${SEARCH_GRID_CLASS} mb-2`}>
            {renderLabelField('事業場', BASIC_INFO.office)}
            {renderLabelField('部署', BASIC_INFO.dept)}
            {renderLabelField('末端組織', BASIC_INFO.terminalOrg)}
            {renderLabelField(
              '営業担当者',
              BASIC_INFO.staff,
              BASIC_INFO_WIDE_CELL_CLASS
            )}
          </div>
        </div>
      </CollapsibleCard>

      {/* 販売計画書No リンクの画面遷移の確認ダイアログ（支払詳細(自販機)と同じ体裁・文言）。 */}
      <ConfirmDialog
        open={isPlanNavigationOpen}
        onOpenChange={setIsPlanNavigationOpen}
        title="画面遷移の確認"
        description="計画詳細(マージン率固定・NET入力)画面へ遷移します。編集中の内容は保存されません。よろしいですか？"
        confirmLabel="移動"
        onConfirm={handlePlanNavigationConfirm}
      />
    </>
  );
}
