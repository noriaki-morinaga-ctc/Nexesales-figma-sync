// 支払詳細(引用)画面用：PaymentDetailPane をベースに作成
import { useState } from 'react';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { SingleCombobox } from '@/components/ui/single-combobox';
import { Input } from '@/components/ui/input';
import { TEXT_INPUT_CLASS } from '@/styles/commonStyles';
import { DateMonthYearPicker } from '@/components/ui/date-month-year-picker';
import { MonthYearPicker } from '@/components/ui/month-year-picker';
import { PaymentInfoFields } from '@/features/payment/shared/payment-detail/PaymentInfoFields';
import {
  StatusLabel,
  PAYMENT_STATUS_ICONS,
} from '@/components/shared/common/StatusLabel';

interface PaymentDetailPaneProps {
  // 支払明細情報のステータス（モック。画面ごとに違う）
  status: string;
}

// 支払先の選択肢（支払詳細(その他)と同じ単一選択コンボボックス）
const PAYMENT_DESTINATION_OPTIONS = [
  '1001584:伊藤忠食品株式会社東日本営業本部商品部',
  '1001585:三菱食品株式会社',
  '1001586:加藤産業株式会社',
].map((opt) => ({ value: opt, label: opt }));

// 支払明細情報エリア（支払詳細(引用)）。基本情報とは別ファイルに分離。
export function QuotePaymentDetailPane({ status }: PaymentDetailPaneProps) {
  // 折り畳み状態（既定は展開）
  const [isPaymentDetailOpen, setIsPaymentDetailOpen] = useState(true);

  // 支払明細情報の入力項目（支払詳細(その他)と同一）
  // ※ 支払回数は支払詳細(自販機)と同様、支払明細情報の上（画面の page 側）へ移動。
  const [paymentDestination, setPaymentDestination] = useState(
    '1001584:伊藤忠食品株式会社東日本営業本部商品部'
  );
  const [note, setNote] = useState('');

  // 拡売費支払予定日（YYYY/MM/DD 文字列。DateMonthYearPicker で選択）
  const [paymentScheduleDate, setPaymentScheduleDate] = useState('2024/10/31');

  // 発生日（YYYY/MM/DD 文字列。DateMonthYearPicker で選択）
  const [occurrenceDate, setOccurrenceDate] = useState('2024/08/31');

  // 計上年月（YYYY/MM 文字列。基本情報から移動・MonthYearPicker で選択）
  const [postingMonth, setPostingMonth] = useState('2025/10');

  return (
    // 支払明細情報エリア（支払詳細(その他)と同じ折り畳みカード）
    <CollapsibleCard
      title="支払明細情報"
      open={isPaymentDetailOpen}
      onOpenChange={setIsPaymentDetailOpen}
    >
      <div className="p-4">
        {/* 支払情報の項目（計画詳細と同じ5列。支払詳細と同じ並び。
            Figma 支払詳細(追加口請求書有) #80・UI/UX UX-179）。
            1行目: 支払先 / ステータス / 発生日 / 計上年月 / 拡売費支払予定日
            2行目: 備考（行いっぱい） */}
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
                    placeholder="コード または 名称で検索..."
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
              {
                label: '備考',
                htmlFor: 'note',
                fullWidth: true,
                value: (
                  <Input
                    id="note"
                    className={`${TEXT_INPUT_CLASS} w-full text-gray-900`}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                ),
              },
            ],
          ]}
        />
      </div>
    </CollapsibleCard>
  );
}
