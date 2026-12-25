// 実原価管理マスタ（型1 マスタメンテCRUD型）。tools/master-gen/new-master.mjs が生成。
// 画面の骨格・挙動は features/master/shared のスキャフォールドが担い、本画面は項目定義（constants.ts）を持ち、一覧のモック行は src/mocks/master/ から渡す。
import { MasterMaintenancePage } from '@/features/master/shared';
import { ACTUAL_COST_MANAGEMENT_DEF } from './constants';
import { ACTUAL_COST_MANAGEMENT_ROWS } from '@/mocks/master/actual-cost-management-master';

export default function ActualCostManagementMaster() {
  return (
    <MasterMaintenancePage
      def={ACTUAL_COST_MANAGEMENT_DEF}
      initialRows={ACTUAL_COST_MANAGEMENT_ROWS}
    />
  );
}
