// Todo：朴：C追加口・拡売費支払モック修正中
import { useState, forwardRef, useImperativeHandle } from 'react';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { BasicInfoCollapsedSummary } from '@/components/shared/common/BasicInfoCollapsedSummary';
import { optionLabelOf } from '@/utils/common/optionLabel';
import { SingleCombobox } from '@/components/ui/single-combobox';
import { DateMonthYearPicker } from '@/components/ui/date-month-year-picker';
import { joinCodeName } from '@/utils/common/nameCode';
import {
  calcExpensePaymentScheduleDate,
  firstDayOfMonth,
  lastDayOfMonth,
  latestOpenAccountingMonth,
  toSlashYearMonth,
} from '@/utils/payment/payment-detail/paymentScheduleDate';
import { BASIC_INFO } from '@/features/payment/shared/payment-detail/AdditionalPaymentBasicInfoPane';
import { GRID_CARD_BODY_CLASS } from '@/styles/commonStyles';
import { PaymentInfoFields } from '@/features/payment/shared/payment-detail/PaymentInfoFields';
import {
  PaymentAmountBreakdownTable,
  BreakdownViewToggle,
  type PaymentAmountBreakdownItem,
} from '@/features/payment/shared/payment-detail/PaymentAmountBreakdownTable';
import type { BreakdownView } from '@/utils/payment/payment-detail/paymentBreakdownItems';
import {
  StatusLabel,
  PAYMENT_STATUS_ICONS,
} from '@/components/shared/common/StatusLabel';
import { EvidenceButton } from '@/features/payment/shared/payment-detail/EvidenceButton';

// 支払情報の入力値（支払回数ごとのデータセットとして親＝PaymentDetailWithInvoice が保持する）。
// 支払全体の備考は持たない（支払無しなどの理由はフッターのコメント欄に書く）。
export interface PaymentDetailPaneValues {
  paymentDestination: string; // 支払先
  paymentScheduleDate: string; // 拡売費支払予定日（YYYY/MM/DD）
  occurrenceDate: string; // 発生日（YYYY/MM/DD）
  postingMonth: string; // 計上年月（YYYY/MM）
  status: string; // ステータス（参照専用）
  // 請求方法（請求EDI／手入力）。支払回数ごとに、その回の請求データがどこから
  // 入ったものかを示す（参照専用 → 20260710_第16回 決定事項10）。
  billingMethod: string;
  applicantOffice: string; // 申請事業場（参照専用）
  applicantDept: string; // 申請部署（参照専用）
  applicantTerminalOrg: string; // 申請末端組織（参照専用）
  applicant: string; // 申請者（参照専用）
  applicationDate: string; // 申請日（参照専用・YYYY/MM/DD）
}

// 親（PaymentDetailWithInvoice）へ公開するハンドル。
//   getValues: 支払回数の切替時に、表示中の回の入力値を退避するために呼ぶ。
export interface PaymentDetailPaneHandle {
  getValues: () => PaymentDetailPaneValues;
}

interface PaymentDetailPaneProps {
  // 表示している支払回のステータス（支払無しを押した回は「支払無し」。UI/UX UX-279）
  status: string;
  // ヘッダの「根拠資料」ボタン押下時のハンドラ（拡売費ヘッダから移動）
  onStoreEvidence?: () => void;
  // 表示している支払回に未着の請求書があるか（支払データの未着請求書区分）。
  // 有のとき根拠資料のボタンに「未着」のバッジを出す（UI/UX UX-227・UX-261）
  hasUnarrivedInvoice?: boolean;
  // 表示する支払情報（支払回数ごとのデータセット）。未指定時は既定値を使う。
  initialValues?: PaymentDetailPaneValues;
  // 支払回全体の合計表（追加口計・センターフィ・拡売費計・金額　計）。
  // 選択中の支払回数の値を親が集計して渡す。未指定なら表を出さない。
  breakdownItems?: PaymentAmountBreakdownItem[];
}

// 支払明細情報のステータス（モック）。費用分割の分割元情報など、他画面から参照するため export する。
// 値は支払一覧のステータス（未申請／承認待ち／承認差戻し／検印待ち／検印差戻し／検印済）に合わせる。
export const PAYMENT_DETAIL_STATUS = '承認待ち';

// 支払先の選択肢（支払詳細(その他)と同じ単一選択コンボボックス）。
// 表記は基本情報と揃えて「コード:名称」とする。
const PAYMENT_DESTINATION_OPTIONS = [
  joinCodeName('1001584', '伊藤忠食品株式会社東日本営業本部商品部'),
  joinCodeName('1001585', '三菱食品株式会社'),
  joinCodeName('1001586', '加藤産業株式会社'),
].map((opt) => ({ value: opt, label: opt }));

// 申請時に確定する組織・申請者・申請日（モック）。基本情報エリアから支払情報エリアへ移動。
// 申請事業場・申請部署＝実際に伝票を入力した組織。本支払は代行入力ではないため事業場・部署と同値。
const APPLICANT_OFFICE = joinCodeName('10000623', '首都圏本部'); // 申請事業場
const APPLICANT_DEPT = joinCodeName('10002990', '首都圏営業第二部'); // 申請部署
// 申請末端組織は計画無し支払でのみ入力される項目のため、計画有りの本画面では空（グレーの「-」で表示）
const APPLICANT_TERMINAL_ORG = '';
const APPLICANT = joinCodeName('5172733', 'アサヒ　太郎'); // 申請者
const APPLICATION_DATE = '2025/10/15'; // 申請日

// 支払情報の日付の初期値（→ 20261006_第36回 手売り自販機共通 決定事項6・7・9）。
// 対象年月（基本情報）の初日・末日。発生日の初期値と、発生日を手で選べる範囲に使う。
const TARGET_MONTH = toSlashYearMonth(BASIC_INFO.targetMonth);
const TARGET_MONTH_FIRST_DAY = firstDayOfMonth(TARGET_MONTH);
const TARGET_MONTH_LAST_DAY = lastDayOfMonth(TARGET_MONTH);
// 計上年月＝直近の有効な会計月。モックの業務日付は申請日と同じ日とする。
const POSTING_MONTH = latestOpenAccountingMonth(APPLICATION_DATE);

// 支払先と日付の初期値。発生日＝対象年月の末日、計上年月＝直近の有効な会計月、
// 拡売費支払予定日＝支払先から計算した日（支払先が無ければ空で、初期表示しない）。
const initialDestinationAndDates = (paymentDestination: string) => ({
  paymentDestination,
  paymentScheduleDate: calcExpensePaymentScheduleDate(
    paymentDestination,
    POSTING_MONTH
  ),
  occurrenceDate: TARGET_MONTH_LAST_DAY,
  postingMonth: POSTING_MONTH,
});

// 引用・「＋支払回数追加」で追加する支払回のステータス（申請前のため未申請）。
const QUOTE_PAYMENT_DETAIL_STATUS = '未申請';

// 支払情報の既定値（支払回数ごとのデータセットの初期値としても使う）。
export const createPaymentDetailValues = (): PaymentDetailPaneValues => ({
  ...initialDestinationAndDates(
    joinCodeName('1001584', '伊藤忠食品株式会社東日本営業本部商品部')
  ),
  status: PAYMENT_DETAIL_STATUS,
  // 1回目は請求EDIで受領した請求をもとに支払う回。
  billingMethod: '請求EDI',
  applicantOffice: APPLICANT_OFFICE,
  applicantDept: APPLICANT_DEPT,
  applicantTerminalOrg: APPLICANT_TERMINAL_ORG,
  applicant: APPLICANT,
  applicationDate: APPLICATION_DATE,
});

// 申請前（未申請）の支払回の支払情報。支払先・日付は既定値と同じで、
// 申請していないため申請組織・申請者・申請日はブランクとする。
// 追加口分割を編集できる状態（申請前）を確認するための回に使う（→ 第33回 決定事項16）。
export const createUnappliedPaymentDetailValues =
  (): PaymentDetailPaneValues => ({
    ...createPaymentDetailValues(),
    status: QUOTE_PAYMENT_DETAIL_STATUS,
    applicantOffice: '',
    applicantDept: '',
    applicantTerminalOrg: '',
    applicant: '',
    applicationDate: '',
  });

// 引用で追加する支払回の支払情報の初期値。
// 引用元が異なることが分かるよう、支払回数「1」とは別の支払先を初期表示する
//（日付は支払先・対象年月から決まる）。
// ステータスは「未申請」とする。
// 申請前の回のため、申請組織・申請者・申請日はブランクで開始する。
export const createQuotePaymentDetailValues = (): PaymentDetailPaneValues => ({
  ...initialDestinationAndDates(joinCodeName('1001585', '三菱食品株式会社')),
  status: QUOTE_PAYMENT_DETAIL_STATUS,
  // 引用で作る回は請求EDIを介さないため手入力。
  billingMethod: '手入力',
  applicantOffice: '',
  applicantDept: '',
  applicantTerminalOrg: '',
  applicant: '',
  applicationDate: '',
});

// 「＋支払回数追加」で追加する支払回の支払情報の初期値。
// 明細を持たない空の回のため、支払先はブランクで開始する。発生日・計上年月は初期値を入れ、
// 拡売費支払予定日は支払先を入れたときに計算する。
// ステータスは「未申請」、請求方法は請求EDIを介さないため「手入力」とする。
export const createEmptyPaymentDetailValues = (): PaymentDetailPaneValues => ({
  ...initialDestinationAndDates(''),
  status: QUOTE_PAYMENT_DETAIL_STATUS,
  billingMethod: '手入力',
  applicantOffice: '',
  applicantDept: '',
  applicantTerminalOrg: '',
  applicant: '',
  applicationDate: '',
});

// 支払明細情報エリア（支払詳細(マージン率固定・NET入力)）。基本情報とは別ファイルに分離。
export const PaymentDetailPane = forwardRef<
  PaymentDetailPaneHandle,
  PaymentDetailPaneProps
>(function PaymentDetailPane(
  {
    status,
    onStoreEvidence,
    initialValues,
    breakdownItems,
    hasUnarrivedInvoice = false,
  }: PaymentDetailPaneProps,
  ref
) {
  // 折り畳み状態（既定は展開）
  const [isPaymentDetailOpen, setIsPaymentDetailOpen] = useState(true);
  // 合計表の内訳の見せ方（税率別／データ元別）。切替はカードの見出しのタイトルの右に置く（UX-205）
  const [breakdownView, setBreakdownView] = useState<BreakdownView>('tax');

  // 支払情報の初期値（支払回数ごとのデータセットが渡されない場合は既定値）。
  const [initial] = useState(
    () => initialValues ?? createPaymentDetailValues()
  );

  // 支払明細情報の入力項目（支払詳細(その他)と同一）
  // ※ 支払回数は支払詳細(自販機)と同様、タブバーと支払明細情報の間（PaymentDetailWithInvoice 側）へ移動。
  const [paymentDestination, setPaymentDestination] = useState(
    initial.paymentDestination
  );
  // 拡売費支払予定日（YYYY/MM/DD 文字列。DateMonthYearPicker で選択）
  const [paymentScheduleDate, setPaymentScheduleDate] = useState(
    initial.paymentScheduleDate
  );

  // 発生日（YYYY/MM/DD 文字列。DateMonthYearPicker で選択）
  const [occurrenceDate, setOccurrenceDate] = useState(initial.occurrenceDate);

  // 計上年月（YYYY/MM）。直近の有効な会計月をシステムが入れ、手入力はできない
  //（→ 第36回 決定事項6・7）。
  const postingMonth = initial.postingMonth;

  // 拡売費支払予定日の計算値（支払先・計上年月から求めた日）。
  // 計算値から手で変えたときは、入力欄を強調して示す（→ 第36回 決定事項6）。
  const calculatedScheduleDate = calcExpensePaymentScheduleDate(
    paymentDestination,
    postingMonth
  );
  const isScheduleDateEdited =
    !!calculatedScheduleDate && paymentScheduleDate !== calculatedScheduleDate;

  // 支払先を変えたら、拡売費支払予定日を計算し直す（手で変えた日も計算値に戻す）。
  const handleDestinationChange = (value: string) => {
    setPaymentDestination(value);
    setPaymentScheduleDate(calcExpensePaymentScheduleDate(value, postingMonth));
  };

  // 支払回数の切替時に、表示中の回の入力値を親へ受け渡す。
  // ステータス・請求方法・申請情報は参照専用のため、初期値をそのまま返す。
  useImperativeHandle(ref, () => ({
    getValues: () => ({
      paymentDestination,
      paymentScheduleDate,
      occurrenceDate,
      postingMonth,
      status: initial.status,
      billingMethod: initial.billingMethod,
      applicantOffice: initial.applicantOffice,
      applicantDept: initial.applicantDept,
      applicantTerminalOrg: initial.applicantTerminalOrg,
      applicant: initial.applicant,
      applicationDate: initial.applicationDate,
    }),
  }));

  return (
    // 支払明細情報エリア（支払詳細(その他)と同じ折り畳みカード）
    <CollapsibleCard
      title="支払情報"
      open={isPaymentDetailOpen}
      onOpenChange={setIsPaymentDetailOpen}
      // 合計表の内訳の切替（税率別｜データ元別。UI/UX分科会 第3回 決定20・UX-205）
      titleActions={
        breakdownItems && (
          <BreakdownViewToggle
            value={breakdownView}
            onChange={setBreakdownView}
            ariaLabel="支払回の合計の内訳"
          />
        )
      }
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
        {/* 支払情報の項目（計画詳細と同じ5列で2行。Figma #80・UI/UX UX-179）。
            請求方法は支払回数のタブに出しているため、ここには置かない。
            1行目: 支払先 / ステータス / 発生日 / 計上年月 / 拡売費支払予定日
            2行目: 申請日 / 申請事業場 / 申請部署 / 申請末端組織 / 申請者 */}
        <PaymentInfoFields
          className={breakdownItems ? 'mb-3 border-b border-gray-300 pb-3' : ''}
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
                    onChange={handleDestinationChange}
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
                // 発生日（カレンダー付）。選べるのは対象年月内（未来日も可 → 第36回 決定事項9）。
                label: '発生日',
                htmlFor: 'occurrence-date',
                value: (
                  <DateMonthYearPicker
                    id="occurrence-date"
                    value={occurrenceDate}
                    onChange={setOccurrenceDate}
                    min={TARGET_MONTH_FIRST_DAY}
                    max={TARGET_MONTH_LAST_DAY}
                    clearable
                    className="w-full"
                  />
                ),
              },
              // 計上年月（参照表示）。直近の有効な会計月をシステムが入れ、手入力はできない
              // （→ 第36回 決定事項6・7）。
              { label: '計上年月', value: postingMonth },
              {
                // 拡売費支払予定日（カレンダー付）。支払先を入れると計算した日が入り、手で変えられる。
                // 計算した日から変えたときは、変更ハイライトと同じ色（黄背景・オレンジ枠）で示す。
                label: '拡売費支払予定日',
                htmlFor: 'payment-schedule-date',
                required: true,
                value: (
                  <>
                    <DateMonthYearPicker
                      id="payment-schedule-date"
                      value={paymentScheduleDate}
                      onChange={setPaymentScheduleDate}
                      required
                      className={
                        isScheduleDateEdited
                          ? 'w-full border-orange-300 bg-yellow-100'
                          : 'w-full'
                      }
                    />
                    {isScheduleDateEdited && (
                      <span className="sr-only">
                        {`計算した日（${calculatedScheduleDate}）から変更しています`}
                      </span>
                    )}
                  </>
                ),
              },
            ],
            [
              { label: '申請日', value: initial.applicationDate },
              { label: '申請事業場', value: initial.applicantOffice },
              { label: '申請部署', value: initial.applicantDept },
              { label: '申請末端組織', value: initial.applicantTerminalOrg },
              { label: '申請者', value: initial.applicant },
            ],
          ]}
        />

        {/* 5行目: 支払回全体の合計表（Excel「支払情報エリア」B22:K34）。
            追加口計・センターフィ・拡売費計と、3つを足した金額　計を出す。
            （→ 20260710_第16回 決定事項12）。値は明細と同じ分割前で、分割後の自部署負担分は
            支払情報サマリで見せる（→ 20260901_第33回 決定事項15・17）。長い場合は表だけを横スクロールさせる。 */}
        {breakdownItems && (
          <PaymentAmountBreakdownTable
            ariaLabel="支払回の合計"
            view={breakdownView}
            items={breakdownItems}
          />
        )}
      </div>
    </CollapsibleCard>
  );
});
