// 支払詳細の「支払回数」の行（回ごとのタブ・支払回数追加・支払引用追加）。
// 手売り（追加口請求書有・追加口請求書無・商流販売店紐づけなし・見積・見積入力）と自販機で共通（UI/UX UX-113 → 02 §10.4）。
// 「支払回数」の項目名は、下の支払情報カードの項目名（支払先）と縦にそろえる（px-4＝カードの本文の余白。
// 項目名の幅は支払情報の1列目と同じ PAYMENT_INFO_FIRST_LABEL_WIDTH_CLASS → PaymentInfoFields・UI/UX UX-179）。
//
// 支払回数はタブで切り替える（UI/UX UX-168。Figma 支払詳細(追加口請求書有) #58＝梶田案）。
// ・タブには「N回目」とステータス、その下に請求方法と支払金額を出す（渡された分だけ）
// ・選んでいる回のタブは、下の枠（PAYMENT_ROUND_FRAME_CLASS）とつながる形にする
// ・末尾の点線のタブ「支払回数追加」で回を足す。切替・追加の確認は今までどおり呼び出し側（usePaymentRounds）
// ・回が多いときは折り返さず横にスクロールし（折り返すと選んだタブが枠から離れるため）、選んだ回のタブを見える位置へ送る

import { useEffect, useRef } from 'react';
import { Plus, Copy } from 'lucide-react';
import { FORM_LABEL_CLASS } from '@/styles/commonStyles';

import { PAYMENT_INFO_TOP_ATTR } from './scrollToPaymentInfo';
import type { InputActivityIgnoreHandlers } from '@/components/ui/use-input-activity';
import type { PaymentRoundSummary } from '@/types/paymentDetail';
import { PAYMENT_INFO_FIRST_LABEL_WIDTH_CLASS } from './PaymentInfoFields';

interface PaymentRoundBarProps {
  // 支払回数の選択肢
  roundOptions: string[];
  // 選択中の支払回数
  invoiceCount: string;
  // 回を選ぶ（確認のうえ表示を切り替える）
  onSelectRound: (round: string) => void;
  // 支払回数追加
  onAddRound: () => void;
  // 支払引用追加（支払引用追加ペインを開く）。渡さない画面（見積など）はボタンを出さない
  onQuotePaymentInfo?: () => void;
  // 画面の入力の見張り（ui/use-input-activity）で、支払回数の選択を入力として数えないための印
  inputIgnoreHandlers?: InputActivityIgnoreHandlers;
  // 回ごとのタブに出す要約（キーは支払回数）
  roundSummaries?: Record<string, PaymentRoundSummary>;
}

// ステータスの印の色（未申請＝緑・〜待ち＝青・差戻し＝赤・それ以外〔承認・検印済・支払無し等〕＝灰）
const statusChipClass = (status: string): string => {
  if (/差戻し/.test(status)) return 'border-red-300 bg-red-50 text-red-700';
  if (/待ち/.test(status)) return 'border-blue-300 bg-blue-50 text-blue-700';
  if (status === '未申請') return 'border-green-300 bg-green-50 text-green-700';
  return 'border-gray-300 bg-gray-100 text-gray-700';
};

// タブの形。タブの並びは下の枠の上の線に 0.125rem 重ね（-mb-0.5）、選んでいる回のタブは
// 枠と同じ青・背景で線を覆ってつなげる。ほかのタブは mb-0.5 で浮かせ、枠の線を見せる。
const TAB_BASE_CLASS =
  'flex shrink-0 flex-col items-start gap-1 rounded-t-xl border-2 border-b-0 px-3 pt-1.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none focus-visible:ring-inset';
const TAB_ACTIVE_CLASS = 'border-blue-600 bg-blue-50 pb-2.5 text-gray-900';
const TAB_INACTIVE_CLASS =
  'mb-0.5 border-gray-300 bg-gray-50 pb-2 text-gray-700 hover:border-blue-300';

export function PaymentRoundBar({
  roundOptions,
  invoiceCount,
  onSelectRound,
  onAddRound,
  onQuotePaymentInfo,
  inputIgnoreHandlers,
  roundSummaries,
}: PaymentRoundBarProps) {
  // 選んでいる回のタブを、横スクロールの見える位置へ送る（回の切替・追加のとき）
  const activeTabRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activeTabRef.current?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    });
  }, [invoiceCount, roundOptions.length]);
  return (
    <div
      // scroll-mt-2：引用の後に画面の上へ送るとき（scrollToPaymentInfo）、上端に少し余白を残す
      // pl-7.5：項目名を、下の枠（p-3＋線）の中のカードの「支払先」と縦にそろえる
      className="flex scroll-mt-2 items-end gap-x-2 pt-2 pr-4 pl-7.5"
      {...{ [PAYMENT_INFO_TOP_ATTR]: true }}
      {...inputIgnoreHandlers}
    >
      <span
        id="invoice-count-label"
        className={`${FORM_LABEL_CLASS} mb-3 ${PAYMENT_INFO_FIRST_LABEL_WIDTH_CLASS} shrink-0 text-right whitespace-nowrap`}
      >
        支払回数
      </span>
      {/* 回ごとのタブ（選ぶと、確認のうえその回の保存内容へ表示を切り替える） */}
      <div
        role="tablist"
        aria-labelledby="invoice-count-label"
        className="relative z-10 -mb-0.5 flex min-w-0 items-end gap-1 overflow-x-auto"
      >
        {roundOptions.map((round) => {
          const isActive = round === invoiceCount;
          const summary = roundSummaries?.[round];
          const hasSecondLine =
            !!summary?.billingMethods?.length ||
            summary?.payTotal !== undefined;
          return (
            <button
              key={round}
              type="button"
              role="tab"
              aria-selected={isActive}
              ref={isActive ? activeTabRef : undefined}
              className={`${TAB_BASE_CLASS} ${isActive ? TAB_ACTIVE_CLASS : TAB_INACTIVE_CLASS}`}
              onClick={() => onSelectRound(round)}
            >
              <span className="flex items-center gap-1.5 text-sm font-bold">
                {round}回目
                {summary?.status && (
                  <span
                    className={`rounded-full border px-2 text-xs font-bold whitespace-nowrap ${statusChipClass(summary.status)}`}
                  >
                    {summary.status}
                  </span>
                )}
              </span>
              {hasSecondLine && (
                <span className="flex items-center gap-1 text-xs whitespace-nowrap text-gray-500">
                  {summary?.billingMethods?.map((method) => (
                    <span
                      key={method}
                      className="rounded border border-gray-300 bg-white px-1.5 text-gray-700"
                    >
                      {method}
                    </span>
                  ))}
                  {summary?.payTotal !== undefined && (
                    <span className="ml-1 font-bold text-gray-900 tabular-nums">
                      ¥{Math.round(summary.payTotal).toLocaleString()}
                    </span>
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {/* 支払回数追加（タブの並びの末尾の点線のタブ） */}
      <button
        type="button"
        className="mb-2 ml-1 inline-flex shrink-0 items-center gap-1 rounded-xl border-2 border-dashed border-blue-300 bg-white px-3 py-1.5 text-sm font-bold text-blue-600 hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none"
        onClick={onAddRound}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        支払回数追加
      </button>
      {/* 支払引用追加（支払回数追加の右・間隔は全角1文字分＝1rem） */}
      {onQuotePaymentInfo && (
        <button
          type="button"
          className="btn-toolbar-outline mb-2 ml-4 shrink-0"
          onClick={onQuotePaymentInfo}
          aria-label="支払引用追加"
        >
          <Copy className="h-4 w-4" />
          支払引用追加
        </button>
      )}
    </div>
  );
}
