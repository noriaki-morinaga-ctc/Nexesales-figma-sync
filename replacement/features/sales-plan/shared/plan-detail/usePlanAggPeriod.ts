// 販売計画(集計)の期間の切替［n月｜累計｜年間］の状態と、累計の期間（開始月〜終了月）。
// 累計の期間の初期値は 1月〜対象月で、対象月を変えたら 1月〜新しい対象月に戻す
// （UI/UX分科会 追加回 決定3・4、UI/UX UX-237。計画詳細の手売り・自販機で共通）。
// 戻り値は期間の切替 PlanAggPeriodSwitch の props と同じ名前にし、そのまま渡せるようにする。
import { useState } from 'react';

import type {
  CumulativeRange,
  PeriodAmounts,
} from '@/utils/sales-plan/common/aggregationCalc';

export function usePlanAggPeriod(targetMonth: number) {
  // 期間（n月＝monthly／累計＝cumulative／年間＝yearly。PlanAggPeriod と同じ）
  const [period, setPeriod] = useState<keyof PeriodAmounts>('monthly');
  const [range, setRange] = useState<CumulativeRange>({
    start: 1,
    end: targetMonth,
  });
  // 対象月が変わったら描画中に初期値へ戻す（useEffect で戻すと古い期間で一度描画されるため）
  const [prevTargetMonth, setPrevTargetMonth] = useState(targetMonth);
  if (prevTargetMonth !== targetMonth) {
    setPrevTargetMonth(targetMonth);
    setRange({ start: 1, end: targetMonth });
  }
  return {
    period,
    onPeriodChange: setPeriod,
    cumulativeRange: range,
    onCumulativeRangeChange: setRange,
  };
}
