import { useMemo } from 'react';
import { AgGridReact, type CustomCellRendererProps } from 'ag-grid-react';
import type {
  GetRowIdParams,
  IDetailCellRendererParams,
  IsRowMaster,
  ValueFormatterParams,
} from 'ag-grid-community';
import {
  GRID_BASE_PROPS,
  GRID_DEFAULT_COL_DEF,
  GRID_MASTER_DETAIL_ICONS,
  GRID_STATUS_BAR,
  useGridColumnState,
  withHeaderTooltips,
  withNegativeMark,
} from '@/components/grid';
import { useAppNavigation } from '@/components/ui/use-app-navigation';
import type { PlanListChildRow, PlanListRow } from '@/features/top/top.types';
import { PLAN_LIST_ROWS } from '@/mocks/top';

// 列状態（列幅・並び順・ソート）の保存キー（計画表ボタンを計画書番号の列に替えたため v2、列の順を替えたため v3 にした）
// 以前は列を flex で配分していたため v4 に上げ、古い列幅を読まない（初期表示は自動調整 → UX-225）
const COLUMN_STATE_KEY = 'top.planList.columnState.v4';

// セルレンダラーへ渡すコールバック（context 経由）
interface PlanListGridContext {
  onOpenPlan: (row: PlanListRow) => void;
}

// 計画書番号のリンク（計画一覧の計画書番号と同じ見た目）。押下で行の計画の詳細画面へ遷移する
function PlanNoLinkRenderer(
  p: CustomCellRendererProps<PlanListRow, string, PlanListGridContext>
) {
  const row = p.data;
  if (!row || !p.value) return null;
  return (
    <button
      type="button"
      onClick={() => p.context?.onOpenPlan(row)}
      className="cursor-pointer text-blue-600 hover:underline focus:ring-2 focus:ring-blue-500 focus:outline-none"
      aria-label={`計画書番号 ${p.value} の計画を開く`}
    >
      {p.value}
    </button>
  );
}

// 枝番が設定されていない計画の行は「-」を表示する（5.項目一覧 No.6）
const formatBranch = (p: ValueFormatterParams<PlanListRow, string>) =>
  p.value ? p.value : '-';

// 列定義。展開アロー［＞］（一次店・三次店の組み合わせ）は公式 Master/Detail の
// agGroupCellRenderer を使い、一次店・三次店のどちらの列にもセルの左端に表示する（5.項目一覧 No.10）
const COLUMN_DEFS = withHeaderTooltips<PlanListRow>([
  {
    // 計画書番号（計画一覧の計画書番号の列と同じ。リンクの文字は左寄せ）
    colId: 'planNo',
    headerName: '計画書番号',
    field: 'planNo',
    width: 120,
    cellRenderer: PlanNoLinkRenderer,
    // 先頭列は grid.css で中央寄せが強制されるため、計画一覧と同じく ag-cell-left で左寄せに戻す
    cellClass: ['cell-left', 'ag-cell-left'],
  },
  { headerName: '販売店', field: 'store', width: 160, cellClass: 'cell-left' },
  // 列の順は 計画書番号 → 販売店 → 三次店 → 一次店 → 三次店企業 → 枝番（5.項目一覧 A5 の ASD の結論）
  {
    headerName: '三次店',
    field: 'third',
    width: 200,
    cellRenderer: 'agGroupCellRenderer',
    cellClass: 'cell-left',
  },
  {
    headerName: '一次店',
    field: 'primary',
    width: 200,
    cellRenderer: 'agGroupCellRenderer',
    cellClass: 'cell-left',
  },
  {
    headerName: '三次店企業',
    field: 'tertiaryCompany',
    width: 200,
    cellClass: 'cell-left',
  },
  {
    headerName: '枝番',
    field: 'branch',
    width: 64,
    valueFormatter: withNegativeMark(formatBranch),
    cellClass: 'cell-left',
  },
]);

// 代表の組は、商流販売店内部コードの降順で先頭の組とする（6.イベント一覧 EV-01 の③）
const findRepresentative = (rows: PlanListChildRow[]) =>
  [...rows].sort((a, b) => b.innerCode.localeCompare(a.innerCode))[0];

// 展開した一次店・三次店は、代表を先頭に、以降は一次店コード・三次店コードの昇順に並べる
// （5.項目一覧 No.10）
const sortCombinations = (rows: PlanListChildRow[]) => {
  const representative = findRepresentative(rows);
  return [...rows].sort((a, b) => {
    if ((a === representative) !== (b === representative)) {
      return a === representative ? -1 : 1;
    }
    return (
      a.primaryCode.localeCompare(b.primaryCode) ||
      a.thirdCode.localeCompare(b.thirdCode)
    );
  });
};

// 展開行（詳細グリッド）の設定。計画一覧（sales-plan/plan-list）の展開と同じ列定義・同じ指定にする
// （列は三次店→一次店の 2 列・名称だけ・どちらも左寄せ・幅は自動調整〈公式 autoSizeStrategy。全列を flex で等分しない → 02 §7・UX-225〉、
// 列のメニューあり、行の高さは既定）
const DETAIL_CELL_RENDERER_PARAMS: Partial<
  IDetailCellRendererParams<PlanListRow, PlanListChildRow>
> = {
  detailGridOptions: {
    columnDefs: [
      {
        headerName: '三次店',
        field: 'third',
        // 先頭列は grid.css で中央寄せが強制されるため、ag-cell-left で左寄せに戻す（一次店の列と同じ左寄せ）
        cellClass: ['cell-left', 'ag-cell-left'],
      },
      {
        headerName: '一次店',
        field: 'primary',
        cellClass: 'cell-left',
      },
    ],
    autoSizeStrategy: { type: 'fitCellContents' },
    defaultColDef: {
      resizable: true,
    },
    getRowId: (params: GetRowIdParams<PlanListChildRow>) =>
      `${params.data.thirdCode}:${params.data.primaryCode}`,
    domLayout: 'autoHeight',
  },
  getDetailRowData: (params) =>
    params.successCallback(sortCombinations(params.data.children ?? [])),
};

// 販売計画一覧の初期ソート。販売店コード → 三次店コード → 一次店コード → 計画書番号 の昇順に並べる
// （一次店コード・三次店コードは代表の一次店・三次店のコード。5.項目一覧 No.1 の備考）
const sortPlanRows = (rows: PlanListRow[]) =>
  [...rows].sort(
    (a, b) =>
      a.storeCode.localeCompare(b.storeCode) ||
      a.thirdCode.localeCompare(b.thirdCode) ||
      a.primaryCode.localeCompare(b.primaryCode) ||
      a.planNo.localeCompare(b.planNo)
  );
const SORTED_PLAN_LIST_ROWS = sortPlanRows(PLAN_LIST_ROWS);

// 一次店・三次店の組み合わせが2件以上の行だけ展開できる
const isRowMaster: IsRowMaster<PlanListRow> = (row) =>
  (row.children?.length ?? 0) >= 2;
const getRowId = (params: GetRowIdParams<PlanListRow>) => params.data.id;

// 販売計画一覧（統括本部以外の部署で表示）
export function PlanListGrid() {
  // 画面の切り替え（→ ui/use-app-navigation）
  const navigate = useAppNavigation();
  // 列の初期幅は全画面と同じく自動調整（内容フィット → 02 §7「列状態の永続化」。Figma 計画一覧 #14・UI/UX UX-225）。
  // 列の width は列設定をリセットしたときの幅
  const gridColumnStateProps = useGridColumnState(COLUMN_STATE_KEY);

  // 計画書番号の押下で計画の詳細画面（モックでは計画詳細(マージン率固定・NET入力)）へ遷移する
  const gridContext = useMemo<PlanListGridContext>(
    () => ({
      onOpenPlan: () => navigate('plan-detail-margin-rate-fixed'),
    }),
    [navigate]
  );

  return (
    <AgGridReact<PlanListRow>
      rowData={SORTED_PLAN_LIST_ROWS}
      columnDefs={COLUMN_DEFS}
      defaultColDef={GRID_DEFAULT_COL_DEF}
      getRowId={getRowId}
      domLayout="normal"
      // 行の展開（三次店・一次店の内訳）は公式 Master/Detail で表示する（計画一覧と同じ）
      masterDetail={true}
      isRowMaster={isRowMaster}
      detailCellRendererParams={DETAIL_CELL_RENDERER_PARAMS}
      detailRowAutoHeight={true}
      // 展開の開閉アイコンは計画一覧と同じ共通のアイコン（→ 02 §7 行の展開の開閉アイコン）
      icons={GRID_MASTER_DETAIL_ICONS}
      context={gridContext}
      // 共通基本プロパティ（Enter縦移動・セル範囲選択等／grid/）
      {...GRID_BASE_PROPS}
      // 列状態（列幅・並び順・ソート）の保存／復元（共通フック）
      {...gridColumnStateProps}
      statusBar={GRID_STATUS_BAR}
    />
  );
}
