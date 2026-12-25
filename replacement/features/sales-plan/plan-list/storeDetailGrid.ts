import type { GetRowIdParams } from 'ag-grid-community';

import {
  mirroredDetailCellRendererParams,
  type MirroredDetailColumn,
} from '@/components/grid';
import type { SalesPlanData, StoreDetail } from './planList.types';

// 計画一覧で行を開いたときの三次店・一次店の組み合わせの表（AG Grid 公式のマスター・ディテール）。
// 表の形は見出しあり・代表を含む全件で、三次店コード・三次店・一次店コード・一次店の4列を、
// 一覧の同じ列の真下（同じ位置・同じ幅）に置く（共通 grid/mirroredDetailGrid）。
// 三次店・一次店（名前）は一覧で開閉の印を出す列のため、中の表も同じだけ右へずらす
// （Figma コメント #36 → 02 §7「行の展開で親の行と同じ項目を並べるとき」・UX-138）。

/** 中の表の列（一覧の列 ID と同じ） */
const STORE_DETAIL_COLUMNS: readonly MirroredDetailColumn<StoreDetail>[] = [
  {
    masterColId: 'tertiaryStoreCode',
    colDef: {
      field: 'tertiaryStoreCode',
      headerName: '三次店コード',
      cellClass: 'cell-left',
    },
  },
  {
    masterColId: 'tertiaryStore',
    colDef: {
      field: 'tertiaryStore',
      headerName: '三次店',
      cellClass: 'cell-left',
    },
    group: true,
  },
  {
    masterColId: 'primaryStoreCode',
    colDef: {
      field: 'primaryStoreCode',
      headerName: '一次店コード',
      cellClass: 'cell-left',
    },
  },
  {
    masterColId: 'primaryStore',
    colDef: {
      field: 'primaryStore',
      headerName: '一次店',
      cellClass: 'cell-left',
    },
    group: true,
  },
];

/** 一覧の detailCellRendererParams（全ての組み合わせ〔代表を含む全件〕を出す） */
export const storeDetailCellRendererParams = mirroredDetailCellRendererParams<
  SalesPlanData,
  StoreDetail
>({
  columns: STORE_DETAIL_COLUMNS,
  rowsOf: (data) =>
    data.storeDetails && data.storeDetails.length > 1 ? data.storeDetails : [],
  getRowId: (params: GetRowIdParams<StoreDetail>) =>
    `${params.data.tertiaryStoreCode}::${params.data.primaryStoreCode}`,
  title: '商流明細',
  labelOf: (data) => data.monthlyPlanNo,
});
