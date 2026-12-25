// 容器容量グループマスタ（型1 マスタメンテCRUD型）。tools/master-gen/new-master.mjs が生成。
// 画面の骨格・挙動は features/master/shared のスキャフォールドが担い、本画面は項目定義（constants.ts）を持ち、一覧のモック行は src/mocks/master/ から渡す。
import { MasterMaintenancePage } from '@/features/master/shared';
import { CONTAINER_CAPACITY_GROUP_DEF } from './constants';
import { CONTAINER_CAPACITY_GROUP_ROWS } from '@/mocks/master/container-capacity-group-master';

export default function ContainerCapacityGroupMaster() {
  return (
    <MasterMaintenancePage
      def={CONTAINER_CAPACITY_GROUP_DEF}
      initialRows={CONTAINER_CAPACITY_GROUP_ROWS}
    />
  );
}
