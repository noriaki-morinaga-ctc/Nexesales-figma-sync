// 実原価管理マスタ：一覧のモック行（バックエンドをつないだら消す → 04 §画面ディレクトリ構成「モックデータ」）。
// tools/master-gen/new-master.mjs が生成（定義: tools/master-gen/defs/actual-cost-management-master.json）。画面の定義は src/features/master/actual-cost-management-master/constants.ts。

import { SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY } from '@/constants/masterCodeNameOptions';
import type { MasterRow } from '@/features/master/shared';

const CREATED_AT = '2026/02/10 10:00';

export const ACTUAL_COST_MANAGEMENT_ROWS: MasterRow[] = [
  {
    id: 'actual-cost-management-master-1',
    fiscalYear: '2025',
    summaryProduct: SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY[0]?.code ?? '',
    actualCost: 56.8,
    createdBy: '営戦 花子',
    createdAt: CREATED_AT,
    updatedBy: '営戦 花子',
    updatedAt: CREATED_AT,
  },
  {
    id: 'actual-cost-management-master-2',
    fiscalYear: '2025',
    summaryProduct: SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY[1]?.code ?? '',
    actualCost: 60.25,
    createdBy: '営戦 花子',
    createdAt: CREATED_AT,
    updatedBy: '営戦 花子',
    updatedAt: CREATED_AT,
  },
  {
    id: 'actual-cost-management-master-3',
    fiscalYear: '2025',
    summaryProduct: SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY[2]?.code ?? '',
    actualCost: 47.5,
    createdBy: '営戦 花子',
    createdAt: CREATED_AT,
    updatedBy: '営戦 花子',
    updatedAt: CREATED_AT,
  },
  {
    id: 'actual-cost-management-master-4',
    fiscalYear: '2026',
    summaryProduct: SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY[0]?.code ?? '',
    actualCost: 58.4,
    createdBy: '営戦 花子',
    createdAt: CREATED_AT,
    updatedBy: '営戦 花子',
    updatedAt: CREATED_AT,
  },
  {
    id: 'actual-cost-management-master-5',
    fiscalYear: '2026',
    summaryProduct: SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY[1]?.code ?? '',
    actualCost: 61.25,
    createdBy: '営戦 花子',
    createdAt: CREATED_AT,
    updatedBy: '営戦 花子',
    updatedAt: CREATED_AT,
  },
  {
    id: 'actual-cost-management-master-6',
    fiscalYear: '2026',
    summaryProduct: SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY[2]?.code ?? '',
    actualCost: 48,
    createdBy: '営戦 花子',
    createdAt: CREATED_AT,
    updatedBy: '営戦 花子',
    updatedAt: CREATED_AT,
  },
  {
    id: 'actual-cost-management-master-7',
    fiscalYear: '2026',
    summaryProduct: SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY[3]?.code ?? '',
    actualCost: 92.1,
    createdBy: '営戦 花子',
    createdAt: CREATED_AT,
    updatedBy: '営戦 花子',
    updatedAt: CREATED_AT,
  },
  {
    id: 'actual-cost-management-master-8',
    fiscalYear: '2026',
    summaryProduct: SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY[4]?.code ?? '',
    actualCost: 55.75,
    createdBy: '営戦 花子',
    createdAt: CREATED_AT,
    updatedBy: '営戦 花子',
    updatedAt: CREATED_AT,
  },
];
