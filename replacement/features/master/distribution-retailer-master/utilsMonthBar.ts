// 商流販売店関連マスタ：取引制度区分の月別バーの帯（同じ状態が続く月を 1 つにまとめる。React に依存しない）。
// 範囲 A の修正（2026-11-29。T-053）で足した

import type { MonthBarCell } from './distributionRetailer.types';
import {
  MONTH_BAR_OUTSIDE_LABEL,
  TRADE_SYSTEM_UNSET_LABEL,
  tradeSystemName,
} from './constants';

/** 月別バーの帯 1 つ（左から startIndex 番目の月から length か月） */
export interface MonthBarSegment {
  state: MonthBarCell['state'];
  startIndex: number;
  length: number;
  /** 帯の中に出す文字（区分名／未設定／計画期間の外） */
  label: string;
}

/** 月の状態の名前（帯の文字・マウスを重ねたときの説明に使う） */
export const monthBarStateLabel = (state: MonthBarCell['state']): string => {
  if (state === 'outside') return MONTH_BAR_OUTSIDE_LABEL;
  if (state === 'unset') return TRADE_SYSTEM_UNSET_LABEL;
  return tradeSystemName(state);
};

/**
 * 月ごとの状態を左から見て、同じ状態が続く月を 1 つの帯にまとめる。
 * 取引制度区分が同じなら、期間の行が分かれていても（閾値だけ違うなど）1 つの帯にする
 */
export const buildMonthBarSegments = (
  cells: Pick<MonthBarCell, 'state'>[]
): MonthBarSegment[] =>
  cells.reduce<MonthBarSegment[]>((segments, cell, index) => {
    const last = segments[segments.length - 1];
    if (last && last.state === cell.state) {
      last.length += 1;
      return segments;
    }
    segments.push({
      state: cell.state,
      startIndex: index,
      length: 1,
      label: monthBarStateLabel(cell.state),
    });
    return segments;
  }, []);
