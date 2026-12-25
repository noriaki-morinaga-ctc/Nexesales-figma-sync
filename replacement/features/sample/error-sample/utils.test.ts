import { describe, expect, it } from 'vitest';
import {
  budgetError,
  cellErrorMessage,
  cellKey,
  clearCellError,
  errorWhileTyping,
  hasEmptyQty,
  NO_GRID_ERRORS,
  planNameError,
  qtyEdit,
  qtyError,
  qtyTextError,
  replaceRow,
  rowErrorMessage,
  toQty,
  type ErrorSampleRow,
  type GridErrors,
} from './utils';

/** 数量が範囲の外のときと、整数でないときのメッセージ */
const QTY_RANGE_MESSAGE = '数量は 1 以上 999 以下の整数で入力してください。';

const ROWS: readonly ErrorSampleRow[] = [
  { no: 1, name: '商品 A', qty: 120, ksnsha: 'sample01' },
  { no: 2, name: '商品 B', qty: 80, ksnsha: 'sample01' },
];

describe('planNameError', () => {
  it('空と空白だけの計画名はエラーにする', () => {
    expect(planNameError('')).toBe('計画名を入力してください。');
    expect(planNameError('   ')).toBe('計画名を入力してください。');
  });

  it('文字のある計画名はエラーにしない', () => {
    expect(planNameError('サンプル計画')).toBeNull();
  });
});

describe('budgetError', () => {
  it('空と 9 桁以内の数字はエラーにしない', () => {
    expect(budgetError('')).toBeNull();
    expect(budgetError('1')).toBeNull();
    expect(budgetError('123456789')).toBeNull();
  });

  it('10 桁以上の数字と、数字でない文字はエラーにする', () => {
    const message = '予算額は 9 桁以内の数字で入力してください。';
    expect(budgetError('1234567890')).toBe(message);
    expect(budgetError('12a')).toBe(message);
    expect(budgetError('-1')).toBe(message);
  });
});

describe('qtyError', () => {
  it('空の数量は、入力を促すエラーにする', () => {
    expect(qtyError(null)).toBe('数量を入力してください。');
  });

  it('下限と上限の数量はエラーにしない', () => {
    expect(qtyError(1)).toBeNull();
    expect(qtyError(999)).toBeNull();
  });

  it('下限より小さい数量と、上限より大きい数量はエラーにする', () => {
    expect(qtyError(0)).toBe(QTY_RANGE_MESSAGE);
    expect(qtyError(-5)).toBe(QTY_RANGE_MESSAGE);
    expect(qtyError(1000)).toBe(QTY_RANGE_MESSAGE);
  });
});

describe('toQty', () => {
  it('整数の数値と、数字だけの文字を数量にする', () => {
    expect(toQty(120)).toBe(120);
    expect(toQty('45')).toBe(45);
  });

  it('数字でない値は null にする', () => {
    expect(toQty('')).toBeNull();
    expect(toQty('12a')).toBeNull();
    expect(toQty(null)).toBeNull();
    expect(toQty(undefined)).toBeNull();
    expect(toQty(Number.NaN)).toBeNull();
    expect(toQty(Number.POSITIVE_INFINITY)).toBeNull();
  });

  it('小数は、数値でも文字でも null にする', () => {
    expect(toQty(1.5)).toBeNull();
    expect(toQty('1.5')).toBeNull();
    expect(toQty(0.1)).toBeNull();
  });
});

describe('qtyTextError', () => {
  it('範囲の中の整数はエラーにしない', () => {
    expect(qtyTextError('1')).toBeNull();
    expect(qtyTextError('999')).toBeNull();
  });

  it('空と空白だけの値は、入力を促すエラーにする', () => {
    expect(qtyTextError('')).toBe('数量を入力してください。');
    expect(qtyTextError('  ')).toBe('数量を入力してください。');
  });

  it('小数と負の数と範囲の外の値は、範囲のメッセージにする', () => {
    expect(qtyTextError('1.5')).toBe(QTY_RANGE_MESSAGE);
    expect(qtyTextError('-5')).toBe(QTY_RANGE_MESSAGE);
    expect(qtyTextError('0')).toBe(QTY_RANGE_MESSAGE);
    expect(qtyTextError('1000')).toBe(QTY_RANGE_MESSAGE);
  });
});

describe('errorWhileTyping', () => {
  it('エラーを出していないときは、入力した値が誤りでもエラーを出さない', () => {
    expect(errorWhileTyping(null, '計画名を入力してください。')).toBeNull();
    expect(errorWhileTyping(null, null)).toBeNull();
  });

  it('エラーを出しているときは、値を直すと消し、直っていなければ出したままにする', () => {
    const shown = '計画名を入力してください。';
    expect(errorWhileTyping(shown, null)).toBeNull();
    expect(errorWhileTyping(shown, shown)).toBe(shown);
  });
});

describe('replaceRow', () => {
  it('明細 No が同じ行だけを差し替え、元の並びは変えない', () => {
    const replaced = replaceRow(ROWS, 2, { qty: 95, ksnsha: 'sample03' });
    expect(replaced).toEqual([
      { no: 1, name: '商品 A', qty: 120, ksnsha: 'sample01' },
      { no: 2, name: '商品 B', qty: 95, ksnsha: 'sample03' },
    ]);
    expect(ROWS[1]).toEqual({
      no: 2,
      name: '商品 B',
      qty: 80,
      ksnsha: 'sample01',
    });
  });

  it('明細 No が無いときは、同じ中身の並びを返す', () => {
    expect(replaceRow(ROWS, 9, { qty: 1 })).toEqual(ROWS);
  });
});

describe('hasEmptyQty', () => {
  it('数量が空の行が無いときは false を返す', () => {
    expect(hasEmptyQty(ROWS)).toBe(false);
  });

  it('数量が空の行が 1 つでもあれば true を返す', () => {
    expect(hasEmptyQty(replaceRow(ROWS, 1, { qty: null }))).toBe(true);
  });
});

describe('qtyEdit', () => {
  it('範囲の中の数量は、その値を入れる', () => {
    expect(qtyEdit(1)).toEqual({ kind: 'set', qty: 1 });
    expect(qtyEdit('999')).toEqual({ kind: 'set', qty: 999 });
  });

  it('空の値は、必須の空欄として入れる', () => {
    expect(qtyEdit('')).toEqual({ kind: 'set', qty: null });
    expect(qtyEdit(null)).toEqual({ kind: 'set', qty: null });
    expect(qtyEdit(undefined)).toEqual({ kind: 'set', qty: null });
  });

  it('範囲の外の数量と数字でない値は、元の値に戻すようメッセージを返す', () => {
    const reject = { kind: 'reject', message: QTY_RANGE_MESSAGE };
    expect(qtyEdit(0)).toEqual(reject);
    expect(qtyEdit('1200')).toEqual(reject);
    expect(qtyEdit('abc')).toEqual(reject);
  });

  it('小数は、数値でも文字でも、元の値に戻すようメッセージを返す', () => {
    const reject = { kind: 'reject', message: QTY_RANGE_MESSAGE };
    expect(qtyEdit(1.5)).toEqual(reject);
    expect(qtyEdit('1.5')).toEqual(reject);
  });
});

const SERVER_ERRORS: GridErrors = {
  cells: new Map([[cellKey(2, 'name'), '取扱が終わった商品です。']]),
  rows: new Map([[1, '承認済みのため、削除できません。']]),
};

describe('cellErrorMessage', () => {
  it('サーバーのエラーがあるセルは、そのメッセージを返す', () => {
    expect(cellErrorMessage(SERVER_ERRORS, ROWS[1], 'name')).toBe(
      '取扱が終わった商品です。'
    );
  });

  it('数量が空のセルでも、サーバーのエラーが無ければ null を返す', () => {
    const row: ErrorSampleRow = { ...ROWS[0], qty: null };
    expect(cellErrorMessage(NO_GRID_ERRORS, row, 'qty')).toBeNull();
  });

  it('エラーが無いセルは null を返す', () => {
    expect(cellErrorMessage(SERVER_ERRORS, ROWS[0], 'name')).toBeNull();
  });
});

describe('rowErrorMessage', () => {
  it('行のエラーがあれば、そのメッセージを返す', () => {
    expect(rowErrorMessage(SERVER_ERRORS, 1)).toBe(
      '承認済みのため、削除できません。'
    );
  });

  it('行のエラーが無ければ null を返す', () => {
    expect(rowErrorMessage(SERVER_ERRORS, 2)).toBeNull();
  });
});

describe('clearCellError', () => {
  it('指定したセルのエラーだけを消し、元のエラーは変えない', () => {
    const cleared = clearCellError(SERVER_ERRORS, 2, 'name');
    expect(cleared.cells.size).toBe(0);
    expect(cleared.rows.size).toBe(1);
    expect(SERVER_ERRORS.cells.size).toBe(1);
  });
});
