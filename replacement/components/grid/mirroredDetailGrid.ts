import type {
  Column,
  ColDef,
  GetRowIdFunc,
  GridApi,
  GridReadyEvent,
  ICellRendererParams,
} from 'ag-grid-community';

// 一覧で行を開いたときの中の表（AG Grid 公式のマスター・ディテール）の列を、一覧の同じ列の真下
// （同じ位置・同じ幅）に置く共通の設定。値を出す列の左右の余った所は空欄の列（見出しも空）にする。
// 一覧で開閉の印を出す列は、中の表も同じ部品（agGroupCellRenderer）で印の場所の分だけ右へずらす。
// 一覧の列幅の変更・列の並べ替え・表示の切替にもついていく（一覧の列のイベントで列を作り直す）。
// 一覧のグリッドには embedFullWidthRows（横スクロールで一緒に動く）と、入れ物に
// MIRRORED_DETAIL_GRID_CLASS（詳細行の余白・最低の高さを外す → styles/grid.css）を付ける
// （→ 02 §7「行の展開で親の行と同じ項目を並べるとき」）。

/** 一覧のグリッドの入れ物に付ける class（→ styles/grid.css） */
export const MIRRORED_DETAIL_GRID_CLASS = 'grid-mirrored-detail';

/** 中の表の列（一覧のどの列の真下に出すか） */
export interface MirroredDetailColumn<TDetail> {
  /** 一覧の列 ID（この列の真下に出す） */
  masterColId: string;
  /** 中の表の列（headerName・field／valueGetter・cellClass など。幅は一覧の列から決める） */
  colDef: ColDef<TDetail>;
  /** 一覧で開閉の印を出す列（中の表も印の場所の分だけ右へずらす） */
  group?: boolean;
}

interface MirroredDetailConfig<TMaster, TDetail> {
  columns: readonly MirroredDetailColumn<TDetail>[];
  /** 開いた行の中の表に出す行 */
  rowsOf: (master: TMaster) => TDetail[];
  getRowId: GetRowIdFunc<TDetail>;
}

/** 一覧の列の変化（幅・並び・表示）を知らせるイベント */
const MASTER_COLUMN_EVENTS = [
  'columnResized',
  'displayedColumnsChanged',
] as const;

/** 値を出さない列（空欄・見出しも空。一覧の続いた列をまとめた幅） */
const spacerColumn = <TDetail>(
  index: number,
  width: number
): ColDef<TDetail> => ({
  colId: `spacer-${index}`,
  headerName: '',
  width,
  valueGetter: () => null,
  resizable: false,
});

/** 一覧の表の中央の部分の列と同じ位置・幅で中の表の列を作る */
const mirrorColumns = <TDetail>(
  master: GridApi,
  columns: readonly MirroredDetailColumn<TDetail>[]
): ColDef<TDetail>[] => {
  const defs: ColDef<TDetail>[] = [];
  let spacerWidth = 0;
  const flushSpacer = () => {
    if (spacerWidth > 0)
      defs.push(spacerColumn<TDetail>(defs.length, spacerWidth));
    spacerWidth = 0;
  };
  master.getDisplayedCenterColumns().forEach((col: Column) => {
    const column = columns.find((c) => c.masterColId === col.getColId());
    if (!column) {
      spacerWidth += col.getActualWidth();
      return;
    }
    flushSpacer();
    defs.push({
      colId: column.masterColId,
      ...column.colDef,
      width: col.getActualWidth(),
      resizable: false,
      ...(column.group ? { cellRenderer: 'agGroupCellRenderer' } : {}),
    });
  });
  flushSpacer();
  return defs;
};

/** 一覧の detailCellRendererParams（行ごとに一覧の今の列から中の表の列を作る） */
export const mirroredDetailCellRendererParams =
  <TMaster, TDetail>(config: MirroredDetailConfig<TMaster, TDetail>) =>
  (params: ICellRendererParams<TMaster>) => {
    const master = params.api;
    let release: (() => void) | undefined;
    return {
      detailGridOptions: {
        columnDefs: mirrorColumns(master, config.columns),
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
        getRowId: config.getRowId,
        domLayout: 'autoHeight' as const,
        onGridReady: (e: GridReadyEvent<TDetail>) => {
          const sync = () => {
            if (!e.api.isDestroyed())
              e.api.setGridOption(
                'columnDefs',
                mirrorColumns(master, config.columns)
              );
          };
          MASTER_COLUMN_EVENTS.forEach((t) => master.addEventListener(t, sync));
          release = () =>
            MASTER_COLUMN_EVENTS.forEach((t) =>
              master.removeEventListener(t, sync)
            );
        },
        onGridPreDestroyed: () => release?.(),
      },
      getDetailRowData: (p: {
        data: TMaster;
        successCallback: (rows: TDetail[]) => void;
      }) => p.successCallback(config.rowsOf(p.data)),
    };
  };
