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
// 見た目（Figma 計画一覧 #43・UX-288）：開いた親の行は薄い青＋左端の青い帯、中の表は青い枠で囲んで
// 親の行から矢印の線でつなぐ。空欄の部分はグレーにし、値のある列だけ白い表に見せる。
// 空欄の部分に、何の明細か（title）と親の行の番号（labelOf）を出す（配色・線は styles/grid.css）。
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
  /** 中の表が何の明細か（例：商流明細） */
  title: string;
  /** 親の行の番号（例：計画書番号）。title の下に出す */
  labelOf: (master: TMaster) => string;
}

/** 一覧の列の変化（幅・並び・表示）を知らせるイベント */
const MASTER_COLUMN_EVENTS = [
  'columnResized',
  'displayedColumnsChanged',
] as const;

/** 1rem の px（→ 01「ルートフォントサイズ設定」） */
const REM_PX = 12.8;
/** 枠の左端の位置。左の空きに親の行からの矢印の線を引く */
const FRAME_LEFT_PX = 2 * REM_PX;
/** 枠の右端と、値のある最後の列との間 */
const FRAME_RIGHT_GAP_PX = 0.5 * REM_PX;
/** 明細の名前と番号を置くのに要る空きの幅 */
const LABEL_MIN_WIDTH_PX = 9 * REM_PX;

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
  headerClass: 'mirrored-spacer',
  cellClass: 'mirrored-spacer',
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

/** 枠と、明細の名前・番号を置く空きの位置（一覧の左端からの px）を CSS 変数にする（→ styles/grid.css） */
const frameVariables = <TDetail>(
  master: GridApi,
  columns: readonly MirroredDetailColumn<TDetail>[]
): Record<string, string> => {
  const gaps: { left: number; width: number }[] = [];
  let x = 0;
  let firstValueLeft: number | undefined;
  let lastValueRight = 0;
  master.getDisplayedCenterColumns().forEach((col: Column) => {
    const right = x + col.getActualWidth();
    if (columns.some((c) => c.masterColId === col.getColId())) {
      const gapLeft = Math.max(lastValueRight, FRAME_LEFT_PX);
      gaps.push({ left: gapLeft, width: Math.max(x - gapLeft, 0) });
      firstValueLeft ??= x;
      lastValueRight = right;
    }
    x = right;
  });
  const frameLeft = Math.min(FRAME_LEFT_PX, firstValueLeft ?? 0);
  const frameRight = Math.min(lastValueRight + FRAME_RIGHT_GAP_PX, x);
  // 名前と番号が収まる最初の空き。無いときは一番広い空き（入りきらない分は「…」で省略）
  const gap = gaps.find((g) => g.width >= LABEL_MIN_WIDTH_PX) ??
    [...gaps].sort((a, b) => b.width - a.width)[0] ?? { left: 0, width: 0 };
  return {
    '--mirrored-frame-left': `${frameLeft}px`,
    '--mirrored-frame-width': `${Math.max(frameRight - frameLeft, 0)}px`,
    '--mirrored-label-left': `${gap.left}px`,
    '--mirrored-label-width': `${gap.width}px`,
  };
};

/**
 * 詳細行に、中の表を囲む枠・親の行からの矢印の線・明細の名前と番号を足す（公式の template は React 版では
 * 使えないため、中の表の準備ができたときに要素を足す）。行を閉じる・画面の外に出ると、詳細行ごと消える
 */
const decorateDetailRow = (
  detailRow: HTMLElement,
  title: string,
  label: string
): void => {
  const decoration = (className: string): HTMLElement => {
    const element = document.createElement('div');
    element.className = className;
    return element;
  };
  const connector = decoration('mirrored-detail-connector');
  const frame = decoration('mirrored-detail-frame');
  [connector, frame].forEach((el) => el.setAttribute('aria-hidden', 'true'));
  const labelArea = decoration('mirrored-detail-label');
  const labelBox = document.createElement('div');
  [title, label].forEach((text) => {
    const line = document.createElement('p');
    line.textContent = text;
    labelBox.append(line);
  });
  labelArea.append(labelBox);
  detailRow.prepend(connector, frame, labelArea);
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
          // 中の表の外枠（grid-id は AG Grid が付ける表の ID）から、その表を入れた詳細行をたどる
          const detailRow = document
            .querySelector(`[grid-id="${e.api.getGridId()}"]`)
            ?.closest<HTMLElement>('.ag-details-row');
          const placeFrame = () =>
            Object.entries(frameVariables(master, config.columns)).forEach(
              ([key, value]) => detailRow?.style.setProperty(key, value)
            );
          if (detailRow) {
            decorateDetailRow(
              detailRow,
              config.title,
              params.data ? config.labelOf(params.data) : ''
            );
            placeFrame();
          }
          const sync = () => {
            if (e.api.isDestroyed()) return;
            e.api.setGridOption(
              'columnDefs',
              mirrorColumns(master, config.columns)
            );
            placeFrame();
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
