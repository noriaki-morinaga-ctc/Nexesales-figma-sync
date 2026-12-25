// 商流販売店関連マスタ：一覧の列の定義（2 段の見出しの列グループ）とセルの表示部品。
// ・列グループは業務のまとまり（決定 Q-25。区分は CTC の案）。AG Grid 公式の ColGroupDef。グループの垣根を越えて列を動かせるよう marryChildren は付けない（→ 02 §7「一覧の列のグループ」）
// ・枝番・計画単位コードは三次店企業名称のすぐ右（C28 の返信。ほかの列の並びは変えない）
// ・名称の列（販売店・三次店企業・三次店・一次店・営業担当・作成者・最終更新者）はテキスト（含む）の列フィルタ。
//   チャネル・事業場・部署・末端組織の名称とコード・区分の列は選択式（設計書の CQ 列どおり）
// ・操作列（編集・削除）は共通部品 RowActions（→ 02 §7「行の操作」）。参照のみの権限では灰色で押せず、理由を出す
// ListCard.tsx の行数を減らすため、2026-11-29（範囲 A）に ListCard.tsx から分けた

import type {
  CellClassParams,
  CellClickedEvent,
  ColDef,
  ColGroupDef,
  ICellRendererParams,
  ITooltipParams,
  RowClassParams,
  ValueGetterParams,
} from 'ag-grid-community';
import { SquarePen, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  GRID_ACTION_COLUMN,
  GRID_DATE_TEXT_FILTER,
  GRID_EMPTY_TEXT,
  GRID_MONTH_TEXT_FILTER,
  GRID_TEXT_FILTER,
  RowActions,
  rowActionsColumnWidths,
} from '@/components/grid';
import type { ListRow } from './distributionRetailer.types';
import {
  OUT_OF_PERIOD_LABEL,
  PRODUCT_CLASS_OPTIONS,
  SALES_TYPE_FIELD_LABEL,
  TRADE_SYSTEM_UNSET_KEY,
  VIEWER_DELETE_REASON,
  VIEWER_EDIT_REASON,
  productClassColumnId,
} from './constants';
import { planUnitCountLabel } from './utils';
import { outOfPeriodTooltipText } from './utilsView';
import { ProductClassHeader } from './components/ProductClassHeader';

/** セルの部品へ渡す値と処理（グリッドの context 経由。列定義を作り直さない） */
export interface ListGridContext {
  canEdit: boolean;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onOpenPlanUnit: (planUnitCode: string) => void;
}

type ListCellParams = ICellRendererParams<ListRow, unknown, ListGridContext>;

// 「期間外」・件数の印（グレー。文字で意味を示す）
const NOTE_BADGE_CLASS = 'border-gray-300 bg-gray-100 text-gray-700';
// 商品分類の列の幅（px）。見出しは折り返して出す
const PRODUCT_CLASS_COLUMN_WIDTH = 132;
// 操作列の操作の数（編集・削除を並べる）
const ROW_ACTION_COUNT = 2;

/** 手売り／自販機。表示基準月が計画期間の外の行には「期間外」を添える */
const SalesTypeCellRenderer = (props: ListCellParams) => {
  const { data } = props;
  if (!data) return null;
  return (
    <div className="flex h-full items-center gap-1 overflow-hidden">
      <span className="truncate">{data.salesTypeLabel}</span>
      {data.isOutOfPeriod && (
        <Badge className={NOTE_BADGE_CLASS}>{OUT_OF_PERIOD_LABEL}</Badge>
      )}
    </div>
  );
};

/** 計画単位コード（クリックで計画単位ビューへ）と、構成する商流販売店の件数。自販機は「-」 */
const PlanUnitCodeCellRenderer = (props: ListCellParams) => {
  const { data, context } = props;
  if (!data) return null;
  // 計画単位を持たない行は、値が無いセルと同じ「-」を出す（色は共通の cell-empty）
  if (!data.planUnitCode) return <span>{GRID_EMPTY_TEXT}</span>;
  return (
    <div className="flex h-full items-center gap-1 overflow-hidden">
      <button
        type="button"
        className="cursor-pointer text-brand-blue hover:underline focus:ring-2 focus:ring-blue-500 focus:outline-none"
        onClick={() => context.onOpenPlanUnit(data.planUnitCode)}
      >
        {data.planUnitCode}
      </button>
      <Badge className={NOTE_BADGE_CLASS}>{planUnitCountLabel(data)}</Badge>
    </div>
  );
};

/** 取引制度区分（表示基準月の時点の値）。全期間は列のツールチップで出す */
const TradeSystemCellRenderer = (props: ListCellParams) => {
  const { data } = props;
  if (!data) return null;
  const isUnset = data.tradeSystemKey === TRADE_SYSTEM_UNSET_KEY;
  return (
    <div className="flex h-full items-center overflow-hidden">
      <span
        className={isUnset ? 'truncate font-bold text-red-700' : 'truncate'}
      >
        {data.tradeSystemLabel}
      </span>
    </div>
  );
};

/** 操作列：編集・削除（共通部品 RowActions。参照のみの権限では灰色で押せず、理由をツールチップに出す） */
const RetailerActionsCellRenderer = (props: ListCellParams) => {
  const { data, context } = props;
  if (!data) return null;
  return (
    <RowActions
      actions={[
        {
          label: '編集',
          icon: SquarePen,
          tone: 'blue',
          onClick: () => context.onEdit(data.id),
          disabledReason: context.canEdit ? null : VIEWER_EDIT_REASON,
        },
        {
          label: '削除',
          icon: Trash2,
          tone: 'red',
          onClick: () => context.onDelete(data.id),
          disabledReason: context.canEdit ? null : VIEWER_DELETE_REASON,
        },
      ]}
    />
  );
};

// セルの部品を使う列のツールチップ（AG Grid 公式。セルの部品を使う列は、省略されていなくても出る）。
// 手売り／自販機：表示基準月が計画期間の外の行だけ、その旨を出す
const outOfPeriodTooltip = (p: ITooltipParams<ListRow>): string =>
  p.data?.isOutOfPeriod
    ? outOfPeriodTooltipText(p.data.planStartMonth, p.data.planEndMonth)
    : '';
// 計画単位コード：構成する商流販売店の件数と、クリックしたときの動き
const planUnitTooltip = (p: ITooltipParams<ListRow>): string => {
  const row = p.data;
  if (!row || !row.planUnitCode) return '';
  const shown =
    row.planUnitShownCount < row.planUnitMemberCount
      ? `（一覧に表示中 ${row.planUnitShownCount}件）`
      : '';
  return `計画単位 ${row.planUnitCode}：構成する商流販売店 ${row.planUnitMemberCount}件${shown}。クリックで計画単位ビューを開きます`;
};
// 取引制度区分：全期間（1 期間 1 行）
const tradeSystemTooltip = (p: ITooltipParams<ListRow>): string =>
  p.data?.tradeSystemHistory ?? '';

// コード列・名称列（どちらも文字。左寄せ）
const textColumn = (
  headerName: string,
  field: keyof ListRow
): ColDef<ListRow> => ({ headerName, field, cellClass: 'cell-left' });
// 名称の列（テキスト〔含む〕の列フィルタ。→ 02 §7「列フィルタの種類」）
const nameColumn = (
  headerName: string,
  field: keyof ListRow
): ColDef<ListRow> => ({
  ...textColumn(headerName, field),
  ...GRID_TEXT_FILTER,
});
// 列グループ（業務のまとまり。利用者が列を動かしてもグループの外へ出さない）
const columnGroup = (
  headerName: string,
  children: ColDef<ListRow>[]
): ColGroupDef<ListRow> => ({ headerName, children });

// 商品分類のセルをクリックしたら、その計画単位の計画単位ビューを開く
const handleProductClassCellClicked = (
  e: CellClickedEvent<ListRow, unknown, ListGridContext>
) => {
  if (e.data?.planUnitCode) e.context.onOpenPlanUnit(e.data.planUnitCode);
};

// 商品分類のセル（記号は中央寄せ。計画単位を持つ行はクリックできる）
const productClassCellClass = (p: CellClassParams<ListRow>): string =>
  p.data?.planUnitCode ? 'cell-center cursor-pointer' : 'cell-center';

/** 一覧の列（左から。2 段の見出し）。操作列は右端に固定し、見出しの 2 段をまたぐ */
const LIST_COLUMNS: (ColDef<ListRow> | ColGroupDef<ListRow>)[] = [
  columnGroup('チャネル', [
    {
      headerName: SALES_TYPE_FIELD_LABEL,
      field: 'salesTypeLabel',
      cellRenderer: SalesTypeCellRenderer,
      tooltipValueGetter: outOfPeriodTooltip,
      // 先頭列は中央寄せの共通指定が当たるため、文字の列は左寄せを明示する
      cellClass: 'cell-left ag-cell-left',
    },
    textColumn('チャネルコード', 'channelCode'),
    textColumn('チャネル', 'channelName'),
  ]),
  // 初期の並び順（販売店コード → 三次店コード → 一次店コード）はデータの取得で付ける
  // （本番は SQL の ORDER BY。モックは buildListRows が並べた順）。AG Grid の初期ソートは使わない
  columnGroup('計画単位', [
    textColumn('販売店コード', 'retailerCode'),
    nameColumn('販売店', 'retailerName'),
    textColumn('三次店企業コード', 'tertiaryCompanyCode'),
    nameColumn('三次店企業', 'tertiaryCompanyName'),
    textColumn('枝番', 'branchNumberName'),
    {
      headerName: '計画単位コード',
      field: 'planUnitCode',
      cellRenderer: PlanUnitCodeCellRenderer,
      tooltipValueGetter: planUnitTooltip,
      cellClass: 'cell-left',
    },
  ]),
  columnGroup('三次店・一次店', [
    textColumn('三次店コード', 'tertiaryWholesalerCode'),
    nameColumn('三次店', 'tertiaryWholesalerName'),
    textColumn('一次店コード', 'primaryWholesalerCode'),
    nameColumn('一次店', 'primaryWholesalerName'),
  ]),
  columnGroup('組織・営業担当', [
    textColumn('事業場コード', 'officeCode'),
    textColumn('事業場', 'officeName'),
    textColumn('部署コード', 'departmentCode'),
    textColumn('部署', 'departmentName'),
    textColumn('末端組織コード', 'terminalOrgCode'),
    textColumn('末端組織', 'terminalOrgName'),
    textColumn('営業担当コード', 'salesRepCode'),
    nameColumn('営業担当', 'salesRepName'),
  ]),
  columnGroup('計画単位の設定', [
    {
      headerName: '取引制度区分',
      field: 'tradeSystemLabel',
      cellRenderer: TradeSystemCellRenderer,
      // マウスを重ねると全期間を出す
      tooltipValueGetter: tradeSystemTooltip,
      cellClass: 'cell-left',
    },
  ]),
  columnGroup('商流販売店の属性', [
    textColumn('追加口請求', 'additionalBillingLabel'),
    textColumn('センターフィ対象', 'centerFeeLabel'),
    textColumn('重点顧客', 'keyCustomerLabel'),
    textColumn('飲料事業区分', 'beverageBusinessLabel'),
  ]),
  columnGroup('計画期間', [
    {
      ...textColumn('計画開始月', 'planStartMonth'),
      ...GRID_MONTH_TEXT_FILTER,
    },
    { ...textColumn('計画終了月', 'planEndMonth'), ...GRID_MONTH_TEXT_FILTER },
  ]),
  {
    headerName: '商品分類',
    children: PRODUCT_CLASS_OPTIONS.map(
      (option): ColDef<ListRow> => ({
        headerName: option.name,
        colId: productClassColumnId(option.code),
        valueGetter: (p: ValueGetterParams<ListRow>) =>
          p.data?.productClassMarks[option.code] ?? '',
        cellClass: productClassCellClass,
        onCellClicked: handleProductClassCellClicked,
        width: PRODUCT_CLASS_COLUMN_WIDTH,
        // 見出し（分類名）は最初の「/」の後で改行して出す（表示だけ。列名は名称のまま）。
        // 列幅を決めて見出しを折り返すため、初期表示の自動列幅調整の対象にしない
        headerComponentParams: { innerHeaderComponent: ProductClassHeader },
        suppressAutoSize: true,
        wrapHeaderText: true,
        autoHeaderHeight: true,
      })
    ),
  },
  columnGroup('作成・更新', [
    nameColumn('作成者', 'createdBy'),
    { ...textColumn('作成日時', 'createdAt'), ...GRID_DATE_TEXT_FILTER },
    nameColumn('最終更新者', 'updatedBy'),
    { ...textColumn('更新日時', 'updatedAt'), ...GRID_DATE_TEXT_FILTER },
  ]),
  {
    headerName: '操作',
    colId: 'actions',
    ...GRID_ACTION_COLUMN,
    cellRenderer: RetailerActionsCellRenderer,
    sortable: false,
    filter: false,
    resizable: false,
    // 列の幅は操作の数から決める（RowActions の決まり）
    ...rowActionsColumnWidths(ROW_ACTION_COUNT),
    // 見出しの 2 段を縦にまたぐ
    autoHeaderHeight: false,
    pinned: 'right',
    lockPinned: true,
    lockPosition: 'right',
    suppressMovable: true,
  },
];

/** 一覧の列の定義（グリッドを作るときに 1 回だけ呼ぶ） */
export const listColumnDefs = (): (ColDef<ListRow> | ColGroupDef<ListRow>)[] =>
  LIST_COLUMNS;

/** 行の見た目：表示基準月が計画期間の外の行はグレーの文字で表示する（grid.css の .master-row-muted） */
export const listRowClassRules = {
  'master-row-muted': (p: RowClassParams<ListRow>) =>
    p.data?.isOutOfPeriod === true,
};
