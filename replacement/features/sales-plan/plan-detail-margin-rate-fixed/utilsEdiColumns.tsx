// 計画詳細(マージン率固定)：明細表の実販EDI（実販FACT）の突合に関わる列・セルの見せ方（補足8-7.EDI反映 マッチングUI）。
// 判定は utilsEdiMatching.ts、状態と操作は useEdiMatching.ts。

import type {
  CellClassParams,
  CellStyle,
  ColDef,
  ICellRendererParams,
  IRowDragItem,
  ITooltipParams,
  RowDragCallbackParams,
  ValueGetterParams,
} from 'ag-grid-community';
import { Undo2 } from 'lucide-react';

import {
  GRID_COLORS,
  copySourceLeftBorder,
  copySourceLegendItems,
  requiredEmptyCellStyle,
  withLegendHeader,
} from '@/components/grid';
import { Badge } from '@/components/ui/badge';
import type { EdiMatchStatus, ProductData } from '@/types/salesPlanRetail';

import {
  EDI_BREAKDOWN_DESCRIPTION,
  EDI_BREAKDOWN_LABEL,
  EDI_MARKER_LABELS,
  EDI_STATUS_DESCRIPTIONS,
  ediPriceDiffText,
  formatEdiPrice,
  isAddedByEdiRow,
  isEdiBreakdownRow,
  isEdiPriceDifferent,
} from './utilsEdiMatching';

type CellStyleFn = (
  params: CellClassParams<ProductData>
) => CellStyle | undefined;

type TooltipFn = (params: ITooltipParams<ProductData>) => string | undefined;

// 明細表の context に渡す、突合の操作（useEdiMatching が作る）
export interface EdiMatchGridContext {
  // 行頭の「取消」：突合の取消の確認を出す
  onRequestCancelEdiMatch: (row: ProductData) => void;
  // 追加の行のツールチップ（一致する計画納価が無いことと突合先の候補）
  addedRowHintOf: (row: ProductData) => string;
}

// 行頭マーカーのバッジの色（文字と枠。白地）。自動＝緑／手動＝紫／追加＝赤（補足8-7 図1-1・1-2）。
const EDI_MARKER_BADGE_CLASS: Record<EdiMatchStatus, string> = {
  auto1: 'border-green-600 bg-white text-green-700',
  auto2: 'border-green-600 bg-white text-green-700',
  auto3: 'border-green-600 bg-white text-green-700',
  manual: 'border-violet-600 bg-white text-violet-700',
  added: 'border-red-600 bg-white text-red-700',
  // 閾値＝オレンジ（計画納価の色塗りのアラートと同じ系統。補足8-6 図4-2〜4-4）
  threshold: 'border-amber-600 bg-white text-amber-700',
};

// 内訳行のバッジ：グレー（表示だけの行。補足8-6 図4-3）
const EDI_BREAKDOWN_BADGE_CLASS = 'border-gray-400 bg-white text-gray-600';

const hasValue = (value: unknown): boolean => String(value ?? '').trim() !== '';

// 行頭マーカーの列（補足8-7 ②）。計画行は突合の状態（自動・手動・追加）を出し、保存前に手動で突合した行には「取消」を置く。
// 追加の行には、計画行へドラッグして突合するためのハンドル（AG Grid 公式の rowDrag）も出す。
// コピー由来カラーバー（明細コピー・明細追加の左端の帯）も左端のこの列に付け、帯の凡例はこの列の見出しのツールチップで出す
//（この画面は参照ペイン無し。→ 02 §10.1・UI/UX分科会 第3回 決定15・UX-190）。
export const buildEdiMarkerColumn = (
  baseCellStyle: CellStyleFn
): ColDef<ProductData> =>
  withLegendHeader<ColDef<ProductData>>(
    {
      headerName: 'EDI',
      colId: 'ediMarker',
      // 手動の行はバッジと取消ボタンが並ぶ。内訳の開閉の印（▶）の場所も全行で空く（バッジの左端をそろえるため）。
      // localStorage に保存済みの狭い幅が復元されても取消ボタンが見切れないよう、minWidth も同じ値にする。
      width: 120,
      minWidth: 120,
      cellClass: 'cell-center',
      sortable: false,
      headerTooltip:
        'EDI[自動表示]実販FACT（実販EDI）の突合の状態。自動＝反映ルールで自動で反映／手動＝担当者が突合（保存するまでは取消で戻せる）／追加＝一致する計画納価が無いため、実販EDIの反映で追加した行（入力するか、同じサマリ商品の計画行へドラッグして突合する）',
      // 追加の行だけドラッグできる（ドロップした計画行へ突合する。行は動かさない＝rowDragManaged なし）
      rowDrag: (params: RowDragCallbackParams<ProductData>) =>
        isAddedByEdiRow(params.data) && !params.node.rowPinned,
      rowDragText: (params: IRowDragItem) => {
        const row = params.rowNode?.data as ProductData | undefined;
        return `${row?.summaryProduct ?? ''}（EDI納価 ${formatEdiPrice(
          row?.ediPrice
        )}）を計画行へ突合`;
      },
      // 文言をセルの値にしてフィルタ・コピー・出力でも使えるようにする
      valueGetter: (params: ValueGetterParams<ProductData>) => {
        if (params.node?.rowPinned) return '';
        if (isEdiBreakdownRow(params.data)) return EDI_BREAKDOWN_LABEL;
        const status = params.data?.ediMatchStatus;
        return status ? EDI_MARKER_LABELS[status] : '';
      },
      tooltipValueGetter: (params: ITooltipParams<ProductData>) => {
        if (params.node?.rowPinned || !params.data) return undefined;
        if (isEdiBreakdownRow(params.data)) return EDI_BREAKDOWN_DESCRIPTION;
        if (isAddedByEdiRow(params.data)) {
          return (params.context as EdiMatchGridContext).addedRowHintOf(
            params.data
          );
        }
        const status = params.data.ediMatchStatus;
        return status ? EDI_STATUS_DESCRIPTIONS[status] : undefined;
      },
      cellStyle: (params: CellClassParams<ProductData>) => ({
        ...(baseCellStyle(params) || {}),
        ...copySourceLeftBorder(params.data?._copySource),
      }),
      // 閾値内で反映した実販EDIの内訳行の開閉（公式の agGroupCellRenderer。treeData の子を持つ
      // 閾値の行にだけ ▶／▼ が出る → 補足8-6 図4-3）。showRowGroup で開閉を受け持つ列にする
      // （付けないと印が出ない）。バッジ・取消は innerRenderer で今までどおり出す。件数「(2)」は出さない。
      showRowGroup: true,
      cellRenderer: 'agGroupCellRenderer',
      cellRendererParams: {
        suppressCount: true,
        innerRenderer: EdiMarkerCell,
      },
    },
    copySourceLegendItems({ showReference: false })
  );

// 行頭マーカーのセルの中身：突合の状態のバッジ（内訳行は「内訳」）と、保存前に手動で突合した行の取消
function EdiMarkerCell(params: ICellRendererParams<ProductData>) {
  const row = params.data;
  if (!row || params.node.rowPinned) return null;
  if (isEdiBreakdownRow(row)) {
    return (
      <Badge variant="outline" className={EDI_BREAKDOWN_BADGE_CLASS}>
        {EDI_BREAKDOWN_LABEL}
      </Badge>
    );
  }
  const status = row.ediMatchStatus;
  if (!status) return null;
  const badge = (
    <Badge variant="outline" className={EDI_MARKER_BADGE_CLASS[status]}>
      {EDI_MARKER_LABELS[status]}
    </Badge>
  );
  // 取消は保存するまで（保存前に突合した行だけ取消を出す）
  if (status !== 'manual' || !row._ediMatchUnsaved) return badge;
  return (
    <span className="inline-flex items-center gap-1">
      {badge}
      <button
        type="button"
        onClick={() =>
          (params.context as EdiMatchGridContext).onRequestCancelEdiMatch(row)
        }
        className="p-1 rounded transition-colors text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:ring-2 focus:ring-blue-500 focus:outline-none"
        aria-label={`${row.summaryProduct}の突合を取消`}
        title="突合を取消"
      >
        <Undo2 className="w-4 h-4" />
      </button>
    </span>
  );
}

// 突合できていないEDI納価のセルか（計画納価が空欄のまま実販EDIを反映した行＝追加の行など）。
// 赤の塗りに使う。
// 内訳行は計画納価を持たない表示だけの行のため除く（補足8-6 ④）。
export const isEdiPriceMismatch = (row: ProductData | undefined): boolean =>
  !isEdiBreakdownRow(row) &&
  hasValue(row?.ediPrice) &&
  !hasValue(row?.planPrice);

// EDI納価のセルを赤の塗りにするか：計画納価と結び付いていない行（上）と、閾値内で反映した行
// （計画納価と違うEDI納価を平均で出すため、補足8-6 図4-2〜4-4 のとおり赤で気づかせる）。
const isEdiPriceRedFill = (row: ProductData | undefined): boolean =>
  isEdiPriceMismatch(row) || row?.ediMatchStatus === 'threshold';

// EDI反映のセル（補足8-7 図1-1・1-2）：
// ・計画納価が空欄のまま実販EDIを反映した行（追加の行）は、赤の塗りで計画納価と結び付いていないことを知らせる
// ・計画行に反映済みのEDI納価は薄い緑（反映済み）。計画納価と違う（手動で突合した）ときは太字にする
export const ediPriceCellStyle =
  (baseCellStyle: CellStyleFn): CellStyleFn =>
  (params) => {
    const base = baseCellStyle(params);
    if (!base) return base;
    const row = params.data;
    if (!hasValue(row?.ediPrice)) return base;
    if (isEdiPriceRedFill(row)) {
      return {
        ...base,
        backgroundColor: GRID_COLORS.ediMismatchBg,
        color: GRID_COLORS.ediMismatchText,
        fontWeight: 'bold',
      };
    }
    return {
      ...base,
      backgroundColor: GRID_COLORS.ediReflectedBg,
      color: GRID_COLORS.ediReflectedText,
      ...(isEdiPriceDifferent(row?.planPrice, row?.ediPrice)
        ? { fontWeight: 'bold' }
        : {}),
    };
  };

// 計画納価のセル：計画納価とEDI納価が違う行（手動で突合した行など）は塗りで残す（補足8-7 ③。
// 閾値内で反映したときのアラートと同じ見せ方。以前の「差が±1.00以上なら赤字・太字」を置き換えた）。
export const withEdiPriceDiffFill =
  (baseCellStyle: CellStyleFn): CellStyleFn =>
  (params) => {
    const base = baseCellStyle(params);
    if (!base) return base;
    return isEdiPriceDifferent(params.data?.planPrice, params.data?.ediPrice)
      ? {
          ...base,
          backgroundColor: GRID_COLORS.ediPriceDiffBg,
          fontWeight: 'bold',
        }
      : base;
  };

// 計画納価のツールチップ：EDI納価と違うときは差を出す（違わないときは列の既定のツールチップ）
export const planPriceEdiTooltip =
  (fallback: TooltipFn): TooltipFn =>
  (params) => {
    const row = params.data;
    if (
      !params.node?.rowPinned &&
      isEdiPriceDifferent(row?.planPrice, row?.ediPrice)
    ) {
      return `計画納価 ${formatEdiPrice(row?.planPrice)}／EDI納価 ${formatEdiPrice(
        row?.ediPrice
      )}（差 ${ediPriceDiffText(row?.planPrice, row?.ediPrice)}）\n計画納価とEDI納価が違います。突合しても計画納価は書き換えません。`;
    }
    return fallback(params);
  };

// 実販EDIの反映で追加した行（追加の行）の入力・選択欄が空欄のときは、必須未入力の強調を付ける
// （補足8-1 ルール④：商品区分・販促区分・計画函数・納価・売価は空欄で追加され、担当者が入力する → 02 §7.1.5）。
export const withAddedRowRequired =
  (field: keyof ProductData, baseCellStyle: CellStyleFn): CellStyleFn =>
  (params) => {
    const base = baseCellStyle(params);
    if (!base) return base;
    const row = params.data;
    return row?.ediMatchStatus === 'added' && !hasValue(row?.[field])
      ? requiredEmptyCellStyle(base)
      : base;
  };
