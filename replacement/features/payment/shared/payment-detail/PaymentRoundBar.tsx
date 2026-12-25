// 支払詳細の「支払回数」の行（回ごとのタブ・支払回数追加・支払回数追加（引用））。
// 手売り（追加口請求書有・追加口請求書無・商流販売店紐づけなし）と自販機で共通（UI/UX UX-113 → 02 §10.4）。
//
// 支払回数はタブで切り替える（UI/UX UX-168。Figma 支払詳細(追加口請求書有) #58＝梶田案）。
// ・タブには「N回目」とステータス、その下に請求方法と支払金額を出す（渡された分だけ）
// ・未着の請求書がある回は、ステータスの右にオレンジの「未着」のバッジを出す（無い回は出さない。
//   未着のある回をタブで見分けられるように。UI/UX分科会 20261210 追加回 決定事項1・UI/UX UX-233）
// ・タブの並びの下の線が、下の枠（PAYMENT_ROUND_FRAME_CLASS）の上の辺になる。並びは枠の左端から始め、
//   「支払回数」の項目名は出さない（読み上げ用の名前だけ持つ）（UI/UX UX-186。Figma #18）
// ・選んでいる回のタブは、下の枠と同じ細い薄い青の線・ごく薄い青の背景で囲み（下の辺なし）、タブから下の枠までを
//   ひと続きに囲む。タブの上端に青の線を引き、文字を濃く太くする。ほかの回は枠の無い灰色の文字
//   （梶田案の囲みを残して線・背景を薄くした。UI/UX分科会 第3回 決定2・UI/UX UX-194）
// ・末尾の点線のボタン「支払回数追加」で回を足す。切替・追加の確認は今までどおり呼び出し側（usePaymentRounds）
// ・支払情報を引用して回を足す「支払回数追加（引用）」は、「支払回数追加」のすぐ右に並べる。どちらも1クリックで回を足す
//   （離れていると同じく回を足すボタンだと分からないため。UI/UX分科会 20261210 追加回 決定事項11〜13・UI/UX UX-232）
// ・回が多いときは折り返さず横にスクロールし、選んだ回のタブを見える位置へ送る
// ・画面を開いた後に増えた回（支払回数追加・支払回数追加（引用））のタブは、左から現れる動きで出す
//   （いきなり増えて戸惑わないように。UI/UX分科会 第3回 決定3・UI/UX UX-195）

import { useEffect, useRef, useState } from 'react';
import { Plus, Copy } from 'lucide-react';

import { PAYMENT_INFO_TOP_ATTR } from './scrollToPaymentInfo';
import { UnarrivedBadge } from './UnarrivedBadge';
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
  // 支払回数追加（引用）（引用元を選ぶ下ペインを開く）。渡さないときはボタンを出さない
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

// タブの形（UI/UX分科会 第3回 決定2・UI/UX UX-194）。選んでいる回は下の枠（PAYMENT_ROUND_FRAME_CLASS）と同じ線・背景で
// 上と左右を囲み（下の辺なし＝下の枠とつながる）、上端に青の線（border-t-2）を引いて文字を濃く太くする。
// ほかの回は枠の無い灰色の文字で、下の辺（枠の上の辺）だけを引く（上と左右は透明の線にして、選んだときと文字の位置をそろえる）。乗せると薄い白の背景。
const TAB_BASE_CLASS =
  'flex shrink-0 flex-col items-start gap-1 px-3 pt-2 pb-2.5 text-left transition-colors focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none focus-visible:ring-inset';
const TAB_ACTIVE_CLASS =
  'rounded-t-lg border border-b-0 border-blue-300 border-t-2 border-t-brand-blue bg-blue-50/50 font-bold text-gray-900';
// 増えた回のタブの現れ方（左から滑り込む。tw-animate-css。動きを減らす設定の人には動かさない）
const TAB_ADDED_CLASS =
  'animate-in fade-in slide-in-from-left-8 duration-500 motion-reduce:animate-none';
const TAB_INACTIVE_CLASS =
  'border border-transparent border-t-2 border-b-blue-300 font-medium text-gray-600 hover:bg-white/60';
// タブの並びの残り（支払回数追加・支払回数追加（引用）の行）。下の辺が枠の上の辺になる。
// 余りの幅へ伸ばすが、ボタンの幅より縮めない（grow・shrink-0）。回が増えて幅が足りないときはタブの並びの側が
// 縮んで横にスクロールし、ボタンが画面の右へ押し出されて見切れないようにする
const BAR_REST_CLASS =
  'flex grow shrink-0 items-center gap-x-2 border-b border-blue-300 pr-3';

export function PaymentRoundBar({
  roundOptions,
  invoiceCount,
  onSelectRound,
  onAddRound,
  onQuotePaymentInfo,
  inputIgnoreHandlers,
  roundSummaries,
}: PaymentRoundBarProps) {
  // 画面を開いたときにあった回（これ以外の回のタブは、増えた回として現れる動きを付ける）
  const [initialRounds] = useState(() => new Set(roundOptions));
  // 選んでいる回のタブを、横スクロールの見える位置へ送る（回の切替・追加のとき）
  const activeTabRef = useRef<HTMLButtonElement>(null);
  const tabListRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = tabListRef.current;
    const tab = activeTabRef.current;
    if (!list || !tab) return;
    // タブの並びの横スクロールだけを動かす（scrollIntoView は外側のページまで動かすため使わない）。
    // 位置は offsetLeft（並びの中の本来の位置）で測り、増えた回のタブが滑り込む動き（transform）の途中でもずれないようにする
    const left = tab.offsetLeft;
    const right = left + tab.offsetWidth;
    if (left < list.scrollLeft) list.scrollLeft = left;
    else if (right > list.scrollLeft + list.clientWidth)
      list.scrollLeft = right - list.clientWidth;
  }, [invoiceCount, roundOptions.length]);
  return (
    <div
      // scroll-mt-2：引用の後に画面の上へ送るとき（scrollToPaymentInfo）、上端に少し余白を残す
      // タブと残りの行の下の辺が、下の枠（PAYMENT_ROUND_FRAME_CLASS）の上の辺になる（選んでいるタブの下だけ線が無い）
      className="flex scroll-mt-2 items-stretch"
      {...{ [PAYMENT_INFO_TOP_ATTR]: true }}
      {...inputIgnoreHandlers}
    >
      {/* 回ごとのタブ（選ぶと、確認のうえその回の保存内容へ表示を切り替える）。
          項目名「支払回数」は画面に出さず、読み上げ用の名前にだけ持つ（UI/UX UX-186） */}
      <div
        ref={tabListRef}
        role="tablist"
        aria-label="支払回数"
        // relative：タブの offsetLeft を並びの左端から測るため
        className="relative flex min-w-0 items-stretch overflow-x-auto"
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
              className={`${TAB_BASE_CLASS} ${isActive ? TAB_ACTIVE_CLASS : TAB_INACTIVE_CLASS} ${initialRounds.has(round) ? '' : TAB_ADDED_CLASS}`}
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
                {summary?.hasUnarrivedInvoice && <UnarrivedBadge />}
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
      <div className={BAR_REST_CLASS}>
        {/* 支払回数追加（タブの並びの末尾の点線のボタン） */}
        <button
          type="button"
          className="ml-1 inline-flex self-center shrink-0 items-center gap-1 rounded-xl border-2 border-dashed border-blue-300 bg-white px-3 py-1.5 text-sm font-bold text-brand-blue hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:outline-none"
          onClick={onAddRound}
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          支払回数追加
        </button>
        {/* 支払回数追加（引用）（支払回数追加のすぐ右。間は並びの間隔 gap-x-2） */}
        {onQuotePaymentInfo && (
          <button
            type="button"
            className="btn-toolbar-outline shrink-0 self-center"
            onClick={onQuotePaymentInfo}
            aria-label="支払回数追加（引用）"
          >
            <Copy className="h-4 w-4" />
            支払回数追加（引用）
          </button>
        )}
      </div>
    </div>
  );
}
