// 商流販売店関連マスタ：取引制度区分の月別バー（計画単位ビュー）。
// ・MonthBarNavigator（年月送り・基準月へ）と MonthBarLegend（凡例）はカードの見出しの行に置く（カードを畳んでも残る）
// ・MonthBar（本文）は 24 か月を 4 段（年・月・取引制度区分の帯・数字）で出す。年は先頭の月と 1 月の、月のすぐ上に出す
// ・帯は同じ状態が続く月を 1 つにまとめ（月の境目の線を引かない）、中に区分名・「未設定」・「計画期間の外」を文字で出す
//   （色だけに頼らない）。帯に入らないときは末尾を「…」で省略する。月にマウスを重ねると全部の名前が出る
// ・表示基準月の月は、月の列全体（年・月・帯・数字）を囲む外側の枠 1 つで示し、月の文字と数字を青の太字にする。
//   キーボードでフォーカスしたときだけ、その月に外側の枠を出す（表示基準月の月は表示基準月の枠だけ。枠を重ねない）
// ・月をクリックすると表示基準月がその月になる
// 画面ごとの部品：月を選ぶ共通部品（MonthStripPicker）は対象年月を選ぶ用途で、区分・件数を並べる表示には使えない

import { useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { MonthBarCell } from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import {
  MONTH_BAR_COUNT_NOTE,
  MONTH_BAR_STATE_CLASS,
} from '@/features/master/distribution-retailer-master/constants';
import {
  buildMonthBarSegments,
  monthBarStateLabel,
} from '@/features/master/distribution-retailer-master/utilsMonthBar';
import { formatMonthLong } from '@/features/master/distribution-retailer-master/utilsMonthRanges';

// 24 か月の列（等分）と 4 段（年・月・帯・数字）
const BAR_GRID_CLASS =
  'grid grid-cols-[repeat(24,minmax(0,1fr))] grid-rows-[auto_auto_1.75rem_auto]';
// 年月送りの記号だけのボタン（名前はマウスを重ねたときと読み上げ）
const NAV_ICON_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded p-1 text-brand-blue transition-colors hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500';
// 凡例の色見本
const LEGEND_SWATCH_CLASS = 'inline-block h-4 w-4 rounded-sm';

interface NavButtonProps {
  label: string;
  onClick: () => void;
  /** 記号のアイコン */
  children: ReactNode;
}

function NavButton({ label, onClick, children }: NavButtonProps) {
  return (
    <button
      type="button"
      className={NAV_ICON_BUTTON_CLASS}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

interface MonthBarNavigatorProps {
  /** 表示している期間の先頭と末尾の月（YYYY/MM） */
  firstMonth: string;
  lastMonth: string;
  /** 表示する期間を動かす（月数。前年＝-12、前月＝-1、翌月＝1、翌年＝12） */
  onShift: (delta: number) => void;
  /** 表示基準月の 5 か月前からの 24 か月に戻す */
  onShowBaseMonth: () => void;
}

/** 年月送り（«‹ 表示期間 ›»）と「基準月へ」。カードの見出しの行の左（表示の切替） */
export function MonthBarNavigator({
  firstMonth,
  lastMonth,
  onShift,
  onShowBaseMonth,
}: MonthBarNavigatorProps) {
  return (
    <div className="flex items-center gap-2">
      <div
        className="flex items-center gap-0.5 rounded-md border border-gray-300 bg-white px-1"
        role="group"
        aria-label="月別バーの表示期間"
      >
        <NavButton label="前年" onClick={() => onShift(-12)}>
          <ChevronsLeft className="h-4 w-4" aria-hidden="true" />
        </NavButton>
        <NavButton label="前月" onClick={() => onShift(-1)}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </NavButton>
        <span className="px-1 text-sm whitespace-nowrap text-gray-700 tabular-nums">
          {firstMonth}〜{lastMonth}
        </span>
        <NavButton label="翌月" onClick={() => onShift(1)}>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </NavButton>
        <NavButton label="翌年" onClick={() => onShift(12)}>
          <ChevronsRight className="h-4 w-4" aria-hidden="true" />
        </NavButton>
      </div>
      <button
        type="button"
        className="btn-toolbar-outline"
        onClick={onShowBaseMonth}
      >
        基準月へ
      </button>
    </div>
  );
}

/** 凡例（「未設定」の色見本と、下の数字の説明）。区分名・計画期間の外は帯の中に文字で出すため凡例に置かない */
export function MonthBarLegend() {
  return (
    <ul className="flex items-center gap-x-3 text-xs whitespace-nowrap text-gray-700">
      <li className="flex items-center gap-1">
        <span
          className={`${LEGEND_SWATCH_CLASS} ${MONTH_BAR_STATE_CLASS.unset}`}
          aria-hidden="true"
        />
        {monthBarStateLabel('unset')}
      </li>
      <li>{MONTH_BAR_COUNT_NOTE}</li>
    </ul>
  );
}

interface MonthBarProps {
  cells: MonthBarCell[];
  /** 月をクリックした（表示基準月をその月にする） */
  onSelectMonth: (month: string) => void;
}

/** 月別バーの本文（年・月・取引制度区分の帯・数字の 4 段） */
export function MonthBar({ cells, onSelectMonth }: MonthBarProps) {
  const segments = useMemo(() => buildMonthBarSegments(cells), [cells]);

  return (
    <div
      className={BAR_GRID_CLASS}
      role="group"
      aria-label="取引制度区分の月別バー"
      data-testid="month-bar"
    >
      {/* 帯（3 段目）。同じ状態の月を 1 つにまとめる。位置は月の列の番号から決める（計算した値のため style で渡す） */}
      {segments.map((segment) => (
        <div
          key={`${segment.startIndex}-${segment.state}`}
          className={`row-start-3 flex min-w-0 items-center justify-center overflow-hidden border-x border-white px-1 text-xs font-bold ${MONTH_BAR_STATE_CLASS[segment.state]}`}
          style={{
            gridColumn: `${segment.startIndex + 1} / span ${segment.length}`,
          }}
          data-state={segment.state}
          aria-hidden="true"
        >
          <span className="truncate">{segment.label}</span>
        </div>
      ))}
      {/* 月ごとのボタン（4 段をまたぐ。押せる範囲は月ごと）。帯の上に重ね、帯の部分は透かす */}
      {cells.map((cell, i) => {
        const [year, monthOfYear] = cell.month.split('/').map(Number);
        const description = `${formatMonthLong(cell.month)}：${monthBarStateLabel(cell.state)}（計画期間内の商流販売店 ${cell.activeCount}件）`;
        return (
          <button
            key={cell.month}
            type="button"
            className={`relative row-span-4 row-start-1 grid min-w-0 cursor-pointer grid-rows-subgrid rounded text-center focus:outline-none ${
              cell.isBaseMonth
                ? 'ring-2 ring-blue-900'
                : 'focus-visible:ring-2 focus-visible:ring-blue-500'
            }`}
            style={{ gridColumn: i + 1 }}
            title={`${description}。クリックで表示基準月にします`}
            aria-label={description}
            aria-current={cell.isBaseMonth ? 'true' : undefined}
            data-month={cell.month}
            data-state={cell.state}
            onClick={() => onSelectMonth(cell.month)}
          >
            {/* 年は、先頭の月と 1 月にだけ出す（右へはみ出してよい） */}
            <span className="block h-4 overflow-visible pl-0.5 text-left text-xs font-bold whitespace-nowrap text-gray-700">
              {i === 0 || monthOfYear === 1 ? `${year}年` : ''}
            </span>
            <span
              className={`block text-xs ${cell.isBaseMonth ? 'font-bold text-blue-800' : 'text-gray-700'}`}
            >
              {monthOfYear}月
            </span>
            {/* 帯の段は透かす（帯は下に別に描く） */}
            <span className="block" aria-hidden="true" />
            <span
              className={`block text-xs ${cell.isBaseMonth ? 'font-bold text-blue-800' : 'text-gray-600'}`}
            >
              {cell.activeCount}
            </span>
          </button>
        );
      })}
    </div>
  );
}
