// 計画単位ビューの商品分類の列（2026-12-01。チェックが左へずれる不具合の直し）
// ・チェックボックスのエディタを開くキーを grid に渡さない（suppressKeyboardEvent）
// ・セルの余白を押したときは、今の値から切り替える（onCellClicked）
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  CellClickedEvent,
  ColDef,
  SuppressKeyboardEventParams,
} from 'ag-grid-community';
import type { PlanUnitMemberRow } from './distributionRetailer.types';
import { PRODUCT_CLASS_OPTIONS, productClassColumnId } from './constants';
import { planUnitColumnDefs } from './utilsPlanUnitColumns';

// 列の定義から商品分類の列（列グループ「商品分類」の子）を取り出す
const productClassColumns = (): ColDef<PlanUnitMemberRow>[] =>
  planUnitColumnDefs().flatMap((c) =>
    'children' in c && c.headerName === '商品分類'
      ? (c.children as ColDef<PlanUnitMemberRow>[])
      : []
  );

// suppressKeyboardEvent に渡す値（使うのは event と column.isCellEditable だけ）
const keyParams = (
  key: string,
  editable: boolean,
  mods: { ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean } = {}
): SuppressKeyboardEventParams<PlanUnitMemberRow> =>
  ({
    event: { key, ctrlKey: false, altKey: false, metaKey: false, ...mods },
    column: { isCellEditable: () => editable },
    node: {},
    editing: false,
  }) as unknown as SuppressKeyboardEventParams<PlanUnitMemberRow>;

const suppress = (
  key: string,
  editable: boolean,
  mods?: { ctrlKey?: boolean; altKey?: boolean; metaKey?: boolean }
): boolean => {
  const col = productClassColumns()[0];
  return col.suppressKeyboardEvent?.(keyParams(key, editable, mods)) ?? false;
};

describe('商品分類の列（チェックボックス）の定義', () => {
  it('商品分類の数だけ列があり、どれも boolean・同じキーの抑止を持つ', () => {
    const cols = productClassColumns();
    expect(cols.map((c) => c.colId)).toEqual(
      PRODUCT_CLASS_OPTIONS.map((o) => productClassColumnId(o.code))
    );
    for (const c of cols) {
      expect(c.cellDataType).toBe('boolean');
      expect(c.suppressKeyboardEvent).toBe(cols[0].suppressKeyboardEvent);
    }
  });
});

describe('エディタを開くキーを grid に渡さない（suppressKeyboardEvent）', () => {
  it('編集できるセルでは F2・Backspace・文字のキー・Space を grid に渡さない', () => {
    for (const key of ['F2', 'Backspace', 'a', '1', ' ']) {
      expect(suppress(key, true)).toBe(true);
    }
  });
  it('移動・確定・取消・Delete と、Ctrl／Alt／Meta 付きのキーは grid に渡す', () => {
    for (const key of [
      'ArrowRight',
      'ArrowDown',
      'Tab',
      'Enter',
      'Escape',
      'Delete',
      'Home',
    ]) {
      expect(suppress(key, true)).toBe(false);
    }
    expect(suppress('c', true, { ctrlKey: true })).toBe(false);
    expect(suppress('v', true, { ctrlKey: true })).toBe(false);
    expect(suppress('z', true, { ctrlKey: true })).toBe(false);
    expect(suppress('y', true, { ctrlKey: true })).toBe(false);
    expect(suppress('a', true, { altKey: true })).toBe(false);
    expect(suppress('c', true, { metaKey: true })).toBe(false);
  });
  it('編集できないセル（参照のみ・計画終了済み）では何も抑えない（前と同じく grid に任せる）', () => {
    for (const key of ['F2', 'Backspace', 'a', ' ', 'Delete', 'Enter']) {
      expect(suppress(key, false)).toBe(false);
    }
  });
});

describe('セルの余白を押したときの切り替え（onCellClicked）', () => {
  // テストは node で動くため、DOM の Element を仮に置く（押した所がチェックボックスかの判定に使う）
  class FakeElement {
    constructor(private readonly isCheckbox: boolean) {}
    closest(): object | null {
      return this.isCheckbox ? {} : null;
    }
  }
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const row: PlanUnitMemberRow = {
    id: 'dr-x',
    tertiaryWholesalerCode: '',
    tertiaryWholesalerName: '',
    primaryWholesalerCode: '',
    primaryWholesalerName: '',
    salesRepName: '',
    planStartMonth: '2026/04',
    planEndMonth: '4000/12',
    additionalBillingLabel: '',
    isOutOfPeriod: false,
  };
  const click = (opts: {
    eventValue: boolean;
    currentValue: boolean;
    canEdit?: boolean;
    onCheckbox?: boolean;
    planEndMonth?: string;
  }) => {
    vi.stubGlobal('Element', FakeElement);
    const setDataValue = vi.fn();
    const column = {};
    const e = {
      data: { ...row, planEndMonth: opts.planEndMonth ?? row.planEndMonth },
      value: opts.eventValue,
      context: { canEdit: opts.canEdit ?? true },
      event: { target: new FakeElement(opts.onCheckbox ?? false) },
      node: { setDataValue },
      column,
      api: { getCellValue: () => opts.currentValue },
    } as unknown as CellClickedEvent<PlanUnitMemberRow>;
    productClassColumns()[0].onCellClicked?.(e);
    return { setDataValue, column };
  };

  it('押した時点の値（e.value）ではなく、今の値から切り替える（間を空けずに 2 回押しても 2 回分変わる）', () => {
    const a = click({ eventValue: true, currentValue: false });
    expect(a.setDataValue).toHaveBeenCalledWith(a.column, true);
    const b = click({ eventValue: true, currentValue: true });
    expect(b.setDataValue).toHaveBeenCalledWith(b.column, false);
  });
  it('チェックボックスそのものを押したときは何もしない（AG Grid の標準の切替だけ）', () => {
    expect(
      click({ eventValue: true, currentValue: true, onCheckbox: true })
        .setDataValue
    ).not.toHaveBeenCalled();
  });
  it('参照のみの権限・計画終了済みの行では何もしない', () => {
    expect(
      click({ eventValue: true, currentValue: true, canEdit: false })
        .setDataValue
    ).not.toHaveBeenCalled();
    expect(
      click({ eventValue: true, currentValue: true, planEndMonth: '2026/06' })
        .setDataValue
    ).not.toHaveBeenCalled();
  });
});
