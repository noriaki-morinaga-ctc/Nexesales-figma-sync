// 支払情報サマリの「分割（IN）」「振替（IN）」（他部門から分割・振替された明細）の一覧。
// 支払詳細(追加口請求書有)・(追加口請求書無)・(紐付けなし)・(自販機) で同じ作りにする
// （UI/UX分科会 第3回 決定9〜11・UI/UX UX-193）。
// ・合計と表を支払情報サマリのカードにそのまま入れる（カードの中にカード〔CARD_CLASS の枠〕を作らない → 05「白カード」）
// ・合計は追加口明細の合計と同じ枠（AmountChip）で1行に出す。金額の上に小さな項目名を重ねない
// ・高さは「詳細」の表と同じにし（SummaryInArea の中に置く）、表は合計の下の残りの高さいっぱいに広げて、
//   行が多いときは表の中で縦にスクロールする（UI/UX UX-202）。「詳細」を測る前は、行の数に合わせ
//   10行を超えたら10行の高さで止める（useFitGridHeightToRows）。高さを変えるつまみは付けない
// 参照だけの表のため、件数表示（statusBar）と列の状態の保存（useGridColumnState）は付ける。
import { useContext } from 'react';
import { AgGridReact } from 'ag-grid-react';
import type {
  ColDef,
  ColGroupDef,
  ColTypeDef,
  GetRowIdFunc,
} from 'ag-grid-community';
import {
  GRID_BASE_PROPS,
  GRID_STATUS_BAR,
  useFitGridHeightToRows,
  type useGridColumnState,
} from '@/components/grid';
import { AmountChip } from './AmountChip';
import { SummaryInFillContext } from './summaryViewHeight';

// 合計の金額1つ（項目名＋書式を整えた金額）
export interface FromOtherDeptTotal {
  label: string;
  value: string;
}

interface FromOtherDeptListProps<T> {
  // 合計（先頭が「合計」。自販機は税率別の対象額も並べる）
  totals: FromOtherDeptTotal[];
  rowData: T[];
  columnDefs: (ColDef<T> | ColGroupDef<T>)[];
  defaultColDef?: ColDef<T>;
  // 列の型（defaultColDef で filter: false にした表は GRID_NO_FILTER_COLUMN_TYPES）
  columnTypes?: Record<string, ColTypeDef<T>>;
  getRowId: GetRowIdFunc<T>;
  // 列の状態の保存（useGridColumnState の戻り値。画面ごとにキーを分ける）
  columnStateProps: ReturnType<typeof useGridColumnState>;
}

export function FromOtherDeptList<T>({
  totals,
  rowData,
  columnDefs,
  defaultColDef,
  columnTypes,
  getRowId,
  columnStateProps,
}: FromOtherDeptListProps<T>) {
  const heightFit = useFitGridHeightToRows({ rowCount: rowData.length });
  // 入れ物（SummaryInArea）の高さが「詳細」に合わせて決まっていれば、表を残りの高さいっぱいに広げる（UX-202）
  const fill = useContext(SummaryInFillContext);
  return (
    <div className={fill ? 'flex h-full flex-col gap-2' : 'space-y-2'}>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
        {totals.map((total) => (
          <AmountChip
            key={total.label}
            label={total.label}
            value={total.value}
          />
        ))}
      </div>
      {/* 高さ：「詳細」に合わせるときは残りの高さいっぱい。そうでなければ行の数に合わせる
          （JS で決める値のため inline style → useFitGridHeightToRows） */}
      <div
        ref={fill ? undefined : heightFit.containerRef}
        className={
          fill
            ? 'expense-item-grid min-h-0 w-full flex-1'
            : 'expense-item-grid w-full'
        }
        style={fill ? undefined : heightFit.containerStyle}
      >
        <AgGridReact<T>
          rowData={rowData}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          columnTypes={columnTypes}
          getRowId={getRowId}
          statusBar={GRID_STATUS_BAR}
          {...GRID_BASE_PROPS}
          {...columnStateProps}
          {...(fill ? {} : heightFit.gridProps)}
        />
      </div>
    </div>
  );
}
