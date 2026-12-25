// 商流販売店関連マスタ：画面の骨組み・一覧・計画単位ビューの表示の判定と組み立て（React に依存しない）。
// 範囲 A の修正（2026-11-29）で足した。utils.ts と分けたのは、範囲 B と同じファイルを同時に直さないため

import type {
  BranchNumber,
  PlanUnit,
  PlanUnitMemberRow,
} from './distributionRetailer.types';
import {
  DEPARTMENT_OPTIONS,
  RETAILER_OPTIONS,
  TERTIARY_COMPANY_OPTIONS,
  nameOf,
} from './masterOptions';
import { branchNumberNameOf } from './utils';
import { formatMonthLong } from './utilsMonthRanges';

/** 取引制度区分設定ペインに出す計画単位のキー（販売店／三次店企業／部署／枝番）。page.tsx から移した */
export const planUnitKeyTextOf = (
  planUnit: PlanUnit,
  branchNumbers: BranchNumber[]
): string =>
  [
    `販売店 ${nameOf(RETAILER_OPTIONS, planUnit.retailerCode)}`,
    `三次店企業 ${nameOf(TERTIARY_COMPANY_OPTIONS, planUnit.tertiaryCompanyCode) || '-'}`,
    `部署 ${nameOf(DEPARTMENT_OPTIONS, planUnit.departmentCode)}`,
    `枝番 ${branchNumberNameOf(branchNumbers, planUnit.branchNumberCode) || '-'}`,
  ].join('／');

/** 表示基準月が計画期間の外の行の説明（一覧の手売り／自販機・計画単位ビューの計画終了月。波の字は U+301C） */
export const outOfPeriodTooltipText = (
  startMonth: string,
  endMonth: string
): string =>
  `表示基準月が計画期間外です。（計画期間${startMonth}〜${endMonth}）`;

/** 計画単位ビューの行の初期の並び順のキー（三次店コード → 一次店コード。いずれも昇順） */
const MEMBER_ORDER_KEYS = [
  'tertiaryWholesalerCode',
  'primaryWholesalerCode',
] as const;

/**
 * 計画単位ビューの行を初期の並び順（三次店コード → 一次店コードの昇順）に並べる。同じ値のときは元の順を保つ。
 * 本番ではデータの取得（SQL の ORDER BY 三次店コード, 一次店コード）で並べる所。AG Grid の初期ソートは使わない
 */
export const sortPlanUnitMemberRows = <
  T extends Pick<PlanUnitMemberRow, (typeof MEMBER_ORDER_KEYS)[number]>,
>(
  rows: T[]
): T[] =>
  [...rows].sort((a, b) => {
    for (const key of MEMBER_ORDER_KEYS) {
      if (a[key] < b[key]) return -1;
      if (a[key] > b[key]) return 1;
    }
    return 0;
  });

/**
 * 商品分類の列見出しを、最初の「/」の後で 2 つに分ける（例：「AS/通常品」→「AS/」「通常品」）。
 * 「/」が無い・末尾にしか無いときは分けない（2 つ目は空）
 */
export const splitProductClassHeader = (name: string): [string, string] => {
  const index = name.indexOf('/');
  if (index < 0 || index === name.length - 1) return [name, ''];
  return [name.slice(0, index + 1), name.slice(index + 1)];
};

/**
 * 担当が決まっていない月がある商品分類の印の文（T-062）。
 * 例：「AS/通常品（2026年12月まで）」「AS/通常品（2027年1月から）」「AS/通常品（2026年12月まで、2028年1月から）」
 */
export const ownerGapText = (
  name: string,
  gap: { untilMonth?: string; fromMonth?: string }
): string => {
  const parts = [
    gap.untilMonth ? `${formatMonthLong(gap.untilMonth)}まで` : '',
    gap.fromMonth ? `${formatMonthLong(gap.fromMonth)}から` : '',
  ].filter((part) => part !== '');
  return `${name}（${parts.join('、')}）`;
};
