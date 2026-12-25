// 商流販売店変換マスタ（型1 マスタメンテCRUD型）。tools/master-gen/new-master.mjs が生成。
// 画面の骨格・挙動は features/master/shared のスキャフォールドが担い、本画面は項目定義（constants.ts）を持ち、一覧のモック行は src/mocks/master/ から渡す。
import { MasterMaintenancePage } from '@/features/master/shared';
import { DISTRIBUTION_RETAILER_CONVERSION_DEF } from './constants';
import { DISTRIBUTION_RETAILER_CONVERSION_ROWS } from '@/mocks/master/distribution-retailer-conversion-master';

export default function DistributionRetailerConversionMaster() {
  return (
    <MasterMaintenancePage
      def={DISTRIBUTION_RETAILER_CONVERSION_DEF}
      initialRows={DISTRIBUTION_RETAILER_CONVERSION_ROWS}
    />
  );
}
