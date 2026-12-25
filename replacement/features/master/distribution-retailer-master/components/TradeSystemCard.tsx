// 商流販売店関連マスタ：計画単位ビューの取引制度区分カード（月別バー）。
// ・見出しの行：左＝年月送り・基準月へ（表示の切替）、右＝凡例と「取引制度・閾値設定」（更新）。カードを畳んでも残る（→ 02 §6）
// ・本文：取引制度・閾値設定ペインで入力中のときの案内と、月別バー（年・月・帯・数字）
// PlanUnitView.tsx の行数を上限に収めるため、2026-11-29（範囲 A・T-053）に分けた

import { Settings2 } from 'lucide-react';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import type { MonthBarCell } from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import { TRADE_SYSTEM_SETTING_LABEL } from '@/features/master/distribution-retailer-master/constants';
import { MonthBar, MonthBarLegend, MonthBarNavigator } from './MonthBar';

interface TradeSystemCardProps {
  cells: MonthBarCell[];
  /** 取引制度・閾値設定ペインで入力中の内容を出しているか */
  isPreviewing: boolean;
  canEdit: boolean;
  onOpenTradeSystemPane: () => void;
  /** 表示する期間を動かす（月数） */
  onShift: (delta: number) => void;
  onShowBaseMonth: () => void;
  /** 月をクリックした（表示基準月をその月にする） */
  onSelectMonth: (month: string) => void;
}

export function TradeSystemCard({
  cells,
  isPreviewing,
  canEdit,
  onOpenTradeSystemPane,
  onShift,
  onShowBaseMonth,
  onSelectMonth,
}: TradeSystemCardProps) {
  return (
    <CollapsibleCard
      title="取引制度区分"
      className="shrink-0"
      titleActions={
        <MonthBarNavigator
          firstMonth={cells[0]?.month ?? ''}
          lastMonth={cells[cells.length - 1]?.month ?? ''}
          onShift={onShift}
          onShowBaseMonth={onShowBaseMonth}
        />
      }
      headerActions={
        <>
          <MonthBarLegend />
          <button
            type="button"
            className="btn-toolbar-outline"
            disabled={!canEdit}
            onClick={onOpenTradeSystemPane}
          >
            <Settings2 className="h-4 w-4" aria-hidden="true" />
            {TRADE_SYSTEM_SETTING_LABEL}
          </button>
        </>
      }
    >
      <div className="px-4 py-2">
        {isPreviewing && (
          <p className="mb-1 text-xs text-gray-600">
            右ペインで入力中の内容を表示しています（保存するまで確定しません）。
          </p>
        )}
        <MonthBar cells={cells} onSelectMonth={onSelectMonth} />
      </div>
    </CollapsibleCard>
  );
}
