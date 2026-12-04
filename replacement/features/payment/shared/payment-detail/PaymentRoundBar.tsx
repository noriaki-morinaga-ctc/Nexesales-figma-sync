// 支払詳細の「支払回数」の行（回ごとのタブ・支払回数追加・支払引用追加）。
// 手売り（追加口請求書有・追加口請求書無・商流販売店紐づけなし・見積・見積入力）と自販機で共通（UI/UX UX-113 → 02 §10.4）。
//
// 支払回数はタブで切り替える（UI/UX UX-168。Figma 支払詳細(追加口請求書有) #58＝梶田案）。
// ・タブには「N回目」とステータス、その下に請求方法と支払金額を出す（渡された分だけ）
// ・タブの並びは白い帯で、下の枠（PAYMENT_ROUND_FRAME_CLASS）の上の辺になる。帯は枠の左端から始め、
//   「支払回数」の項目名は出さない（読み上げ用の名前だけ持つ）（UI/UX UX-186。Figma #18）
// ・タブは枠の無い文字で、選んでいる回は文字を濃く太くし、下に黄色の線（shadow-nav-active＝
//   ヘッダーのメニューの選択中と同じ線）を引く（Microsoft Lists のタブの形。UI/UX UX-187。Figma #19）
// ・末尾の点線のボタン「支払回数追加」で回を足す。切替・追加の確認は今までどおり呼び出し側（usePaymentRounds）
// ・回が多いときは折り返さず横にスクロールし、選んだ回のタブを見える位置へ送る

import { useEffect, useRef } from 'react';
import { Plus, Copy } from 'lucide-react';

import { PAYMENT_INFO_TOP_ATTR } from './scrollToPaymentInfo';
import type { InputActivityIgnoreHandlers } from '@/components/ui/use-input-activity';
import type { PaymentRoundSummary } from '@/types/paymentDetail';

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

// タブの形（枠なしの文字。UI/UX UX-187）。選んでいる回は文字を濃く太くし、下端に黄色の線
// （shadow-nav-active＝inset で下へ 0.125rem の brand-gold）を引く。ほかの回は灰色の文字で、乗せると薄い灰色の背景。
const TAB_BASE_CLASS =
  'flex shrink-0 flex-col items-start gap-1 px-3 pt-2 pb-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none focus-visible:ring-inset';
const TAB_ACTIVE_CLASS = 'font-bold text-gray-900 shadow-nav-active';
const TAB_INACTIVE_CLASS = 'font-medium text-gray-600 hover:bg-gray-50';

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
      // 白い帯＝下の枠（PAYMENT_ROUND_FRAME_CLASS）の上の辺。枠と同じ灰色の線で、下の線が枠との境目になる
      className="flex scroll-mt-2 items-stretch gap-x-2 rounded-t-lg border border-card-border bg-white pr-3"
      {...{ [PAYMENT_INFO_TOP_ATTR]: true }}
      {...inputIgnoreHandlers}
    >
      {/* 回ごとのタブ（選ぶと、確認のうえその回の保存内容へ表示を切り替える）。
          項目名「支払回数」は画面に出さず、読み上げ用の名前にだけ持つ（UI/UX UX-186） */}
      <div
        role="tablist"
        aria-label="支払回数"
        className="flex min-w-0 items-stretch overflow-x-auto"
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
              <span className="flex items-center gap-1.5 text-sm">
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
                <span className="flex items-center gap-1 text-xs font-normal whitespace-nowrap text-gray-500">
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
      {/* 支払回数追加（タブの並びの末尾の点線のボタン） */}
      <button
        type="button"
        className="ml-1 inline-flex self-center shrink-0 items-center gap-1 rounded-xl border-2 border-dashed border-blue-300 bg-white px-3 py-1.5 text-sm font-bold text-blue-600 hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none"
        onClick={onAddRound}
      >
        <Plus className="h-4 w-4" aria-hidden="true" />
        支払回数追加
      </button>
      {/* 支払引用追加（支払回数追加の右・間隔は全角1文字分＝1rem） */}
      {onQuotePaymentInfo && (
        <button
          type="button"
          className="btn-toolbar-outline ml-4 shrink-0 self-center"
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
