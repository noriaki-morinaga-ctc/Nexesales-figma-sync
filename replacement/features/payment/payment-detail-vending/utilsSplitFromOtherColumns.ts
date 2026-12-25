// 支払詳細(自販機)：支払情報サマリの「分割（IN）」「振替（IN）」タブの列の定義（経費明細の列を流用する）。
// utilsDetailColumns.tsx から分けた（→ 03 ファイルと関数の大きさ）。画面は useMemo からこの関数を呼ぶ。

import type { ColDef } from 'ag-grid-community';

import { withHeaderTooltips } from '@/components/grid';

import {
  NON_EDITABLE_CELL_BG,
  SPLIT_FROM_OTHER_HEADER_OVERRIDES,
  SPLIT_FROM_OTHER_HEADER_SUFFIXES,
  SPLIT_SOURCE_INFO_COL_IDS,
  SPLIT_SOURCE_INFO_EXTRA_COLUMN_DEFS,
  SPLIT_SOURCE_INFO_HIDDEN_COL_IDS,
} from './constants';
import type { SplitFromOtherKind } from './paymentDetailVending.types';
import { destFieldValue, groupColumnsByIds } from './utilsRows';

// 支払情報サマリの「分割（IN）」「振替（IN）」タブの列定義（kind＝分割・振替。UI/UX UX-185）。経費明細の列を流用しつつ、
// ・右端アクション列と請求書番号は非表示、参照専用のため全列を入力不可（グレー背景）
// ・分割セット固有列は部署・営業担当者のみ残し、当タブ専用の日付・支払No・支払回数・
//   事業場を加えて第一階層「分割元」「振替元」でまとめ、グリッド右端に配置する
// ・分割案内はグループ対象外の単独列として摘要２の右に置く
// ・項目名が異なる列は SPLIT_FROM_OTHER_HEADER_SUFFIXES（「分割金額」「振替日」など kind で変わる列）と
//   SPLIT_FROM_OTHER_HEADER_OVERRIDES（kind で変わらない列）で改称する
const splitFromOtherHeaderName = (
  col: ColDef,
  kind: SplitFromOtherKind
): string | undefined => {
  const key = col.colId ?? col.field ?? '';
  const suffix = SPLIT_FROM_OTHER_HEADER_SUFFIXES[key];
  return suffix ? `${kind}${suffix}` : SPLIT_FROM_OTHER_HEADER_OVERRIDES[key];
};

export const buildSplitFromOtherColumnDefs = (
  columnDefs: ColDef[],
  kind: SplitFromOtherKind
) => {
  const excludedFields = ['actions', 'invoiceNumber'];
  const baseCols: ColDef[] = columnDefs
    .filter(
      (col) =>
        !excludedFields.includes((col.colId ?? col.field) as string) &&
        !SPLIT_SOURCE_INFO_HIDDEN_COL_IDS.includes(col.colId ?? '')
    )
    .map((col) => {
      const overriddenHeader = splitFromOtherHeaderName(col, kind);
      // 費用負担部署列は経費明細では自部門固定を表示するが、当タブでは分割（振替）元の
      // 部署を表示するため、行の値をそのまま読む valueGetter に差し替える。
      const overriddenValueGetter =
        col.colId === 'splitDestDept'
          ? { valueGetter: destFieldValue('splitDestDept') }
          : {};
      return {
        ...col,
        ...(overriddenHeader ? { headerName: overriddenHeader } : {}),
        ...overriddenValueGetter,
        editable: false,
        cellStyle: { backgroundColor: NON_EDITABLE_CELL_BG },
      };
    });
  // 分割案内（columnDefs 上は末尾）を摘要2（社外用）の直後へ移動する。
  const guideCol = baseCols.find((col) => col.colId === 'splitDestGuide');
  const orderedCols = guideCol
    ? baseCols
        .filter((col) => col.colId !== 'splitDestGuide')
        .flatMap((col) => (col.field === 'note2' ? [col, guideCol] : [col]))
    : baseCols;
  // 分割（振替）元グループの子列順は groupColumnsByIds に渡す配列の並びで決まるため、
  // SPLIT_SOURCE_INFO_COL_IDS の順に並べ替える（当タブ専用列も候補に含める）。
  const sourceInfoPool = [
    ...orderedCols,
    ...SPLIT_SOURCE_INFO_EXTRA_COLUMN_DEFS.map((col) => {
      const overriddenHeader = splitFromOtherHeaderName(col, kind);
      return overriddenHeader ? { ...col, headerName: overriddenHeader } : col;
    }),
  ];
  const sourceInfoCols = SPLIT_SOURCE_INFO_COL_IDS.map((colId) =>
    sourceInfoPool.find((col) => col.colId === colId)
  ).filter((col): col is ColDef => col !== undefined);
  // 対象列を元の位置から取り除き、グリッド右端へまとめて並べる
  // （groupColumnsByIds は最初の対象列の位置にグループを差し込むため、末尾に置けば右端になる）。
  const finalCols = [
    ...orderedCols.filter(
      (col) => !SPLIT_SOURCE_INFO_COL_IDS.includes(col.colId ?? '')
    ),
    ...sourceInfoCols,
  ];
  // 先頭は手売りの同じ表と同じく見出し「No.」の番号の列にする（AG Grid の見出しの無い行番号は使わない → UX-085）
  const noCol: ColDef = {
    headerName: 'No.',
    colId: 'splitFromOtherNo',
    valueGetter: (params) => (params.node?.rowIndex ?? 0) + 1,
    width: 56,
    sortable: false,
    filter: false,
    editable: false,
    cellClass: 'cell-right',
  };
  return groupColumnsByIds(
    withHeaderTooltips([noCol, ...finalCols]),
    SPLIT_SOURCE_INFO_COL_IDS,
    `${kind}元`
  );
};
