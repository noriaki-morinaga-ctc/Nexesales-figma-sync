// 支払詳細(商流販売店紐づけなし)画面用：PaymentDetailPane をベースに作成
import { useState } from 'react';
import type React from 'react';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { BasicInfoCollapsedSummary } from '@/components/shared/common/BasicInfoCollapsedSummary';
import { optionLabelOf } from '@/utils/common/optionLabel';
import { SingleCombobox } from '@/components/ui/single-combobox';
import { DateMonthYearPicker } from '@/components/ui/date-month-year-picker';
import { MonthYearPicker } from '@/components/ui/month-year-picker';
import { GRID_CARD_BODY_CLASS } from '@/styles/commonStyles';
import { joinCodeName } from '@/utils/common/nameCode';
import { PaymentInfoFields } from '@/features/payment/shared/payment-detail/PaymentInfoFields';
import {
  StatusLabel,
  PAYMENT_STATUS_ICONS,
} from '@/components/shared/common/StatusLabel';
import { EvidenceButton } from '@/features/payment/shared/payment-detail/EvidenceButton';

interface PaymentDetailPaneProps {
  // 表示している支払回のステータス（支払無しを押した回は「支払無し」。UI/UX UX-279）
  status: string;
  // ヘッダの「根拠資料」ボタン押下時のハンドラ（拡売費ヘッダから移動）
  onStoreEvidence?: () => void;
  // 表示している支払回に未着の請求書があるか（支払データの未着請求書区分）。
  // 有のとき根拠資料のボタンに「未着」のバッジを出す（UI/UX UX-227・UX-261）
  hasUnarrivedInvoice?: boolean;
  // ＋支払回数追加で作成した支払回数を表示しているか。
  // true のときは真っさらな入力画面とする（→ 20260804_第26回 決定事項23）。
  isNewRound?: boolean;
}

// 申請時に確定する組織・申請者・申請日（モック）。基本情報エリアから支払情報エリアへ移動
// （支払回ごとの情報のため。支払詳細(追加口請求書有)と同じ持ち方）。
// 申請側の組織＝実際に伝票を入力した組織。販売計画側（事業場・部署・末端組織・
// 営業担当者）とは分けて持ち、申請したタイミングで確定する
// （→ 20260804_第26回 決定事項7・18／課題 No.0956）。
const APPLICANT_OFFICE = joinCodeName('10000623', '首都圏本部'); // 申請事業場
const APPLICANT_DEPT = joinCodeName('10002990', '首都圏営業第二部'); // 申請部署
// 本画面は計画に紐づかない支払のため、申請末端組織まで入力される。
const APPLICANT_TERMINAL_ORG = joinCodeName('10004512', '東京第一営業所');
const APPLICANT = joinCodeName('5172733', '山田　太郎'); // 申請者
const APPLICATION_DATE = '2025/10/15'; // 申請日

// 支払先の選択肢（支払詳細(その他)と同じ単一選択コンボボックス）
const PAYMENT_DESTINATION_OPTIONS = [
  '1001584:伊藤忠食品株式会社東日本営業本部商品部',
  '1001585:三菱食品株式会社',
  '1001586:加藤産業株式会社',
].map((opt) => ({ value: opt, label: opt }));

// 支払情報エリア（支払詳細(商流販売店紐づけなし)）。基本情報とは別ファイルに分離。
export function PaymentDetailPane({
  status,
  onStoreEvidence,
  isNewRound = false,
  hasUnarrivedInvoice = false,
}: PaymentDetailPaneProps) {
  // 折り畳み状態（既定は展開）
  const [isPaymentDetailOpen, setIsPaymentDetailOpen] = useState(true);

  // 支払情報の入力項目（支払詳細(その他)と同一）
  // ※ 支払回数は支払詳細(自販機)と同様、支払情報の上（PaymentDetailUnlinked 側）へ移動。
  // ※ ＋支払回数追加で作成した回は未入力の状態から始めるため、いずれも空で初期化する。
  const [paymentDestination, setPaymentDestination] = useState(
    isNewRound ? '' : '1001584:伊藤忠食品株式会社東日本営業本部商品部'
  );

  // 拡売費支払予定日（YYYY/MM/DD 文字列。DateMonthYearPicker で選択）
  const [paymentScheduleDate, setPaymentScheduleDate] = useState(
    isNewRound ? '' : '2024/10/31'
  );

  // 発生日（YYYY/MM/DD 文字列。DateMonthYearPicker で選択）
  const [occurrenceDate, setOccurrenceDate] = useState(
    isNewRound ? '' : '2024/08/31'
  );

  // 計上年月（YYYY/MM 文字列。基本情報から移動・MonthYearPicker で選択）
  const [postingMonth, setPostingMonth] = useState(isNewRound ? '' : '2025/10');

  return (
    // 支払情報エリア（支払詳細(その他)と同じ折り畳みカード）
    <CollapsibleCard
      title="支払情報"
      open={isPaymentDetailOpen}
      onOpenChange={setIsPaymentDetailOpen}
      headerActions={
        <>
          {/* 閉じている間は、根拠資料のボタンの左に主な項目（支払先・計上年月）を出す
              （UI/UX分科会 第4回 決定3。UX-270 → 02 §10.3） */}
          {!isPaymentDetailOpen && (
            <BasicInfoCollapsedSummary
              items={[
                {
                  label: '支払先',
                  value: optionLabelOf(
                    PAYMENT_DESTINATION_OPTIONS,
                    paymentDestination
                  ),
                },
                { label: '計上年月', value: postingMonth },
              ]}
            />
          )}
          {/* 根拠資料のボタン。未着の請求書があるときだけ中に「未着」のバッジを出す
              （「未着請求書有／無」の別の表示は置かない。Figma 支払詳細(追加口請求書有) #103・UI/UX UX-227） */}
          <EvidenceButton
            onClick={onStoreEvidence}
            hasUnarrivedInvoice={hasUnarrivedInvoice}
          />
        </>
      }
    >
      <div className={GRID_CARD_BODY_CLASS}>
        {/* 支払情報の項目（計画詳細と同じ5列で2行。Figma 支払詳細(追加口請求書有) #80・UI/UX UX-179）。
            1行目: 支払先 / ステータス / 発生日 / 計上年月 / 拡売費支払予定日
            2行目: 申請日 / 申請事業場 / 申請部署 / 申請末端組織 / 申請者（基本情報から移動）。
            申請部署はログインユーザーの部署が入り、申請したタイミングで確定する
            （→ 20260804_第26回 決定事項7・18）。 */}
        <PaymentInfoFields
          rows={[
            [
              {
                // 支払先（単一選択・コード/名称で検索）
                label: '支払先',
                htmlFor: 'payment-destination',
                required: true,
                value: (
                  <SingleCombobox
                    id="payment-destination"
                    className="w-full"
                    ariaRequired
                    options={PAYMENT_DESTINATION_OPTIONS}
                    value={paymentDestination}
                    onChange={setPaymentDestination}
                  />
                ),
              },
              // ステータス（コメント履歴はフッターのコメント欄の「履歴」から開く。UI/UX UX-107）
              {
                label: 'ステータス',
                // ステータスは支払一覧と同じアイコン・色（Figma 支払詳細(追加口請求書有) #100・UI/UX UX-180）
                value: (
                  <StatusLabel status={status} config={PAYMENT_STATUS_ICONS} />
                ),
              },
              {
                // 発生日（カレンダー付）
                label: '発生日',
                htmlFor: 'occurrence-date',
                value: (
                  <DateMonthYearPicker
                    id="occurrence-date"
                    value={occurrenceDate}
                    onChange={setOccurrenceDate}
                    clearable
                    className="w-full"
                  />
                ),
              },
              {
                // 計上年月（基本情報から移動・MonthYearPicker・必須）
                label: '計上年月',
                htmlFor: 'posting-month',
                required: true,
                value: (
                  <MonthYearPicker
                    id="posting-month"
                    value={postingMonth}
                    onChange={setPostingMonth}
                    required
                    className="w-full"
                  />
                ),
              },
              {
                // 拡売費支払予定日（カレンダー付）
                label: '拡売費支払予定日',
                htmlFor: 'payment-schedule-date',
                required: true,
                value: (
                  <DateMonthYearPicker
                    id="payment-schedule-date"
                    value={paymentScheduleDate}
                    onChange={setPaymentScheduleDate}
                    required
                    className="w-full"
                  />
                ),
              },
            ],
            [
              { label: '申請日', value: APPLICATION_DATE },
              { label: '申請事業場', value: APPLICANT_OFFICE },
              { label: '申請部署', value: APPLICANT_DEPT },
              { label: '申請末端組織', value: APPLICANT_TERMINAL_ORG },
              { label: '申請者', value: APPLICANT },
            ],
          ]}
        />
      </div>
    </CollapsibleCard>
  );
}
