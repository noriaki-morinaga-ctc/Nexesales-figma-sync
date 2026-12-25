// エラー表示の見本：明細の一覧。
// ・数量を確定したとき（入力・貼り付け）に範囲の外なら、元の値に戻してトーストを出す
// ・数量が空のセル（必須の空欄）は、赤い破線の枠と赤字にする
// ・サーバーのエラーは、セルの赤い背景と枠・行の薄い赤と、ツールチップのメッセージで出す
import { useEffect, useMemo, useRef } from 'react';
import { AgGridReact } from 'ag-grid-react';
import type {
  CellClassParams,
  CellEditRequestEvent,
  ColDef,
  ITooltipParams,
} from 'ag-grid-community';

import {
  editableBg,
  GRID_BASE_PROPS,
  GRID_DEFAULT_COL_DEF,
  GRID_STATUS_BAR,
  gridFilterContextMenuItems,
  numberOnlyCellEditorProps,
  requiredEmptyCellStyle,
  useChangedCells,
  useFitGridHeightToRows,
  useGridColumnState,
  withHeaderTooltips,
  withRequiredHeader,
} from '@/components/grid';
import {
  cellErrorMessage,
  qtyEdit,
  rowErrorMessage,
  type ErrorSampleRow,
  type GridErrors,
} from '@/features/sample/error-sample/utils';

// 列に、サーバーのエラーの見せ方（セルと行の色・ツールチップ）を付ける。
// 行にマウスを乗せたとき・行を選んだときも赤い背景を残すため、背景は優先の指定（!）にする
function withServerError(
  colDef: ColDef<ErrorSampleRow> & { field: keyof ErrorSampleRow },
  errors: GridErrors
): ColDef<ErrorSampleRow> {
  const cellMessage = (row?: ErrorSampleRow) =>
    row ? cellErrorMessage(errors, row, colDef.field) : null;
  const rowMessage = (row?: ErrorSampleRow) =>
    row ? rowErrorMessage(errors, row.no) : null;
  const isCellError = (p: CellClassParams<ErrorSampleRow>) =>
    cellMessage(p.data) !== null;
  const isRowError = (p: CellClassParams<ErrorSampleRow>) =>
    !isCellError(p) && rowMessage(p.data) !== null;
  return {
    ...colDef,
    cellClassRules: {
      ...GRID_DEFAULT_COL_DEF.cellClassRules,
      'bg-red-100! outline-2 -outline-offset-2 outline-red-600': isCellError,
      'bg-red-50!': isRowError,
    },
    tooltipValueGetter: (p: ITooltipParams<ErrorSampleRow>) =>
      cellMessage(p.data) ?? rowMessage(p.data) ?? p.value ?? '',
  };
}

interface ErrorSampleGridProps {
  rows: readonly ErrorSampleRow[];
  /** 一覧に出すサーバーのエラー */
  errors: GridErrors;
  /** 数量を変えたとき */
  onQtyChange: (no: number, qty: number | null) => void;
  /** 数量を元の値に戻したとき（理由のメッセージを渡す） */
  onQtyReject: (message: string) => void;
}

export function ErrorSampleGrid({
  rows,
  errors,
  onQtyChange,
  onQtyReject,
}: ErrorSampleGridProps) {
  const gridRef = useRef<AgGridReact<ErrorSampleRow>>(null);
  const heightFit = useFitGridHeightToRows({ rowCount: rows.length });
  const columnStateProps = useGridColumnState(
    'エラー表示の見本.明細.columnState.v1'
  );

  // 変更したセルを黄色にする（→ 02 §7.2）
  const { isCellChanged, trackCellChange } = useChangedCells();
  const gridContext = useMemo(() => ({ isCellChanged }), [isCellChanged]);

  const columnDefs = useMemo<ColDef<ErrorSampleRow>[]>(
    () =>
      withHeaderTooltips([
        withServerError(
          { headerName: '明細 No', field: 'no', type: 'rightAligned' },
          errors
        ),
        withServerError({ headerName: '商品', field: 'name' }, errors),
        withRequiredHeader(
          withServerError(
            {
              headerName: '数量',
              field: 'qty',
              type: 'rightAligned',
              editable: true,
              ...numberOnlyCellEditorProps(),
              // 必須の項目が空なら赤の破線枠（→ 02 §7「入力値のチェック」）
              cellStyle: (p) =>
                p.value === null
                  ? requiredEmptyCellStyle(editableBg(true))
                  : editableBg(true),
            },
            errors
          )
        ),
        withServerError({ headerName: '更新者', field: 'ksnsha' }, errors),
      ]),
    [errors]
  );
  const defaultColDef = useMemo<ColDef<ErrorSampleRow>>(
    () => ({
      ...(GRID_DEFAULT_COL_DEF as ColDef<ErrorSampleRow>),
      editable: false,
      minWidth: 96,
    }),
    []
  );
  const rowData = useMemo(() => [...rows], [rows]);

  // エラーが変わったら、セルの色を付け直す
  useEffect(() => {
    gridRef.current?.api?.refreshCells({ force: true });
  }, [errors, rows]);

  const handleCellEditRequest = (
    event: CellEditRequestEvent<ErrorSampleRow>
  ) => {
    const result = qtyEdit(event.newValue);
    if (result.kind === 'reject') {
      onQtyReject(result.message);
      return;
    }
    trackCellChange(event);
    onQtyChange(event.data.no, result.qty);
  };

  return (
    <div className="w-full" {...heightFit.containerProps}>
      <AgGridReact<ErrorSampleRow>
        ref={gridRef}
        rowData={rowData}
        columnDefs={columnDefs}
        defaultColDef={defaultColDef}
        context={gridContext}
        getRowId={(p) => String(p.data.no)}
        getContextMenuItems={gridFilterContextMenuItems}
        statusBar={GRID_STATUS_BAR}
        {...columnStateProps}
        {...GRID_BASE_PROPS}
        {...heightFit.gridProps}
        // 値は画面の state が持つため、表では書き換えず、確定した値だけを受け取る
        readOnlyEdit
        onCellEditRequest={handleCellEditRequest}
      />
    </div>
  );
}
