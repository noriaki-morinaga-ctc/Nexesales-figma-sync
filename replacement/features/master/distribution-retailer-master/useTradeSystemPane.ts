// 商流販売店関連マスタ：取引制度区分設定ペイン（右ペイン。ボタン名「取引制度・閾値設定」）の状態と処理。
// 2026-11-29（範囲 A）に page.tsx から移した。期間のチェック・組み立て（utilsTradeSystemPeriods）は呼ぶだけ

import { useCallback, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import { masterMessage } from '@/utils/common/masterMessages';
import type {
  MasterState,
  MonthRange,
  PlanUnit,
  TradeSystemPeriodDraft,
} from './distributionRetailer.types';
import { OPERATION_MONTH } from './constants';
import {
  periodsFromDrafts,
  resolvePeriodDrafts,
  toPeriodDrafts,
  validatePeriodDrafts,
} from './utilsTradeSystemPeriods';

// 入力行が同じか（取引制度区分の設定ペインの未保存の入力の判定）
const isSamePeriodRows = (
  a: TradeSystemPeriodDraft[],
  b: TradeSystemPeriodDraft[]
): boolean => JSON.stringify(a) === JSON.stringify(b);

interface UseTradeSystemPaneParams {
  setMaster: Dispatch<SetStateAction<MasterState>>;
  /** 計画単位ビューで表示している計画単位 */
  planUnit: PlanUnit | undefined;
  /** その計画単位の計画期間 */
  unitRange: MonthRange | null;
}

export function useTradeSystemPane({
  setMaster,
  planUnit,
  unitRange,
}: UseTradeSystemPaneParams) {
  const [isTradeSystemPaneOpen, setIsTradeSystemPaneOpen] = useState(false);
  const [periodRows, setPeriodRows] = useState<TradeSystemPeriodDraft[]>([]);
  const [periodBaseline, setPeriodBaseline] = useState<
    TradeSystemPeriodDraft[]
  >([]);
  const [periodErrors, setPeriodErrors] = useState<string[]>([]);

  const resolvedPeriodRows = useMemo(
    () => resolvePeriodDrafts(periodRows).rows,
    [periodRows]
  );
  // ペインを開いている間は、入力中の内容を月別バーに出す
  const previewPeriods = useMemo(
    () =>
      isTradeSystemPaneOpen ? periodsFromDrafts(resolvedPeriodRows) : null,
    [isTradeSystemPaneOpen, resolvedPeriodRows]
  );
  const handleOpenTradeSystemPane = () => {
    if (!planUnit) return;
    const rows = toPeriodDrafts(planUnit.tradeSystemPeriods);
    setPeriodRows(rows);
    setPeriodBaseline(rows);
    setPeriodErrors([]);
    setIsTradeSystemPaneOpen(true);
  };
  const closeTradeSystemPane = useCallback(() => {
    setIsTradeSystemPaneOpen(false);
    setPeriodErrors([]);
  }, []);
  // 保存：チェック → 計画単位の取引制度区分を差し替える（構成する商流販売店すべてに効く）
  const handleTradeSystemSubmit = () => {
    if (!planUnit) return;
    const messages = validatePeriodDrafts(
      resolvedPeriodRows,
      planUnit.tradeSystemPeriods,
      unitRange,
      OPERATION_MONTH
    );
    if (messages.length > 0) {
      setPeriodErrors(messages);
      return;
    }
    const tradeSystemPeriods = periodsFromDrafts(resolvedPeriodRows);
    setMaster((current) => ({
      ...current,
      planUnits: current.planUnits.map((unit) =>
        unit.code === planUnit.code ? { ...unit, tradeSystemPeriods } : unit
      ),
    }));
    // MSG-S-005「{0}を更新しました。」（{0}＝取引制度区分・閾値。B14）
    toast.success(masterMessage('MSG-S-005', '取引制度区分・閾値'));
    closeTradeSystemPane();
  };

  return {
    isTradeSystemPaneOpen,
    periodRows,
    setPeriodRows,
    isPeriodDirty: !isSamePeriodRows(periodRows, periodBaseline),
    periodErrors,
    previewPeriods,
    handleOpenTradeSystemPane,
    closeTradeSystemPane,
    handleTradeSystemSubmit,
  };
}
