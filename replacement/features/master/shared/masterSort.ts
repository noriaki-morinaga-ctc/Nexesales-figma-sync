// 型1 マスタメンテ画面の一覧の既定の並び順（2026-11-25 Q&A QC-026 の回答。修正依頼 SR-022）。
// 本番は SQL の ORDER BY に当たる。モックは一覧に渡す行の並びで付け、AG Grid の初期ソート（列定義の sort）は使わない
// （列の見出しにソートの印を出さない。朝比奈 2026-11-24）。masterUtils.ts の行数を増やさないよう分けた（→ 03 ファイルと関数の大きさ）

import type {
  MasterFieldDef,
  MasterRow,
  MasterScreenDef,
  MasterSortKey,
} from './masterTypes';
import {
  businessKeyOf,
  fieldByKey,
  latestGenerationByKey,
} from './masterUtils';

/** 一覧の既定の並び順（defaultSort。無ければ defaultSortKey の昇順。どちらも無ければ空＝データの並びのまま） */
export const defaultSortOf = (def: MasterScreenDef): MasterSortKey[] =>
  def.defaultSort ??
  (def.defaultSortKey ? [{ key: def.defaultSortKey, dir: 'asc' }] : []);

/** 並び順の比較に使う値（数値の項目は数値、それ以外は文字列＝combo／select はコード値。値が無いときは null） */
const sortValueOf = (
  field: MasterFieldDef | undefined,
  row: Record<string, unknown>
): number | string | null => {
  if (!field) return null;
  const v = row[field.key];
  if (v === null || v === undefined || v === '') return null;
  return field.kind === 'number' ? Number(v) : String(v);
};

/** 昇順で比べる（値が無いものは最も大きい値として扱う＝PostgreSQL の既定と同じく、昇順は末尾・降順は先頭） */
const compareSortValues = (
  a: number | string | null,
  b: number | string | null
): number => {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
};

/**
 * 一覧の既定の並び順で行を並べる（Q&A QC-026。本番は SQL の ORDER BY）。
 * AG Grid の初期ソートは使わず、一覧に渡す行の並びで付ける（列の見出しにソートの印を出さない。朝比奈 2026-11-24）。
 * 指定が無い画面は渡された行の並びのまま返す。
 * 世代管理のマスタは、業務キーごとに最新世代（適用開始が最も新しい世代）の行の値で並べ、
 * 同じ業務キーの中は最新世代 → 過去の世代（適用開始の新しい順）にする（展開したときの並び）
 */
export const sortRowsByDefault = (
  def: MasterScreenDef,
  rows: MasterRow[]
): MasterRow[] => {
  const keys = defaultSortOf(def);
  if (keys.length === 0) return rows;
  const gen = def.generation;
  const latest = gen ? latestGenerationByKey(def, rows) : undefined;
  const groupOf = (row: MasterRow): string =>
    gen ? businessKeyOf(def, row) : row.id;
  // 並べる基準の行（世代管理は業務キーの最新世代の行）
  const baseOf = (row: MasterRow): MasterRow =>
    latest?.get(groupOf(row)) ?? row;
  // 値が同じときは元の並び（業務キーは最初に現れた位置）を保つ
  const firstIndex = new Map<string, number>();
  const rowIndex = new Map<string, number>();
  rows.forEach((row, i) => {
    rowIndex.set(row.id, i);
    if (!firstIndex.has(groupOf(row))) firstIndex.set(groupOf(row), i);
  });
  const compareByKeys = (a: MasterRow, b: MasterRow): number => {
    for (const k of keys) {
      const field = fieldByKey(def, k.key);
      const c = compareSortValues(sortValueOf(field, a), sortValueOf(field, b));
      if (c !== 0) return k.dir === 'desc' ? -c : c;
    }
    return 0;
  };
  return [...rows].sort((a, b) => {
    const byKeys = compareByKeys(baseOf(a), baseOf(b));
    if (byKeys !== 0) return byKeys;
    const ga = groupOf(a);
    const gb = groupOf(b);
    if (ga !== gb) return (firstIndex.get(ga) ?? 0) - (firstIndex.get(gb) ?? 0);
    if (gen) {
      // 同じ業務キーの中：最新世代 → 適用開始の新しい順
      const la = latest?.get(ga)?.id === a.id;
      const lb = latest?.get(gb)?.id === b.id;
      if (la !== lb) return la ? -1 : 1;
      const sa = String(a[gen.startKey] ?? '');
      const sb = String(b[gen.startKey] ?? '');
      if (sa !== sb) return sa < sb ? 1 : -1;
    }
    return (rowIndex.get(a.id) ?? 0) - (rowIndex.get(b.id) ?? 0);
  });
};
