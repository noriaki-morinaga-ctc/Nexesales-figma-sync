// AG Grid のツールチップの共通部品（tooltipComponent。GRID_DEFAULT_COL_DEF に付く）。
// ・計算式のセル：セルを押して出す数式ガイドの吹き出し（FloatingFormulaTooltip）と同じ濃いグレー地・白文字
//   （背景が白の箇所が多く目立つため。UI/UX分科会 第4回 決定23 → 02 §8「数式のツールチップ」）。
//   計算式のセルかは、計算式の共通フック useFormulaSourceHighlight の tooltipProps が渡す isFormulaCell で決める。
// ・セルの値をそのまま出すツールチップ（文字・数値）：列幅で省略されているときだけ全文を出す（画面設計標準 4.2 ⑥）。
//   注記・説明などセルの値と違う文のツールチップはいつも出す。
//   グローバルの tooltipShowMode は standard（見出しの説明・注記・計算式をいつも出すため）なので、出す時点でここで省略を確かめる
//   （値の関数 tooltipValueGetter はセルを描くときに呼ばれ、マウスの位置が分からないため）。
// ・列見出し：見出しの名前をそのまま出すツールチップ（withHeaderTooltips）は、名前が省略されているときだけ出す。
//   説明のツールチップ（headerTooltip に名前と違う文）はいつも出す。見た目は AG Grid 標準のまま。
import type { Column } from 'ag-grid-community';
import type { CustomTooltipProps } from 'ag-grid-react';

// 計算式の吹き出しの見た目（FloatingFormulaTooltip と共通）
export const FORMULA_TOOLTIP_BOX_CLASS =
  'w-max max-w-[calc(100vw-2rem)] rounded-md bg-gray-800 px-2.5 py-1.5 text-xs leading-normal whitespace-pre-wrap text-gray-50 shadow-lg';

// 要素かその中のどれかが幅で省略されているか（AG Grid の tooltipShowMode: 'whenTruncated' と同じ判定）
const isTruncated = (el: HTMLElement): boolean =>
  [el, ...el.querySelectorAll<HTMLElement>('*')].some(
    (e) => e.scrollWidth > e.clientWidth
  );

// マウスを乗せているセル（一番内側）
function hoveredCell(): HTMLElement | undefined {
  const cells = document.querySelectorAll<HTMLElement>('.ag-cell:hover');
  return cells[cells.length - 1];
}

// ツールチップの文がセルの値そのものか（元の値・表示の文字のどれかと同じ）
function isCellValueText(props: CustomTooltipProps, text: string): boolean {
  const column = props.column as Column | undefined;
  const raw =
    props.node && column
      ? props.api.getCellValue({ rowNode: props.node, colKey: column })
      : undefined;
  const shown = hoveredCell()?.innerText.trim() ?? '';
  return [
    String(raw ?? ''),
    String(props.valueFormatted ?? ''),
    shown,
  ].includes(text.trim());
}

// マウスを乗せている見出しの名前と同じ文か・その名前が省略されているか
function hoveredHeaderLabel(): { text: string; truncated: boolean } | null {
  const label = document.querySelector<HTMLElement>(
    '.ag-header-cell:hover .ag-header-cell-text, .ag-header-group-cell:hover .ag-header-group-text'
  );
  if (!label) return null;
  return { text: label.innerText.trim(), truncated: isTruncated(label) };
}

interface GridTooltipProps extends CustomTooltipProps {
  // 計算式のセルか（useFormulaSourceHighlight の tooltipProps が tooltipComponentParams で渡す）
  isFormulaCell?: (params: CustomTooltipProps) => boolean;
}

export function GridTooltip(props: GridTooltipProps) {
  // value はツールチップの文（tooltipValueGetter の結果）。valueFormatted はセルの表示値なので使わない
  const text = String(props.value ?? '');
  if (!text) return null;
  if (props.location === 'cell') {
    if (props.isFormulaCell?.(props)) {
      return <div className={FORMULA_TOOLTIP_BOX_CLASS}>{text}</div>;
    }
    // セルの値そのものは、省略されていないとき出さない（セル内の部品が省略しているときも拾う）
    const cell = hoveredCell();
    if (isCellValueText(props, text) && !(cell && isTruncated(cell)))
      return null;
  } else {
    const label = hoveredHeaderLabel();
    if (label && label.text === text.trim() && !label.truncated) return null;
  }
  // AG Grid 標準のツールチップのクラス（ag-tooltip）を付け、標準と同じ見た目にする
  return <div className="ag-tooltip">{text}</div>;
}
