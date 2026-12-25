// 商流販売店関連マスタ：計画単位ビューのグリッド（構成する商流販売店と商品分類）の列の定義とセルの表示部品。
// ・商品分類はチェックボックス（AG Grid 公式の boolean 列）で、担当の対応を context 経由で読み書きする。
//   切り替えはセル描画部品とセルのクリックで行い、チェックボックスのエディタは開かない（開くとチェックが左へずれる。2026-12-01）
// ・編集できるのは、更新の権限があり、計画終了済み（計画終了月が操作時点の年月より前）でない行だけ（T-063）
// ・名称の列（三次店・一次店・営業担当）はテキスト（含む）の列フィルタ。商品分類の列は列フィルタを付けない（T-089）
// ・商品分類の列見出しは最初の「/」の後で改行（innerHeaderComponent。T-065）
// PlanUnitView.tsx の行数を減らすため、2026-11-29（範囲 A）に PlanUnitView.tsx から分けた

import type {
  CellClassParams,
  CellClickedEvent,
  ColDef,
  ColGroupDef,
  EditableCallbackParams,
  ICellRendererParams,
  ITooltipParams,
  RowClassParams,
  SuppressKeyboardEventParams,
  ValueGetterParams,
  ValueSetterParams,
} from 'ag-grid-community';
import { Badge } from '@/components/ui/badge';
import {
  GRID_MONTH_TEXT_FILTER,
  GRID_TEXT_FILTER,
  editableBg,
  type UseChangedCells,
} from '@/components/grid';
import type { PlanUnitMemberRow } from './distributionRetailer.types';
import {
  OPERATION_MONTH,
  OUT_OF_PERIOD_LABEL,
  PLAN_ENDED_PRODUCT_CLASS_REASON,
  PRODUCT_CLASS_OPTIONS,
  productClassColumnId,
} from './constants';
import { isPlanEnded } from './utilsPlanUnit';
import { outOfPeriodTooltipText } from './utilsView';
import { ProductClassHeader } from './components/ProductClassHeader';

// 商品分類コードの並び
const PRODUCT_CLASS_CODES = PRODUCT_CLASS_OPTIONS.map((o) => o.code);
// 商品分類の列の幅（px）。見出しは折り返して出す
const PRODUCT_CLASS_COLUMN_WIDTH = 132;
// 「期間外」の印（グレー。文字で意味を示す）
const NOTE_BADGE_CLASS = 'border-gray-300 bg-gray-100 text-gray-700';

/** セルへ渡す値と処理（グリッドの context 経由。列定義を作り直さない） */
export interface PlanUnitGridContext {
  canEdit: boolean;
  isCellChanged: UseChangedCells['isCellChanged'];
  /** 商品分類の担当の商流販売店の ID（担当なしは空） */
  ownerOf: (productClassCode: string) => string;
  /** 商品分類の担当を付ける・外す。変わったら true */
  setOwner: (
    productClassCode: string,
    retailerId: string,
    isOwner: boolean
  ) => boolean;
}

// 参照だけのセルは灰、編集できるセルは白（→ 02 §7 編集可否のセル背景）
const READONLY_CELL_STYLE = editableBg(false);

/** 商品分類のセルを編集できるか（更新の権限があり、計画終了済みでない行） */
export const canEditProductClassRow = (
  row: PlanUnitMemberRow | undefined,
  canEdit: boolean
): boolean =>
  canEdit && row !== undefined && !isPlanEnded(row, OPERATION_MONTH);

const isProductClassEditable = (
  p: EditableCallbackParams<PlanUnitMemberRow, unknown, PlanUnitGridContext>
): boolean => canEditProductClassRow(p.data, p.context.canEdit);
const productClassCellStyle = (
  p: CellClassParams<PlanUnitMemberRow, unknown, PlanUnitGridContext>
) => editableBg(canEditProductClassRow(p.data, p.context.canEdit));

/**
 * 商品分類のセルのどこを押してもチェックを切り替える（T-059）。
 * チェックボックスそのものを押したときは AG Grid の標準の切替だけが動くため、ここでは何もしない（2 回切り替えない）。
 * 編集できないセル（参照のみ・計画終了済み）は何もしない。
 * 切り替える前の値は、押した時点の e.value ではなく今の値（公式 api.getCellValue）で決める。
 * AG Grid は列の onCellClicked を少し後（setTimeout）で呼ぶため、間を空けずに 2 回押すと、
 * 2 回目の e.value が 1 回目の切り替えの前の値のままになり、2 回押しても 1 回分しか変わらないことがあった（2026-12-01）
 */
const handleProductClassCellClicked = (
  e: CellClickedEvent<PlanUnitMemberRow, unknown, PlanUnitGridContext>
) => {
  if (!canEditProductClassRow(e.data, e.context.canEdit)) return;
  const target = e.event?.target;
  if (
    target instanceof Element &&
    target.closest('input[type="checkbox"], .ag-checkbox-input-wrapper')
  )
    return;
  const current = e.api.getCellValue({ rowNode: e.node, colKey: e.column });
  e.node.setDataValue(e.column, current !== true);
};

/**
 * 商品分類のセルで、AG Grid のチェックボックスのエディタ（agCheckboxCellEditor）を開くキーを grid に渡さない（AG Grid 公式の suppressKeyboardEvent）。
 * エディタはチェックボックスを左に寄せて出し（セルの中央から左へずれる）、編集中はセルの余白を押しても印が変わらない。
 * チェックの切り替えはセル描画部品（agCheckboxCellRenderer）のクリック・Space と、セルのクリック（handleProductClassCellClicked）で足りる。
 * 抑えるキー: F2・Backspace・文字のキー（AG Grid がエディタを開くキー。Mac の Backspace は Delete と同じ動きだが、それも止まる）と、
 * Space（AG Grid の boolean の既定と同じ。セル描画部品が切り替える）。
 * 矢印・Tab・Enter・Esc・Delete（チェックを外す）・Ctrl＋C／V／Z／Y などは grid に渡す。
 * マウス（ダブルクリック）でエディタを開かないのは、グリッドの suppressClickEdit（PlanUnitView.tsx）
 */
const suppressProductClassEditorKeys = (
  p: SuppressKeyboardEventParams<PlanUnitMemberRow>
): boolean => {
  if (!p.column.isCellEditable(p.node)) return false;
  const { key, altKey, ctrlKey, metaKey } = p.event;
  if (key === 'F2' || key === 'Backspace') return true;
  // 文字のキー（Space を含む）。AG Grid が「文字の入力」と見なす条件と同じ（1 文字で、Alt・Ctrl・Meta なし）
  return key.length === 1 && !altKey && !ctrlKey && !metaKey;
};

/** 計画終了月。表示基準月が計画期間の外の行には「期間外」を添える */
const PlanEndMonthCellRenderer = (
  props: ICellRendererParams<PlanUnitMemberRow>
) => {
  const { data } = props;
  if (!data) return null;
  return (
    <div className="flex h-full items-center gap-1 overflow-hidden">
      <span className="truncate">{data.planEndMonth}</span>
      {data.isOutOfPeriod && (
        <Badge className={NOTE_BADGE_CLASS}>{OUT_OF_PERIOD_LABEL}</Badge>
      )}
    </div>
  );
};

// 計画終了月のツールチップ：表示基準月が計画期間の外の行だけ、その旨を出す（一覧と同じ文。T-056）
const outOfPeriodTooltip = (p: ITooltipParams<PlanUnitMemberRow>): string =>
  p.data?.isOutOfPeriod
    ? outOfPeriodTooltipText(p.data.planStartMonth, p.data.planEndMonth)
    : '';

// 参照だけの列（文字。左寄せ・灰）
const readonlyColumn = (
  headerName: string,
  field: keyof PlanUnitMemberRow,
  width: number
): ColDef<PlanUnitMemberRow> => ({
  headerName,
  field,
  width,
  cellClass: 'cell-left',
  cellStyle: READONLY_CELL_STYLE,
});
// 名称の列（テキスト〔含む〕の列フィルタ。一覧の同じ列とそろえる）
const nameColumn = (
  headerName: string,
  field: keyof PlanUnitMemberRow,
  width: number
): ColDef<PlanUnitMemberRow> => ({
  ...readonlyColumn(headerName, field, width),
  ...GRID_TEXT_FILTER,
});

/** 計画単位ビューの列（左から）。行の初期の並びはデータの取得の順（三次店コード・一次店コードの昇順。T-090） */
const PLAN_UNIT_COLUMNS: (
  | ColDef<PlanUnitMemberRow>
  | ColGroupDef<PlanUnitMemberRow>
)[] = [
  {
    ...readonlyColumn('三次店コード', 'tertiaryWholesalerCode', 120),
    // 先頭列は中央寄せの共通指定が当たるため、文字の列は左寄せを明示する
    cellClass: 'cell-left ag-cell-left',
  },
  nameColumn('三次店', 'tertiaryWholesalerName', 200),
  readonlyColumn('一次店コード', 'primaryWholesalerCode', 120),
  nameColumn('一次店', 'primaryWholesalerName', 220),
  nameColumn('営業担当', 'salesRepName', 120),
  {
    ...readonlyColumn('計画開始月', 'planStartMonth', 110),
    ...GRID_MONTH_TEXT_FILTER,
  },
  {
    ...readonlyColumn('計画終了月', 'planEndMonth', 150),
    ...GRID_MONTH_TEXT_FILTER,
    cellRenderer: PlanEndMonthCellRenderer,
    tooltipValueGetter: outOfPeriodTooltip,
  },
  readonlyColumn('追加口請求', 'additionalBillingLabel', 100),
  {
    headerName: '商品分類',
    children: PRODUCT_CLASS_OPTIONS.map(
      (option): ColDef<PlanUnitMemberRow> => ({
        headerName: option.name,
        colId: productClassColumnId(option.code),
        cellDataType: 'boolean',
        editable: isProductClassEditable,
        cellClass: 'cell-center',
        cellStyle: productClassCellStyle,
        valueGetter: (
          p: ValueGetterParams<PlanUnitMemberRow, unknown, PlanUnitGridContext>
        ) => p.context.ownerOf(option.code) === p.data?.id,
        valueSetter: (
          p: ValueSetterParams<PlanUnitMemberRow, unknown, PlanUnitGridContext>
        ) => p.context.setOwner(option.code, p.data.id, p.newValue === true),
        onCellClicked: handleProductClassCellClicked,
        // チェックボックスのエディタを開くキーを grid に渡さない（チェックが左へずれるため。2026-12-01）
        suppressKeyboardEvent: suppressProductClassEditorKeys,
        // 横にスクロールすると三次店・一次店の列が見えなくなるため、どの行・どの商品分類のチェックかをツールチップで出す
        //（AG Grid 公式。チェックボックスのセルは、省略されていなくても出る）。計画終了済みの行は変えられない理由を添える
        tooltipValueGetter: (p: ITooltipParams<PlanUnitMemberRow>) => {
          if (!p.data) return '';
          const label = `${p.data.tertiaryWholesalerName}／${p.data.primaryWholesalerName}：${option.name}`;
          return isPlanEnded(p.data, OPERATION_MONTH)
            ? `${label}。${PLAN_ENDED_PRODUCT_CLASS_REASON}`
            : label;
        },
        // チェックボックスの列は列フィルタを付けない
        filter: false,
        width: PRODUCT_CLASS_COLUMN_WIDTH,
        // 幅を決めて見出しを折り返す列のため自動調整から外す（→ 02 §7「列状態の永続化」）
        suppressAutoSize: true,
        // 見出し（分類名）は最初の「/」の後で改行して出す（表示だけ）。列幅を決めて見出しを折り返す
        headerComponentParams: { innerHeaderComponent: ProductClassHeader },
        wrapHeaderText: true,
        autoHeaderHeight: true,
      })
    ),
  },
];

/** 計画単位ビューの列の定義（グリッドを作るときに 1 回だけ呼ぶ） */
export const planUnitColumnDefs = (): (
  | ColDef<PlanUnitMemberRow>
  | ColGroupDef<PlanUnitMemberRow>
)[] => PLAN_UNIT_COLUMNS;

/** 商品分類コードの並び（商品分類マスタの並び） */
export const productClassCodes = (): string[] => PRODUCT_CLASS_CODES;

/** 行の見た目：表示基準月が計画期間の外の行はグレーの文字で表示する（grid.css の .master-row-muted） */
export const planUnitRowClassRules = {
  'master-row-muted': (p: RowClassParams<PlanUnitMemberRow>) =>
    p.data?.isOutOfPeriod === true,
};

/** 列 ID（productClass-01 など）から商品分類コードを引く */
export const productClassCodeOfColumn = (columnId: string): string =>
  PRODUCT_CLASS_CODES.find((code) => productClassColumnId(code) === columnId) ??
  '';
