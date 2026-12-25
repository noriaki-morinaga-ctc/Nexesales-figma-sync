// 計画詳細(自販機)：数式ガイドで、起点セルから依存セル（オレンジ）と参照セル（緑）を求める（数式の逆引き＋BFS）。
// 販売計画→経費計画への波及（クロスグリッド参照 EXPENSE_CROSS_GRID_REF_MAP）も含める。
// page.tsx から分けた純粋な関数（行のデータを引数で受け取る → 03 ファイルと関数の大きさ）。

import { EXPENSE_CROSS_GRID_REF_MAP } from './constants';
import {
  bfs,
  excelRefToCellId,
  expenseExcelRefToCellId,
  parseFormulaReferences,
} from './utils';

// 表の行（列のキー → 値。数式は `${列}_formula` に持つ）
type FormulaRow = Record<string, unknown>;

// 経費計画の逆依存マップを構築するヘルパー
const buildExpenseReverseMap = (expenseRows: FormulaRow[]) => {
  const reverseMap = new Map<string, Set<string>>();
  expenseRows.forEach((rowData, ri) => {
    Object.entries(rowData).forEach(([key, val]) => {
      if (!key.endsWith('_formula') || !val) return;
      const targetField = key.slice(0, -'_formula'.length);
      const refs = parseFormulaReferences(String(val));
      refs.forEach((ref) => {
        const cellId = expenseExcelRefToCellId(ref);
        if (!cellId) return;
        const srcKey = `${cellId.rowIndex}-${cellId.colId}`;
        if (!reverseMap.has(srcKey)) reverseMap.set(srcKey, new Set());
        reverseMap.get(srcKey)!.add(`${ri}-${targetField}`);
      });
    });
  });
  return reverseMap;
};

// 経費計画内で販売計画のセルを参照している数式セルを収集（クロスグリッド入口）。
// affectedSales を渡した場合は、その販売計画セルを参照している入口のみに絞る。
const getExpenseCrossGridEntries = (
  expenseRows: FormulaRow[],
  affectedSales?: Set<string>
) => {
  const entries: string[] = [];
  expenseRows.forEach((rowData, ri) => {
    Object.keys(rowData).forEach((key) => {
      if (!key.endsWith('_formula') || !rowData[key]) return;
      const formula = String(rowData[key]);
      const matched = Object.entries(EXPENSE_CROSS_GRID_REF_MAP).some(
        ([token, salesId]) =>
          formula.includes(token) &&
          (!affectedSales || affectedSales.has(salesId))
      );
      if (matched) {
        entries.push(`${ri}-${key.slice(0, -'_formula'.length)}`);
      }
    });
  });
  return entries;
};

/**
 * 販売計画の起点セルから依存セルを計算し、経費計画への波及も含めて返す。
 * returns { sales: 販売計画内依存セル[], expense: 経費計画内依存セル[], salesRefs: 販売計画の参照セル[] }
 */
export const salesDependentsFrom = (
  salesRows: FormulaRow[],
  expenseRows: FormulaRow[],
  startKey: string
): { sales: string[]; expense: string[] } => {
  // 販売計画の逆依存マップ
  const salesReverseMap = new Map<string, Set<string>>();
  salesRows.forEach((rowData, ri) => {
    Object.entries(rowData).forEach(([key, val]) => {
      if (!key.endsWith('_formula') || !val) return;
      const targetField = key.slice(0, -'_formula'.length);
      parseFormulaReferences(String(val)).forEach((ref) => {
        const cellId = excelRefToCellId(ref);
        if (!cellId) return;
        const srcKey = `${cellId.rowIndex}-${cellId.colId}`;
        if (!salesReverseMap.has(srcKey))
          salesReverseMap.set(srcKey, new Set());
        salesReverseMap.get(srcKey)!.add(`${ri}-${targetField}`);
      });
    });
  });

  const salesVisited = bfs([startKey], salesReverseMap);
  salesVisited.delete(startKey); // 起点自身は除く

  // 影響を受けた販売計画セル（起点含む）が、経費計画のクロスグリッド参照
  //（当月計画=0-col1 / 予算金額=0-col21 / 前年実績金額=0-col2）に該当する場合、
  // その参照を入口として経費計画への波及を計算する。
  const affectedSales = new Set<string>(salesVisited);
  affectedSales.add(startKey);
  let expenseVisited = new Set<string>();
  const expenseReverseMap = buildExpenseReverseMap(expenseRows);
  const crossEntries = getExpenseCrossGridEntries(expenseRows, affectedSales);
  if (crossEntries.length > 0) {
    expenseVisited = bfs(crossEntries, expenseReverseMap);
  }

  return {
    sales: Array.from(salesVisited),
    expense: Array.from(expenseVisited),
  };
};

/**
 * 経費計画の起点セルから依存セルを計算し、参照している販売計画セルも返す。
 * returns { expense: 経費計画内依存セル[], salesRefs: 販売計画の参照セル[] }
 */
export const expenseDependentsFrom = (
  expenseRows: FormulaRow[],
  startKey: string
): { expense: string[]; salesRefs: string[] } => {
  const expenseReverseMap = buildExpenseReverseMap(expenseRows);
  const expenseVisited = bfs([startKey], expenseReverseMap);
  expenseVisited.delete(startKey);

  // 依存セルの数式が参照している販売計画のセルを収集（緑で表示）
  const salesRefs = new Set<string>();
  expenseRows.forEach((rowData, ri) => {
    Object.keys(rowData).forEach((key) => {
      if (!key.endsWith('_formula') || !rowData[key]) return;
      const targetField = key.slice(0, -'_formula'.length);
      if (!expenseVisited.has(`${ri}-${targetField}`)) return;
      const formula = String(rowData[key]);
      Object.entries(EXPENSE_CROSS_GRID_REF_MAP).forEach(([token, salesId]) => {
        if (formula.includes(token)) salesRefs.add(salesId);
      });
    });
  });

  return {
    expense: Array.from(expenseVisited),
    salesRefs: Array.from(salesRefs),
  };
};
