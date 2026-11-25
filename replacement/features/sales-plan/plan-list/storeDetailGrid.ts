import type {
  Column,
  ColDef,
  GetRowIdParams,
  GridApi,
  GridReadyEvent,
  ICellRendererParams,
} from 'ag-grid-community';

import type { SalesPlanData, StoreDetail } from './planList.types';

// 計画一覧で行を開いたときの三次店・一次店の組み合わせの表（AG Grid 公式のマスター・ディテール）。
// 表の形は今までどおり（見出しあり・代表を含む全件）で、三次店コード・三次店・一次店コード・一次店の4列を、
// 一覧の同じ列の真下（同じ位置・同じ幅）に置く。4列の左右の余った所は空欄の列（見出しも空）にする。
// 三次店・一次店（名前）は一覧で開閉の印の場所を空けた分だけ右にずれるため、中の表も同じ部品（agGroupCellRenderer）で同じだけずらす。
// 一覧の列幅の変更・列の並べ替え・表示の切替にもついていく（一覧の列のイベントで列を作り直す）。
// 横スクロールで一覧と一緒に動くよう、一覧のグリッドに embedFullWidthRows を付ける
// （Figma コメント #36 → 02 §7「行の展開で親の行と同じ項目を並べるとき」・UX-138）。

/** 値を出す列（一覧の列 ID と同じ）と中の表の見出し */
const STORE_COLUMNS: Readonly<Partial<Record<keyof StoreDetail, string>>> = {
  tertiaryStoreCode: '三次店コード',
  tertiaryStore: '三次店',
  primaryStoreCode: '一次店コード',
  primaryStore: '一次店',
};

/** 名前の列（一覧では開閉の印を出す列） */
const NAME_FIELDS: readonly (keyof StoreDetail)[] = [
  'tertiaryStore',
  'primaryStore',
];

/** 一覧の列の変化（幅・並び・表示）を知らせるイベント */
const MASTER_COLUMN_EVENTS = [
  'columnResized',
  'displayedColumnsChanged',
] as const;

const getStoreDetailRowId = (params: GetRowIdParams<StoreDetail>) =>
  `${params.data.tertiaryStoreCode}::${params.data.primaryStoreCode}`;

const storeFieldOf = (col: Column): keyof StoreDetail | undefined =>
  (Object.keys(STORE_COLUMNS) as (keyof StoreDetail)[]).find(
    (f) => f === col.getColId()
  );

/** 値を出さない列（空欄・見出しも空。一覧の続いた列をまとめた幅） */
const spacerColumn = (index: number, width: number): ColDef<StoreDetail> => ({
  colId: `spacer-${index}`,
  headerName: '',
  width,
  valueGetter: () => null,
  resizable: false,
});

/**
 * 一覧の表の中央の部分の列と同じ位置・幅で中の表の列を作る。
 * 店の4列は一覧と同じ列に、間の列はまとめて空欄の列にする。
 */
const mirrorColumns = (master: GridApi): ColDef<StoreDetail>[] => {
  const defs: ColDef<StoreDetail>[] = [];
  let spacerWidth = 0;
  const flushSpacer = () => {
    if (spacerWidth > 0) defs.push(spacerColumn(defs.length, spacerWidth));
    spacerWidth = 0;
  };
  for (const col of master.getDisplayedCenterColumns()) {
    const field = storeFieldOf(col);
    if (!field) {
      spacerWidth += col.getActualWidth();
      continue;
    }
    flushSpacer();
    defs.push({
      colId: field,
      field,
      headerName: STORE_COLUMNS[field],
      width: col.getActualWidth(),
      resizable: false,
      cellClass: 'cell-left',
      ...(NAME_FIELDS.includes(field)
        ? { cellRenderer: 'agGroupCellRenderer' }
        : {}),
    });
  }
  flushSpacer();
  return defs;
};

/** 一覧の detailCellRendererParams（行ごとに一覧の今の列から中の表の列を作る） */
export const storeDetailCellRendererParams = (
  params: ICellRendererParams<SalesPlanData>
) => {
  const master = params.api;
  let release: (() => void) | undefined;
  return {
    detailGridOptions: {
      columnDefs: mirrorColumns(master),
      // 一覧と同じく見出しにメニューのボタンを出さない（出すと幅が狭い列の見出しが省略される）。
      // 列は一覧に合わせて作るため、中の表だけで並べ替え・移動はさせない
      defaultColDef: {
        suppressHeaderMenuButton: true,
        suppressHeaderFilterButton: true,
        sortable: false,
      },
      suppressMovableColumns: true,
      // 横スクロールは一覧と一緒に動く（embedFullWidthRows）ため、中の表には横のスクロールバーを出さない
      suppressHorizontalScroll: true,
      getRowId: getStoreDetailRowId,
      domLayout: 'autoHeight' as const,
      onGridReady: (e: GridReadyEvent<StoreDetail>) => {
        const sync = () => {
          if (!e.api.isDestroyed())
            e.api.setGridOption('columnDefs', mirrorColumns(master));
        };
        MASTER_COLUMN_EVENTS.forEach((t) => master.addEventListener(t, sync));
        release = () =>
          MASTER_COLUMN_EVENTS.forEach((t) =>
            master.removeEventListener(t, sync)
          );
      },
      onGridPreDestroyed: () => release?.(),
    },
    // 全ての組み合わせ（代表含む全件）を表示
    getDetailRowData: (p: {
      data: SalesPlanData;
      successCallback: (rows: StoreDetail[]) => void;
    }) => {
      const details = p.data.storeDetails;
      p.successCallback(details && details.length > 1 ? details : []);
    },
  };
};
