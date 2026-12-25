// エラー表示の見本：入力チェックと明細の行の処理（画面に依らない純粋な関数）。
// 中身はアーキ用リポジトリ（nextsales-frontend）の見本ページ src/features/dev-sample/error-rows.ts と同じ。

/** 明細の行 */
export interface ErrorSampleRow {
  /** 明細 No */
  no: number;
  /** 商品の名前 */
  name: string;
  /** 数量（空のときは null） */
  qty: number | null;
  /** 更新者 */
  ksnsha: string;
}

// 数量の下限・上限
const QTY_MIN = 1;
const QTY_MAX = 999;
// 予算額の形（9 桁以内の数字）
const BUDGET_PATTERN = /^\d{1,9}$/;
// 数字だけの文字の形
const DIGITS_PATTERN = /^\d+$/;
// 数量が範囲の外のときと、整数でないときのメッセージ
const QTY_RANGE_MESSAGE = `数量は ${QTY_MIN} 以上 ${QTY_MAX} 以下の整数で入力してください。`;

/** 計画名の入力チェック。エラーが無いときは null を返す */
export function planNameError(value: string): string | null {
  return value.trim() === '' ? '計画名を入力してください。' : null;
}

/** 予算額の入力チェック。空は通す。エラーが無いときは null を返す */
export function budgetError(value: string): string | null {
  if (value === '' || BUDGET_PATTERN.test(value)) return null;
  return '予算額は 9 桁以内の数字で入力してください。';
}

/** 数量の入力チェック。エラーが無いときは null を返す */
export function qtyError(qty: number | null): string | null {
  if (qty === null) return '数量を入力してください。';
  return qty < QTY_MIN || qty > QTY_MAX ? QTY_RANGE_MESSAGE : null;
}

/** 値を数量にする。整数でないとき（小数、数字でない文字）は null を返す */
export function toQty(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  if (typeof value === 'string' && DIGITS_PATTERN.test(value)) {
    return Number(value);
  }
  return null;
}

/**
 * 入力欄に入れた数量（文字）の入力チェック。エラーが無いときは null を返す。
 * 空は入力を促し、整数でない値（小数、負の数）と範囲の外の値は範囲のメッセージにする
 */
export function qtyTextError(value: string): string | null {
  if (value.trim() === '') return qtyError(null);
  const qty = toQty(value);
  return qty === null ? QTY_RANGE_MESSAGE : qtyError(qty);
}

/**
 * 入力している途中に、入力欄に出すエラーを返す（画面設計標準「エラーチェック」）。
 * 入力の途中で新しいエラーは出さず、出ているエラーは値を直したときに消す。
 * shown は今出しているメッセージ、checked は入力した値を調べた結果
 */
export function errorWhileTyping(
  shown: string | null,
  checked: string | null
): string | null {
  return shown === null ? null : checked;
}

/** 明細の 1 行を差し替えた行の並びを返す。元の並びは変えない */
export function replaceRow(
  rows: readonly ErrorSampleRow[],
  no: number,
  patch: Partial<ErrorSampleRow>
): ErrorSampleRow[] {
  return rows.map((row) => (row.no === no ? { ...row, ...patch } : row));
}

/** 明細に、数量が空の行（必須の空欄）があるか */
export function hasEmptyQty(rows: readonly ErrorSampleRow[]): boolean {
  return rows.some((row) => row.qty === null);
}

/** 一覧のセルで数量を確定した結果（値を入れるか、元の値に戻してメッセージを出すか） */
export type QtyEditResult =
  | { kind: 'set'; qty: number | null }
  | { kind: 'reject'; message: string };

/**
 * 一覧のセルで確定した数量の値を調べる（入力と貼り付けのどちらも）。
 * 空は必須の空欄として入れ、数字でない値と範囲の外の値は元の値に戻すよう返す
 */
export function qtyEdit(value: unknown): QtyEditResult {
  if (value === null || value === undefined || value === '') {
    return { kind: 'set', qty: null };
  }
  const qty = toQty(value);
  const message = qty === null ? QTY_RANGE_MESSAGE : qtyError(qty);
  return message === null ? { kind: 'set', qty } : { kind: 'reject', message };
}

/** 一覧に出すサーバーのエラー（チェックエラーと更新競合）。セルごとと行ごとに持つ */
export interface GridErrors {
  /** セルのエラー。キーは cellKey の値、値はメッセージ */
  cells: ReadonlyMap<string, string>;
  /** 行のエラー。キーは明細 No、値はメッセージ */
  rows: ReadonlyMap<number, string>;
}

/** 一覧にサーバーのエラーが無い状態 */
export const NO_GRID_ERRORS: GridErrors = { cells: new Map(), rows: new Map() };

/** セルのエラーのキー（明細 No と列の名前） */
export function cellKey(no: number, field: string): string {
  return `${no}:${field}`;
}

/** セルに出すサーバーのエラーのメッセージを返す。エラーが無いときは null を返す */
export function cellErrorMessage(
  errors: GridErrors,
  row: ErrorSampleRow,
  field: string
): string | null {
  return errors.cells.get(cellKey(row.no, field)) ?? null;
}

/** 行に出すエラーのメッセージを返す。エラーが無いときは null を返す */
export function rowErrorMessage(errors: GridErrors, no: number): string | null {
  return errors.rows.get(no) ?? null;
}

/** セルのエラーを 1 つ消した一覧のエラーを返す（値を直したとき）。元のエラーは変えない */
export function clearCellError(
  errors: GridErrors,
  no: number,
  field: string
): GridErrors {
  const cells = new Map(errors.cells);
  cells.delete(cellKey(no, field));
  return { cells, rows: errors.rows };
}
