// 支払詳細(追加口請求書有／追加口請求書無)の合計表（追加口カード・拡売費カード・支払情報カードで共用）。
// 行は項目ごとに「請求／支払／差額」の3行、列は「合計」の右に、切替で選んだ内訳を並べる
// （税率別＝10%・8%・その他〔5%＋非課税〕／データ元別＝画面ごとの列）。合計の列は常に出す。
// 総計（金額　計）は先頭に置く（UI/UX分科会 第3回 決定20・UX-205）。
// ほかの集計表と見た目・操作（見出し・列の幅・セルのコピー）をそろえるため AG Grid で組む（UX-206 → 02 §7「集計表の幅と高さ」）。
// 数値の書式は 0 を「-」、マイナスは赤字＋▲（色だけに頼らない → 06。全画面共通の表記 → 02 §7「マイナスの表記」・UX-160）。
// 請求データを持たない項目（請求書無の全項目）は、請求・差額の行を値にかかわらず「-」で表示する。
// 差額を出さない項目（請求書有のセンターフィ。請求と支払が同じ値）は、差額の行を「-」で表示する。
// データ元別の列は画面ごとに渡す（請求書有＝請求EDI・AIC入力・手入力、
// 請求書無＝AIC入力・手入力。→ constants/dataSource.ts）。
//
// 罫線・配色は共通テーマ（GRID_THEME。列の縦線なし・行の横線あり）に、次だけを足す。
//   ・項目名は請求・支払・差額の3行をまとめて1セルにする（公式のセル結合 enableCellSpan＋spanRows）
//   ・項目の区切りは青の線、金額　計の下は青の二重線。「合計」列の左は線・右は二重線
//   ・区分の行の背景は 請求＝薄い青／支払＝薄い灰／差額＝薄い赤
//   ・差額は区分名を赤の太字。マイナスの差額のセルは赤の太字と濃いめの赤系の背景で目立たせ、プラスは黒字（UI/UX UX-280）
//     （赤字は text-red-700。背景 bg-red-100 の上でも WCAG AA のコントラスト比 4.5:1 を満たす → 06）
import { useMemo, useState } from 'react';
import { AgGridReact } from 'ag-grid-react';
import type {
  CellClassParams,
  ColDef,
  GridApi,
  RowClassParams,
  SpanRowsParams,
  ValueFormatterParams,
} from 'ag-grid-community';
import {
  GRID_BASE_PROPS,
  GRID_DEFAULT_COL_DEF,
  GRID_EMPTY_TEXT,
  GRID_NO_FILTER_COLUMN_TYPES,
  type RowSpanRange,
  useSpannedCellRangeDrag,
  withNegativeMark,
  CENTERED_GRID_FRAME_CLASS,
  useCenterGridToColumns,
} from '@/components/grid';
import { cn } from '@/components/ui/utils';
import {
  WITH_INVOICE_DATA_SOURCE_COLUMNS,
  type DataSource,
} from '@/constants/dataSource';
import { formatBreakdownAmount } from '@/utils/payment/payment-detail/paymentAmountBreakdown';
import {
  TAX_DISPLAY_COLUMNS,
  breakdownViewCellValues,
  type BreakdownItem,
  type BreakdownKind,
  type BreakdownView,
} from '@/utils/payment/payment-detail/paymentBreakdownItems';
import { SegmentToggle } from '@/components/shared/common/SegmentToggle';

// 表に並べる1項目（項目名と合計表）。項目の定義は utils/payment/payment-detail/paymentBreakdownItems の BreakdownItem。
//   isGrandTotal      … 支払情報カードの金額　計。先頭に置き、次の項目との区切りを二重線にする
//   isBillUnavailable … 請求・差額の行を「-」で表示する（支払詳細(追加口請求書無)の全項目）
//   isDiffUnavailable … 差額の行を「-」で表示する（支払詳細(追加口請求書有)のセンターフィ）
export type PaymentAmountBreakdownItem = BreakdownItem;

interface PaymentAmountBreakdownTableProps {
  items: PaymentAmountBreakdownItem[];
  // 表の説明（スクリーンリーダー向け）。
  ariaLabel: string;
  className?: string;
  // データ元別の列（表示順）。既定は支払詳細(追加口請求書有)の列。
  // 支払詳細(追加口請求書無)は WITHOUT_INVOICE_DATA_SOURCE_COLUMNS を渡す。
  dataSourceColumns?: readonly DataSource[];
  // 内訳の見せ方（税率別／データ元別）を画面で持つとき（切替をカードの見出しに置く支払情報カード）に渡す。
  // 渡すと表の上の切替は出さない。渡さなければ表のすぐ上の左に切替を出す（開閉式の合計表）
  view?: BreakdownView;
}

// 区分（請求／支払／差額）ごとの名前・セルの背景色・区分名の文字。
const KIND_ROWS: {
  key: BreakdownKind;
  label: string;
  bgClass: string;
  labelClass: string;
}[] = [
  { key: 'bill', label: '請求', bgClass: 'bg-sky-50', labelClass: '' },
  { key: 'pay', label: '支払', bgClass: 'bg-gray-100', labelClass: '' },
  {
    key: 'diff',
    label: '差額',
    bgClass: 'bg-red-50',
    labelClass: 'font-bold text-red-700',
  },
];

// 表の1行（項目×区分）。values の並びは［合計, 内訳の列］（→ breakdownViewCellValues）
interface BreakdownRow {
  id: string;
  // 項目のまとまり（同じ項目の3行をセル結合する）
  itemKey: string;
  itemLabel: string;
  kind: BreakdownKind;
  kindLabel: string;
  isGrandTotal: boolean;
  // 項目の最後の行（差額）。下に項目の区切り線を引く
  isItemEnd: boolean;
  values: (number | null)[];
}

// 内訳の切替（税率別／データ元別。最初は税率別 → UI/UX分科会 第3回 決定20）
const VIEW_OPTIONS: { value: BreakdownView; label: string }[] = [
  { value: 'tax', label: '税率別' },
  { value: 'source', label: 'データ元別' },
];

interface BreakdownViewToggleProps {
  value: BreakdownView;
  onChange: (view: BreakdownView) => void;
  // 読み上げ用の名前（例：「支払回の合計の内訳」）
  ariaLabel: string;
}

// 内訳の切替（税率別｜データ元別）。表のすぐ上、または支払情報カードの見出しのタイトルの右（UX-205）に置く
export function BreakdownViewToggle({
  value,
  onChange,
  ariaLabel,
}: BreakdownViewToggleProps) {
  return (
    <SegmentToggle
      kind="option"
      options={VIEW_OPTIONS}
      value={value}
      onChange={onChange}
      ariaLabel={ariaLabel}
    />
  );
}

// 区分の行の背景色（セルごとに付ける。行の色は共通テーマが持つため）
const kindBgClass = (kind: BreakdownKind): string =>
  KIND_ROWS.find((k) => k.key === kind)?.bgClass ?? '';

// 金額のセル。null は「-」（データが無い）、0 も「-」、マイナスは ▲（→ formatBreakdownAmount）
const formatAmountCell = (
  params: ValueFormatterParams<BreakdownRow, number | null>
): string =>
  params.value === null || params.value === undefined
    ? GRID_EMPTY_TEXT
    : formatBreakdownAmount(params.value);

// 差額の行でマイナスのセルを強調する（プラスは黒字のまま）
const isDiffHighlight = (params: CellClassParams<BreakdownRow>): boolean =>
  params.data?.kind === 'diff' &&
  typeof params.value === 'number' &&
  Math.round(params.value) < 0;

// 金額の列（合計・内訳）。列の既定の cellClassRules（cell-empty・cell-negative）に差額の強調を足す（→ 02 §7.2）
const amountColumn = (
  colId: string,
  headerName: string,
  index: number,
  extraClass = ''
): ColDef<BreakdownRow> => ({
  colId,
  headerName,
  type: 'rightAligned',
  minWidth: 96,
  valueGetter: (p) => p.data?.values[index] ?? null,
  valueFormatter: withNegativeMark(formatAmountCell),
  // 右寄せ（公式の type 'rightAligned' の ag-right-aligned-cell。cellClass を書くと置き換わるため付け直す）
  cellClass: (p) =>
    cn(
      'ag-right-aligned-cell tabular-nums',
      p.data && kindBgClass(p.data.kind),
      extraClass
    ),
  cellClassRules: {
    ...GRID_DEFAULT_COL_DEF.cellClassRules,
    'bg-red-100! font-bold text-red-700': isDiffHighlight,
  },
});

// 項目の3行（請求・支払・差額）をまとめる（同じ名前の別の項目はまとめない）
const isSameItem = (p: SpanRowsParams<BreakdownRow>): boolean =>
  !!p.nodeA?.data && p.nodeA.data.itemKey === p.nodeB?.data?.itemKey;

// 項目の列のまとめたセルの、先頭と末尾の行番号（まとめたセルから始めたドラッグで範囲を広げるため
// → grid/useSpannedCellRangeDrag。AG Grid はまとめたセルから始めたドラッグでは範囲を広げない）
const itemSpanOf = (
  rowIndex: number,
  colId: string,
  api: GridApi<BreakdownRow>
): RowSpanRange | null => {
  if (colId !== 'item') return null;
  const key = api.getDisplayedRowAtIndex(rowIndex)?.data?.itemKey;
  if (key == null) return null;
  const sameAt = (i: number) =>
    api.getDisplayedRowAtIndex(i)?.data?.itemKey === key;
  let first = rowIndex;
  let last = rowIndex;
  while (first > 0 && sameAt(first - 1)) first--;
  while (sameAt(last + 1)) last++;
  return [first, last];
};

// 項目の区切り（差額の行の下）。金額　計の下は二重線、最後の項目は引かない
const rowClassRules = {
  'border-b-blue-400!': (p: RowClassParams<BreakdownRow>) =>
    !!p.data?.isItemEnd && !p.data.isGrandTotal,
  'border-b-4! border-double! border-b-blue-400!': (
    p: RowClassParams<BreakdownRow>
  ) => !!p.data?.isItemEnd && p.data.isGrandTotal,
};

export function PaymentAmountBreakdownTable({
  items,
  ariaLabel,
  className,
  dataSourceColumns = WITH_INVOICE_DATA_SOURCE_COLUMNS,
  view: viewProp,
}: PaymentAmountBreakdownTableProps) {
  const [ownView, setOwnView] = useState<BreakdownView>('tax');
  const view = viewProp ?? ownView;
  // 表の枠を列の幅まで縮めて中央に置く（集計表 → 02 §7「集計表の幅と高さ」。UI/UX UX-283）
  const centered = useCenterGridToColumns();
  // 項目の列（まとめたセル）から始めたドラッグでも、範囲選択を広げてコピーできるようにする
  const spannedDrag = useSpannedCellRangeDrag(itemSpanOf);

  // 行（総計〔金額　計〕を先頭にする。UI/UX分科会 第3回 決定20）
  const rowData = useMemo<BreakdownRow[]>(() => {
    const ordered = [
      ...items.filter((item) => item.isGrandTotal),
      ...items.filter((item) => !item.isGrandTotal),
    ];
    return ordered.flatMap((item, itemIndex) => {
      const cells = breakdownViewCellValues(item, view, dataSourceColumns);
      const itemKey = `${itemIndex}-${item.label}`;
      return KIND_ROWS.map((kind, kindIndex) => ({
        id: `${itemKey}-${kind.key}`,
        itemKey,
        itemLabel: item.label,
        kind: kind.key,
        kindLabel: kind.label,
        isGrandTotal: !!item.isGrandTotal,
        isItemEnd:
          kindIndex === KIND_ROWS.length - 1 && itemIndex < ordered.length - 1,
        values: cells[kind.key],
      }));
    });
  }, [items, view, dataSourceColumns]);

  // 列（項目・区分・合計・内訳）。内訳の列は切替で選んだものだけ
  const columnDefs = useMemo<ColDef<BreakdownRow>[]>(() => {
    const breakdownColumns: readonly string[] =
      view === 'tax' ? TAX_DISPLAY_COLUMNS : dataSourceColumns;
    return [
      {
        colId: 'item',
        headerName: '項目',
        field: 'itemLabel',
        // 項目の3行をまとめて1セルにする（公式のセル結合）
        spanRows: isSameItem,
        // セル結合した左寄せのラベルは縦の中央に置く共通クラス（→ 02 §6・08）
        cellClass: 'cell-left-vmiddle bg-white font-bold',
        minWidth: 120,
      },
      {
        colId: 'kind',
        headerName: '区分',
        field: 'kindLabel',
        cellClass: (p) =>
          cn(
            'text-center',
            p.data && kindBgClass(p.data.kind),
            KIND_ROWS.find((k) => k.key === p.data?.kind)?.labelClass
          ),
        minWidth: 64,
      },
      // 合計の列は常に出す。左は線・右は二重線で内訳と区切る
      amountColumn(
        'total',
        '合計',
        0,
        'border-l-slate-400! border-r-4! border-double! border-r-slate-500!'
      ),
      ...breakdownColumns.map((name, i) =>
        amountColumn(`breakdown-${name}`, name, i + 1)
      ),
    ];
  }, [view, dataSourceColumns]);

  const defaultColDef = useMemo<ColDef>(
    () => ({
      ...GRID_DEFAULT_COL_DEF,
      // 行と列が決まった小さな集計表のため、並べ替え・絞り込み・列の入れ替え・幅の変更はしない
      sortable: false,
      filter: false,
      resizable: false,
      suppressMovable: true,
    }),
    []
  );

  return (
    <div className={cn('space-y-2', className)}>
      {/* 内訳の切替（表のすぐ上の左。合計の列は常に出し、選んだ内訳の列だけを並べる）。
          画面が view を渡すときは画面の側（カードの見出し）に置くため出さない */}
      {viewProp === undefined && (
        <div className="flex">
          <BreakdownViewToggle
            value={ownView}
            onChange={setOwnView}
            ariaLabel={`${ariaLabel}の内訳`}
          />
        </div>
      )}
      {/* 表は列の幅で中央に置き、高さは行の数に合わせる（UI/UX UX-188・UX-283） */}
      <div
        className={`payment-amount-breakdown-grid ${CENTERED_GRID_FRAME_CLASS}`}
        {...centered.frameProps}
        role="region"
        aria-label={ariaLabel}
      >
        {/* 規約例外（集計表）：項目×区分の行と列が決まった合計表で、並べ替え・列の幅・並びを変えられないため、件数表示（statusBar）と列の状態の保存（useGridColumnState）は付けない */}
        <AgGridReact<BreakdownRow>
          className="grid-summary-table"
          rowData={rowData}
          getRowId={(p) => p.data.id}
          columnDefs={columnDefs}
          defaultColDef={defaultColDef}
          rowClassRules={rowClassRules}
          enableCellSpan={true}
          suppressMovableColumns={true}
          domLayout="autoHeight"
          // 絞り込みは付けない（defaultColDef の filter: false。型による列タイプも止める）
          columnTypes={GRID_NO_FILTER_COLUMN_TYPES}
          {...GRID_BASE_PROPS}
          onGridReady={centered.onGridReady}
          {...spannedDrag.gridProps}
        />
      </div>
    </div>
  );
}
