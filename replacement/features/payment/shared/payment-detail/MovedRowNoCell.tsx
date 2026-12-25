// 追加口と拡売費の間で移した明細の印（No. 列の番号の右に出すアイコン）。
// 支払詳細(追加口請求書有)の「拡売費処理」（追加口 → 拡売費）・「追加口処理」（拡売費 → 追加口）で
// 移してきた明細を、行の色（薄い紫）ではなくアイコンで示す。色が多すぎて見分けにくいため
// （Figma 支払詳細(追加口請求書有) #67・UI/UX UX-183）。凡例（No. 列の見出しのツールチップ → withLegendHeader）にも同じアイコンを出す。
import { ArrowRightLeft } from 'lucide-react';
import type { CustomCellRendererProps } from 'ag-grid-react';
import type { CellColorLegendItem } from '@/components/grid';

// 移した明細のアイコンと色（文字の色より薄いグレー。背景は塗らない）
export const MOVED_ROW_ICON = ArrowRightLeft;
export const MOVED_ROW_ICON_CLASS = 'h-3.5 w-3.5 shrink-0 text-gray-500';

// 印の説明（No. 列のツールチップ・凡例）。追加口の表＝拡売費から移した明細、拡売費の表＝追加口から移した明細
export const MOVED_FROM_EXPENSE_LABEL = '拡売費から移した明細';
export const MOVED_FROM_ENTRY_LABEL = '追加口から移した明細';

export interface MovedRowNoCellParams {
  // その行が移してきた明細か
  isMoved: (data: unknown) => boolean;
  // アイコンの説明（ツールチップ・読み上げ。例「拡売費から移した明細」）
  label: string;
}

// No. 列のセル：番号と、移してきた明細ならその右にアイコン
export function MovedRowNoCellRenderer(
  props: CustomCellRendererProps & MovedRowNoCellParams
) {
  const text = props.valueFormatted ?? props.value;
  if (!props.isMoved(props.data)) return <>{text}</>;
  const Icon = MOVED_ROW_ICON;
  return (
    <span className="inline-flex items-center gap-1" title={props.label}>
      {text}
      <Icon className={MOVED_ROW_ICON_CLASS} aria-label={props.label} />
    </span>
  );
}

// No. 列の定義に足す cellRenderer・cellRendererParams（`...movedNoColumnProps(判定, 説明)`）
export const movedNoColumnProps = <T,>(
  isMoved: (data: T | undefined) => boolean,
  label: string
) => ({
  cellRenderer: MovedRowNoCellRenderer,
  cellRendererParams: { isMoved, label } as MovedRowNoCellParams,
});

// 追加口の表の No. 列：拡売費から「追加口処理」で移してきた明細（fromExpense）にアイコンを出す
export const ENTRY_MOVED_NO_COLUMN = movedNoColumnProps<{
  fromExpense?: boolean;
}>((data) => !!data?.fromExpense, MOVED_FROM_EXPENSE_LABEL);

// 凡例の項目（色の四角の代わりにアイコンを出す）
export const movedRowLegendItem = (label: string): CellColorLegendItem => ({
  icon: MOVED_ROW_ICON,
  label,
});
