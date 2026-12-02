// 計画詳細(マージン率固定)：閾値内で反映した実販EDIの内訳行（補足8-6.EDI反映 閾値設定 図4-3）。
// 閾値内（同じサマリ商品・計画納価との差が閾値以内）に2つ以上のEDI納価が反映された計画行の下に、
// 納価ごとの内訳行を出す（初回の反映分も含む。ドリルダウン・非活性）。計画行のEDI反映は加重平均。
// 内訳行は表に渡す行を作るときにだけ足す表示だけの行で、明細（allData）・合計・件数・保存には含めない。
// 親子は AG Grid 公式の treeData で持つ（並べ替え・絞り込みでも親の下に付いたまま）。
// 開閉は行頭の EDI の列の公式の agGroupCellRenderer（内訳を持つ行＝閾値の行にだけ ▶／▼ が出る）。

import type {
  CellClassParams,
  ColDef,
  ColGroupDef,
  EditableCallbackParams,
  ICellRendererParams,
  ValueGetterParams,
} from 'ag-grid-community';
import type { AgGridReactProps } from 'ag-grid-react';

import { editableBg } from '@/components/grid';
import type { ProductData } from '@/types/salesPlanRetail';
import { makeEmptyProduct } from '@/utils/sales-plan/plan-detail/planDetailEmptyRow';

import { isEdiBreakdownRow } from './utilsEdiMatching';

// 内訳行の id（親の計画行の id＋連番。行ID〔getRowId〕として一意）
const breakdownRowIdOf = (parentId: string, index: number): string =>
  `${parentId}::edi-breakdown-${index + 1}`;

// 閾値内で2つ以上のEDI納価が反映された計画行の下に、納価ごとの内訳行を足す。
// 内訳行はメタブランド・容器容量G・サマリ商品・入数と、当月実績（実販函数）・EDI反映（納価）だけを持つ。
export function appendEdiBreakdownRows(rows: ProductData[]): ProductData[] {
  return rows.flatMap((row) => {
    const items = row.ediBreakdown ?? [];
    if (!row.id || items.length < 2) return [row];
    const parentId = row.id;
    const children = items.map(
      (item, index): ProductData => ({
        ...makeEmptyProduct(row.section),
        id: breakdownRowIdOf(parentId, index),
        productCategory: '',
        metaBrand: row.metaBrand,
        containerCapacityG: row.containerCapacityG,
        summaryProduct: row.summaryProduct,
        quantity: row.quantity,
        actual: item.count,
        ediPrice: item.ediPrice,
        _ediBreakdownOf: parentId,
      })
    );
    return [row, ...children];
  });
}

// 内訳行の親子を treeData で持つための設定（集計ツリー AggregationItemTreeTable と同じ持ち方）。
// 自動のグループ列は隠し、開閉は行頭の EDI の列（agGroupCellRenderer）で行う。
// 内訳行は閉じた状態で出し、行頭の EDI の列の ▶ で開く。
export const EDI_BREAKDOWN_TREE_PROPS: Partial<AgGridReactProps<ProductData>> =
  {
    treeData: true,
    getDataPath: (row: ProductData) =>
      row._ediBreakdownOf
        ? [row._ediBreakdownOf, row.id ?? '']
        : [row.id ?? `${row.section}-${row.metaBrand}-${row.summaryProduct}`],
    groupDisplayType: 'custom',
    groupDefaultExpanded: 0,
    autoGroupColumnDef: {
      hide: true,
      headerName: '',
      // 見出しが空の列は列選択に出さない（空白のチェックボックスになるため → 02 §8・UX-061）
      suppressColumnsToolPanel: true,
      width: 0,
      minWidth: 0,
    },
  };

// 内訳行のセル：入力できない（非活性）灰の背景（→ 02 §7.1.5 入力できないセル）
const breakdownCellStyle = () => editableBg(false);

type AnyColDef = ColDef<ProductData> | ColGroupDef<ProductData>;

const isGroupDef = (col: AnyColDef): col is ColGroupDef<ProductData> =>
  'children' in col;

// 列の定義を、内訳行では入力できず・灰の背景・行の持つ値だけを出すように包む。
// （終売区分・一次店などの見本の値や計算の値を内訳行に出さない。行頭の列は自分で「内訳」を出す）
export function withEdiBreakdownReadOnly(cols: AnyColDef[]): AnyColDef[] {
  return cols.map((col): AnyColDef => {
    if (isGroupDef(col)) {
      return { ...col, children: withEdiBreakdownReadOnly(col.children) };
    }
    const { editable, cellStyle, valueGetter, field } = col;
    return {
      ...col,
      ...(editable
        ? {
            editable: (params: EditableCallbackParams<ProductData>) =>
              !isEdiBreakdownRow(params.data) &&
              (typeof editable === 'function' ? editable(params) : editable),
          }
        : {}),
      cellStyle: (params: CellClassParams<ProductData>) => {
        if (isEdiBreakdownRow(params.data)) return breakdownCellStyle();
        return typeof cellStyle === 'function' ? cellStyle(params) : cellStyle;
      },
      ...(valueGetter && field
        ? {
            valueGetter: (params: ValueGetterParams<ProductData>) => {
              if (isEdiBreakdownRow(params.data)) {
                return params.data?.[field as keyof ProductData] ?? '';
              }
              return typeof valueGetter === 'function'
                ? valueGetter(params)
                : valueGetter;
            },
          }
        : {}),
    } as ColDef<ProductData>;
  });
}

// サマリ商品のセル：内訳行は「└」を付けて字下げする（補足8-6 図4-3）。開閉の印は行頭の EDI の列に出す。
export function EdiBreakdownSummaryCell(
  params: ICellRendererParams<ProductData>
) {
  const text = params.valueFormatted ?? String(params.value ?? '');
  if (!isEdiBreakdownRow(params.data)) return <span>{text}</span>;
  return (
    <span className="pl-4">
      <span aria-hidden="true">└ </span>
      {text}
    </span>
  );
}
