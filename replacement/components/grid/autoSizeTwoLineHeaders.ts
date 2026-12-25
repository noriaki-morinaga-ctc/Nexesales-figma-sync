// 見出しを折り返す表の列の幅を、値に合わせつつ見出しが2段に収まる幅を下限にして自動調整する
// （UI/UX UX-204 → 02 §7「見出しの折り返しと列の幅」）。
// 値だけに合わせる（公式 autoSizeColumns の skipHeader）と、値の短い列（金額・函数など）の
// 見出しが1〜2文字ずつ縦に折り返され、見出し全体が高くなるため。
// 1. 値に合わせて自動調整し（公式 autoSizeColumns の skipHeader）、
// 2. 列ごとに「見出しが2段に収まる幅」（見出しの文字の幅の半分＋1文字＋見出しの左右の余白）を測って、
//    値の幅より広ければその幅にする。改行位置を指定した見出し（headerName の \n）は、いちばん長い段が収まる幅。
// ※ 公式の自動調整は、見出しを折り返す列では見出しを1行で出す幅を測らないため、見出しの文字の幅は
//   画面の見出しと同じ字形（getComputedStyle の font）で測る（canvas の measureText）。
import type {
  Column,
  ColumnGroup,
  ColumnResizedEvent,
  GridApi,
} from 'ag-grid-community';

let canvasContext: CanvasRenderingContext2D | null = null;

// 見出しの文字の字形と左右の余白（画面に出ている見出しから読む。無ければ測らない）。
// 列グループの名前は太字・余白も違うため、列グループの見出しから別に読む
function readHeaderMetrics(
  cellSelector = '.ag-header-cell',
  textSelector = '.ag-header-cell-text'
): { font: string; sidePx: number } | null {
  const text = document.querySelector<HTMLElement>(
    `${cellSelector} ${textSelector}`
  );
  const cell = text?.closest<HTMLElement>(cellSelector);
  if (!text || !cell) return null;
  const cellStyle = getComputedStyle(cell);
  const textStyle = getComputedStyle(text);
  return {
    font: textStyle.font,
    sidePx:
      parseFloat(cellStyle.paddingLeft) +
      parseFloat(cellStyle.paddingRight) +
      parseFloat(textStyle.paddingLeft) +
      parseFloat(textStyle.paddingRight),
  };
}

function textWidth(text: string, font: string): number {
  canvasContext ??= document.createElement('canvas').getContext('2d');
  if (!canvasContext) return 0;
  canvasContext.font = font;
  return canvasContext.measureText(text).width;
}

// 見出しが2段に収まる列の幅（px）
function twoLineHeaderWidth(
  headerName: string,
  metrics: { font: string; sidePx: number }
): number {
  const lines = headerName.split('\n');
  const oneCharPx = textWidth('あ', metrics.font);
  const textPx =
    lines.length > 1
      ? Math.max(...lines.map((line) => textWidth(line, metrics.font)))
      : // 2段に割ると文字の切れ目で少し長くなるため、1文字分を足す
        textWidth(headerName, metrics.font) / 2 + oneCharPx;
  return Math.ceil(textPx + metrics.sidePx + 2);
}

export function autoSizeColumnsWithTwoLineHeaders(
  api: GridApi,
  columns?: (string | Column)[],
  // 見出しの下限までかけ終えたときに1回だけ呼ぶ（列を表の幅へ配る処理を、その後に行うため → useFitColumnsToGridWidth）
  onDone?: () => void
): void {
  if (api.isDestroyed()) return;
  const targets = (columns ?? api.getAllDisplayedColumns())
    .map((c) => (typeof c === 'string' ? api.getColumn(c) : c))
    .filter((c): c is Column => !!c);
  if (!targets.length) {
    onDone?.();
    return;
  }
  // 1. 値の幅。公式の自動調整は、データ型の推定が済む前（行を最初から渡す表の初期表示など）だと
  //    後から非同期で反映されるため、反映された時点（columnResized の source 'autosizeColumns'）で 2. 3. をかける。
  //    同期で反映されたときは autoSizeColumns の中でイベントが来る。値の幅が変わらずイベントが来ないときに
  //    備え、少し待っても来なければその場の幅で 2. 3. をかける（何度かけても同じ幅になる）
  let applying = false;
  let done = false;
  const applyHeaderMinimum = () => {
    if (api.isDestroyed()) return;
    applying = true;
    try {
      applyTwoLineHeaderMinimum(api, targets);
    } finally {
      applying = false;
    }
    if (!done) {
      done = true;
      onDone?.();
    }
  };
  const handleResized = (event: ColumnResizedEvent) => {
    if (applying || event.source !== 'autosizeColumns' || !event.finished)
      return;
    api.removeEventListener('columnResized', handleResized);
    applyHeaderMinimum();
  };
  api.addEventListener('columnResized', handleResized);
  api.autoSizeColumns(targets, true);
  setTimeout(() => {
    if (api.isDestroyed()) return;
    api.removeEventListener('columnResized', handleResized);
    applyHeaderMinimum();
  }, AUTO_SIZE_EVENT_WAIT_MS);
}

// 上・下に固定した行（合計の行など）の値が収まる列の幅（px）。
// 公式の自動調整は固定した行を測らないため、表示する文字（valueFormatter の結果）を固定した行のセルの字形で測る
function pinnedRowsWidth(api: GridApi, column: Column): number {
  const nodes = [
    ...Array.from({ length: api.getPinnedTopRowCount() }, (_, i) =>
      api.getPinnedTopRow(i)
    ),
    ...Array.from({ length: api.getPinnedBottomRowCount() }, (_, i) =>
      api.getPinnedBottomRow(i)
    ),
  ].filter((node) => !!node);
  if (!nodes.length) return 0;
  // 固定した行のセルの字形と左右の余白・線（値はセルそのものに入ることがあるため、その列のセルから読む。
  // 列によって寄せ・余白が違うため、無ければ固定した行のどれかのセル）
  const cell =
    document.querySelector<HTMLElement>(
      `.ag-row-pinned .ag-cell[col-id="${CSS.escape(column.getColId())}"]`
    ) ?? document.querySelector<HTMLElement>('.ag-row-pinned .ag-cell');
  if (!cell) return 0;
  const cellStyle = getComputedStyle(cell);
  const metrics = {
    font: cellStyle.font,
    sidePx:
      parseFloat(cellStyle.paddingLeft) +
      parseFloat(cellStyle.paddingRight) +
      parseFloat(cellStyle.borderLeftWidth) +
      parseFloat(cellStyle.borderRightWidth),
  };
  return Math.max(
    0,
    ...nodes.map((rowNode) => {
      const text = String(
        api.getCellValue({ rowNode, colKey: column, useFormatter: true }) ?? ''
      );
      return text
        ? Math.ceil(textWidth(text, metrics.font) + metrics.sidePx + 2)
        : 0;
    })
  );
}

// 値の自動調整のイベントを待つ時間（ミリ秒）。来なければその場の幅で見出しの下限をかける
const AUTO_SIZE_EVENT_WAIT_MS = 1000;

// 2. 見出しが2段に収まる幅を下限にし、3. 列グループの名前が1行に収まるようにする
function applyTwoLineHeaderMinimum(api: GridApi, targets: Column[]): void {
  const metrics = readHeaderMetrics();
  if (!metrics) return;
  const widths = targets
    .map((column) => {
      const name = api.getDisplayNameForColumn(column, 'header') ?? '';
      return {
        key: column.getColId(),
        current: column.getActualWidth(),
        newWidth: Math.max(
          twoLineHeaderWidth(name, metrics),
          pinnedRowsWidth(api, column)
        ),
      };
    })
    .filter(({ current, newWidth }) => newWidth > current)
    .map(({ key, newWidth }) => ({ key, newWidth }));
  if (widths.length) api.setColumnWidths(widths, true, 'autosizeColumns');
  // 3. 列のまとまり（列グループ）の名前の段は高さが伸びないため、名前が1行で収まるよう、
  //    配下の列の幅の合計が足りなければ、配下のいちばん右の列を広げる（下の段から順に）
  const groupWidths = new Map<string, number>();
  const groupMetrics =
    readHeaderMetrics('.ag-header-group-cell', '.ag-header-group-text') ??
    metrics;
  const walk = (nodes: (Column | ColumnGroup)[] | null) => {
    for (const node of nodes ?? []) {
      if (!('getDisplayedLeafColumns' in node)) continue;
      walk(node.getDisplayedChildren());
      if (node.isPadding()) continue;
      const name = api.getDisplayNameForColumnGroup(node, 'header') ?? '';
      const leaves = node.getDisplayedLeafColumns();
      const last = leaves[leaves.length - 1];
      if (!name || !last) continue;
      // 名前の幅＋余白＋列の境目の線・丸めの分（4px）
      const need = Math.ceil(
        textWidth(name, groupMetrics.font) + groupMetrics.sidePx + 4
      );
      const sum = leaves.reduce(
        (total, c) =>
          total + (groupWidths.get(c.getColId()) ?? c.getActualWidth()),
        0
      );
      if (need > sum) {
        const key = last.getColId();
        groupWidths.set(
          key,
          (groupWidths.get(key) ?? last.getActualWidth()) + need - sum
        );
      }
    }
  };
  walk(api.getAllDisplayedColumnGroups());
  if (groupWidths.size)
    api.setColumnWidths(
      [...groupWidths].map(([key, newWidth]) => ({ key, newWidth })),
      true,
      'autosizeColumns'
    );
}
