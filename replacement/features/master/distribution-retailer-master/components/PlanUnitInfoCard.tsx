// 商流販売店関連マスタ：計画単位ビューの計画単位カード（計画単位コード・キー・件数・計画期間を 1 行で。入りきらないときは折り返す）。
// 表示基準月・全期間表示は本文の 1 行目（ViewSwitchBar）へ移した（T-052）。
// PlanUnitView.tsx の行数を減らすため、2026-11-29（範囲 A）に PlanUnitView.tsx から分けた（中身は変えていない）

import type { ReactNode } from 'react';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { FORM_LABEL_CLASS, FORM_VALUE_CLASS } from '@/styles/commonStyles';
import type {
  BranchNumber,
  DistributionRetailer,
  MonthRange,
  PlanUnit,
} from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import { branchNumberNameOf } from '@/features/master/distribution-retailer-master/utils';
import {
  DEPARTMENT_OPTIONS,
  RETAILER_OPTIONS,
  TERTIARY_COMPANY_OPTIONS,
  nameOf,
} from '@/features/master/distribution-retailer-master/masterOptions';
import {
  formatMonthRange,
  isMonthInRange,
} from '@/features/master/distribution-retailer-master/utilsMonthRanges';
import { planPeriodOf } from '@/features/master/distribution-retailer-master/utilsPlanUnit';

interface InfoItemProps {
  label: string;
  children: ReactNode;
}

/** 見出しの 1 項目（項目名と値） */
function InfoItem({ label, children }: InfoItemProps) {
  return (
    <div className="flex items-center gap-2">
      <span className={`${FORM_LABEL_CLASS} whitespace-nowrap`}>{label}</span>
      <span className={`${FORM_VALUE_CLASS} whitespace-nowrap`}>
        {children}
      </span>
    </div>
  );
}

interface PlanUnitInfoCardProps {
  planUnit: PlanUnit;
  /** 計画単位を構成する商流販売店（計画期間の外のものも含む） */
  members: DistributionRetailer[];
  branchNumbers: BranchNumber[];
  /** 計画単位の計画期間 */
  unitRange: MonthRange | null;
  baseMonth: string;
}

export function PlanUnitInfoCard({
  planUnit,
  members,
  branchNumbers,
  unitRange,
  baseMonth,
}: PlanUnitInfoCardProps) {
  const activeCount = members.filter((member) =>
    isMonthInRange(baseMonth, planPeriodOf(member))
  ).length;
  const hasDifferentPeriods =
    new Set(members.map((m) => `${m.planStartMonth}|${m.planEndMonth}`)).size >
    1;
  const retailerText = `${planUnit.retailerCode} ${nameOf(RETAILER_OPTIONS, planUnit.retailerCode)}`;
  const tertiaryCompanyText = planUnit.tertiaryCompanyCode
    ? `${planUnit.tertiaryCompanyCode} ${nameOf(TERTIARY_COMPANY_OPTIONS, planUnit.tertiaryCompanyCode)}`
    : '-';
  const departmentText = `${planUnit.departmentCode} ${nameOf(DEPARTMENT_OPTIONS, planUnit.departmentCode)}`;
  const branchNumberText =
    branchNumberNameOf(branchNumbers, planUnit.branchNumberCode) || '-';

  return (
    <CollapsibleCard title="計画単位" className="shrink-0">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2">
        <InfoItem label="計画単位コード">{planUnit.code}</InfoItem>
        <InfoItem label="販売店">{retailerText}</InfoItem>
        <InfoItem label="三次店企業">{tertiaryCompanyText}</InfoItem>
        <InfoItem label="部署">{departmentText}</InfoItem>
        <InfoItem label="枝番">{branchNumberText}</InfoItem>
        <InfoItem label="構成する商流販売店">
          {members.length}件（基準月で有効 {activeCount}件）
        </InfoItem>
        <InfoItem label="計画期間">
          {unitRange ? formatMonthRange(unitRange) : '-'}
          {hasDifferentPeriods && (
            <span className="ml-2 text-xs text-gray-600">
              商流販売店ごとに計画期間が違います
            </span>
          )}
        </InfoItem>
      </div>
    </CollapsibleCard>
  );
}
