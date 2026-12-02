import { useCallback, useMemo, useState } from 'react';
import { AgGridReact, type CustomCellRendererProps } from 'ag-grid-react';
import type {
  AgGridEvent,
  CellStyle,
  ColDef,
  ColumnResizedEvent,
  RowClassRules,
  ValueFormatterParams,
} from 'ag-grid-community';
import {
  GRID_BASE_PROPS,
  GRID_COLORS,
  GRID_DEFAULT_COL_DEF,
  useGridColumnState,
  withHeaderTooltips,
  withNegativeMark,
} from '@/components/grid';
import { useAppNavigation } from '@/components/ui/use-app-navigation';
import type { NavigateFn } from '@/types/navigation';
import {
  SUMMARY_PAYMENT_MONTH_OFFSETS,
  SUMMARY_PLAN_MONTH_OFFSETS,
  SUMMARY_TOTAL_CATEGORY,
} from '@/features/top/constants';
import type { SummaryCountRow } from '@/features/top/top.types';
import {
  SUMMARY_BASE_MONTH,
  SUMMARY_PAYMENT_ROWS,
  SUMMARY_PLAN_ROWS,
} from '@/mocks/top';

// X 月からのずれ（offset）の月（1〜12。12 を超えたら 1 月から、1 を下回ったら 12 月から数える）
const monthOf = (offset: number) =>
  ((((SUMMARY_BASE_MONTH - 1 + offset) % 12) + 12) % 12) + 1;
// 月の列の colId（X 月からのずれで付ける）
const monthColId = (offset: number) => `month${offset}`;

// 件数セルの押下で遷移する一覧と、押下で遷移するセル（モックでは検索条件の初期値は渡さない）
interface SummaryLink {
  /** 遷移先のルート ID */
  routeId: string;
  /** 押下で遷移するセルか（区分と月の列で判定する） */
  isLinked: (category: string, colId: string | undefined) => boolean;
}

// 販売計画の表：「未申請」の X 月分と総件数（ステータスを指定しないで開く）の押下で計画一覧へ遷移する（6.イベント一覧の EV-07）
const PLAN_LINK: SummaryLink = {
  routeId: 'plan-list',
  isLinked: (category, colId) =>
    category === SUMMARY_TOTAL_CATEGORY ||
    (category === '未申請' && colId === monthColId(0)),
};
// 支払の表：各ステータス（未申請〜支払無し）と総件数（ステータスを指定しないで開く）の押下で支払一覧へ遷移する（6.イベント一覧の EV-08）
const PAYMENT_LINK: SummaryLink = {
  routeId: 'payment-list',
  isLinked: () => true,
};

interface SummaryGridContext {
  navigate: NavigateFn;
}

// 件数の表示形式（例：1,234件）
const formatCount = (p: ValueFormatterParams<SummaryCountRow>) =>
  typeof p.value === 'number' ? `${p.value.toLocaleString('ja-JP')}件` : '';

// 件数セル。ステータスの行と総件数（合計）の行をリンク表示し、押下で該当の一覧へ遷移する
function CountLinkRenderer(
  p: CustomCellRendererProps<SummaryCountRow, number, SummaryGridContext> & {
    link: SummaryLink;
  }
) {
  const row = p.data;
  if (!row) return null;
  const handleClick = () => {
    if (p.link.isLinked(row.category, p.colDef?.colId)) {
      p.context?.navigate(p.link.routeId);
    }
  };
  return (
    <button
      type="button"
      onClick={handleClick}
      className="text-blue-600 underline hover:text-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
      aria-label={`${row.category} ${p.colDef?.headerName} ${p.valueFormatted}`}
    >
      {p.valueFormatted}
    </button>
  );
}

// 区分列（左端固定）の背景色と太字
const labelCellStyle = (bg: string): CellStyle => ({
  backgroundColor: bg,
  fontWeight: 'bold',
});

// 表ごとの列定義（区分列の見出し・背景色、表示する月が異なる）
const buildColumnDefs = (
  title: string,
  labelBg: string,
  monthOffsets: number[],
  link: SummaryLink
) =>
  withHeaderTooltips<SummaryCountRow>([
    {
      headerName: title,
      field: 'category',
      width: 170,
      cellClass: 'cell-left',
      cellStyle: labelCellStyle(labelBg),
    },
    ...monthOffsets.map(
      (offset, i): ColDef<SummaryCountRow> => ({
        colId: monthColId(offset),
        headerName: `${monthOf(offset)}月分`,
        valueGetter: (p) => p.data?.counts[i],
        flex: 1,
        minWidth: 90,
        valueFormatter: withNegativeMark(formatCount),
        cellRenderer: CountLinkRenderer,
        cellRendererParams: { link },
        cellClass: 'cell-right',
      })
    ),
  ]);

// 販売計画は X-1 月〜X+2 月の4か月分を表示する
const PLAN_COLUMN_DEFS = buildColumnDefs(
  '販売計画',
  GRID_COLORS.salesCategoryBg,
  SUMMARY_PLAN_MONTH_OFFSETS,
  PLAN_LINK
);
// 支払は X 月だけを表示する
const PAYMENT_COLUMN_DEFS = buildColumnDefs(
  '支払',
  GRID_COLORS.paymentCategoryBg,
  SUMMARY_PAYMENT_MONTH_OFFSETS,
  PAYMENT_LINK
);

// 件数サマリは並び順に意味があるためソート不可（見出しの寄せは共通の左寄せ → 02 §7「ヘッダーの寄せ」）
const SUMMARY_DEFAULT_COL_DEF: ColDef = {
  ...GRID_DEFAULT_COL_DEF,
  sortable: false,
};

// 総件数（合計）行を太字で強調
const ROW_CLASS_RULES: RowClassRules<SummaryCountRow> = {
  'font-bold': (p) => p.data?.category === SUMMARY_TOTAL_CATEGORY,
};

// サマリ一覧（統括本部で表示）。販売計画・支払のステータス別件数を月別に表示する
export function SummaryGrids() {
  // 画面の切り替え（→ ui/use-app-navigation）
  const navigate = useAppNavigation();
  // 列は flex で幅を配分するため、初回の自動列幅調整は行わない
  const planColumnStateProps = useGridColumnState(
    // 表示する月を替えて列が変わったため v2 にした
    'top.summaryPlan.columnState.v2',
    {
      autoSize: false,
    }
  );
  const paymentColumnStateProps = useGridColumnState(
    'top.summaryPayment.columnState.v2',
    { autoSize: false }
  );

  const gridContext = useMemo<SummaryGridContext>(
    () => ({ navigate }),
    [navigate]
  );

  // 支払の表の幅。区分列と月の列の幅を販売計画の表にそろえるため、販売計画の表から
  // 支払に無い月の列の幅（実際の幅の合計）を引く。表の右側は空ける
  const [paymentGridWidth, setPaymentGridWidth] = useState<string>();
  const handleSyncPaymentGridWidth = useCallback(
    (e: AgGridEvent<SummaryCountRow>) => {
      const extraMonthsWidth = e.api
        .getAllDisplayedColumns()
        .filter((c) => c.getColId() !== 'category')
        .slice(SUMMARY_PAYMENT_MONTH_OFFSETS.length)
        .reduce((sum, c) => sum + c.getActualWidth(), 0);
      setPaymentGridWidth(`calc(100% - ${extraMonthsWidth}px)`);
    },
    []
  );
  const handlePlanColumnResized = useCallback(
    (e: ColumnResizedEvent<SummaryCountRow>) => {
      planColumnStateProps.onColumnResized(e);
      handleSyncPaymentGridWidth(e);
    },
    [planColumnStateProps, handleSyncPaymentGridWidth]
  );

  return (
    <div className="flex flex-col gap-8 overflow-auto">
      <div className="grid-unified grid-sales-plan ag-theme-quartz shadow-md">
        <AgGridReact<SummaryCountRow>
          rowData={SUMMARY_PLAN_ROWS}
          columnDefs={PLAN_COLUMN_DEFS}
          defaultColDef={SUMMARY_DEFAULT_COL_DEF}
          rowClassRules={ROW_CLASS_RULES}
          domLayout="autoHeight"
          context={gridContext}
          {...GRID_BASE_PROPS}
          {...planColumnStateProps}
          onColumnResized={handlePlanColumnResized}
          onFirstDataRendered={handleSyncPaymentGridWidth}
        />
      </div>
      <div
        className="grid-unified grid-payment ag-theme-quartz shadow-md"
        style={{ width: paymentGridWidth }}
      >
        <AgGridReact<SummaryCountRow>
          rowData={SUMMARY_PAYMENT_ROWS}
          columnDefs={PAYMENT_COLUMN_DEFS}
          defaultColDef={SUMMARY_DEFAULT_COL_DEF}
          rowClassRules={ROW_CLASS_RULES}
          domLayout="autoHeight"
          context={gridContext}
          {...GRID_BASE_PROPS}
          {...paymentColumnStateProps}
        />
      </div>
    </div>
  );
}
