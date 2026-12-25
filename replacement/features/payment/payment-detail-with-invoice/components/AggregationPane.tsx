// Todo：朴：C追加口・拡売費支払モック修正中
// 支払詳細(追加口請求書有)画面の「支払情報サマリ」カード。
// 表は Excel「20260710_支払集計画面.xlsx」シート「★支払画面集計修正」に合わせ、
// 表示項目を行、情報の種類（支払・実績情報／販売計画書／差／計画誤差率／前年実績／前年比）を
// 列に置いた縦持ちの構成とする。行の並び順・項目名・計算式は同シートに準拠する。
import { useState, useMemo, type ReactNode } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { ColDef, ColGroupDef, GetRowIdParams } from 'ag-grid-community';
import {
  formatSignedNumber,
  isNegativeDisplay,
} from '@/utils/common/numberFormat';
import {
  GRID_DEFAULT_COL_DEF,
  GRID_EMPTY_TEXT,
  GRID_BASE_PROPS,
  gridFilterContextMenuItems,
  useGridColumnState,
  CENTERED_GRID_FRAME_CLASS,
  useCenterGridToColumns,
  GRID_NUMBER_TEXT_FILTER,
  formulaTooltipProps,
} from '@/components/grid';
import {
  formulaTooltip,
  parseFormulaNumber,
  type FormulaTemplate,
} from '@/components/grid/gridCommon';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { CARD_TITLE_CLASS, GRID_CARD_BODY_CLASS } from '@/styles/commonStyles';
import { SPLIT_AFFECTED_SUMMARY_KEYS } from '@/utils/payment/payment-detail/paymentSummarySplit';
import {
  fillSummaryRowValues,
  convertSummaryCell,
  summaryPayValuesOf,
  type SummaryDetailTotals,
  type SummaryRowKind,
} from '@/utils/payment/payment-detail/paymentSummaryAggregate';
import {
  WITH_INVOICE_ACTUAL_FUNC,
  WITH_INVOICE_SUMMARY_FIXED_VALUES,
} from '@/mocks/payment/payment-detail-with-invoice/paymentDetail';
import type { SplitOutTotal } from '@/utils/payment/payment-detail/additionalEntrySplit';
import {
  SegmentToggle,
  type SegmentToggleOption,
} from '@/components/shared/common/SegmentToggle';
import type { SplitInTab } from '@/types/paymentDetail';
import { HeaderDivider } from '@/components/shared/common/HeaderDivider';
import { SummaryInArea } from '@/features/payment/shared/payment-detail/SummaryInArea';
import { useSummaryDetailHeight } from '@/features/payment/shared/payment-detail/summaryViewHeight';
import { withExpandCollapseHeader } from '@/components/shared/common/expandCollapseHeaderDef';
import { useExpandCollapseHeaderStore } from '@/components/shared/common/useExpandCollapseHeaderStore';
import {} from '@/components/ui/resizable-panel';

// 列（情報の種類）。差＝支払・実績情報−販売計画書、計画誤差率＝差／支払・実績情報、
// 前年比＝支払・実績情報／前年実績。
interface ColDefItem {
  key: string;
  name: string;
  width: number;
  // 金額行で表示単位（円／千円）の換算対象になる列。率の列（計画誤差率・前年比）は対象外。
  convertible?: boolean;
  // 列見出しの補足（Excelの吹き出しに対応）。
  tooltip?: string;
}

const COLS: ColDefItem[] = [
  {
    key: 'pay',
    name: '支払・実績情報',
    width: 104,
    convertible: true,
    tooltip:
      '同商流販売店で支払回数が増える場合は、加算していく（支払先が違う場合も）',
  },
  {
    key: 'plan',
    name: '販売計画書',
    width: 104,
    convertible: true,
    tooltip:
      '販売計画に複数商流がある場合は、支払対象の商流販売店分の計画数値を抽出する',
  },
  { key: 'diff', name: '差', width: 96, convertible: true },
  { key: 'errRate', name: '計画誤差率', width: 88 },
  { key: 'prev', name: '前年実績', width: 104, convertible: true },
  { key: 'yoy', name: '前年比', width: 80 },
];

// 列キー → 列名（列方向の計算式ツールチップの置換に使う）。
const COL_LABELS: Record<string, string> = Object.fromEntries(
  COLS.map((c) => [c.key, c.name])
);

// 列方向の計算式（同じ行の別列を参照する）。→ ★支払画面集計修正 の G／H／J 列。
const COL_FORMULAS: Record<string, FormulaTemplate> = {
  diff: { template: '{pay} − {plan}' },
  errRate: { template: '{diff} ÷ {pay}' },
  yoy: { template: '{pay} ÷ {prev}' },
};

// 算出しない（Excel の「ー」）セルの印。ツールチップの判定に使い、表には値が無い印（灰色の半角「-」）で出す（→ UI/UX UX-080）。
const NOT_APPLICABLE = '算出しない';

// 行（表示項目）。並び順・項目名は ★支払画面集計修正 の D4〜D18 に一致させる。
//   kind        … amount＝金額（表示単位の換算対象）、rate＝率、count＝函数
//   folded      … 「折り畳み」指定の内訳項目（既定では隠し、補助項目トグルで表示する）
//   source      … 実績算出元（実販FACT／支払情報／実績+支払）
//   payFormula  … 支払・実績情報 列の計算式（{key} は同じ列の別項目行を指す）
//   planFormula … 販売計画書・前年実績 列の計算式（計画側は算出経路が異なる項目がある）
//   note        … 空欄になる条件などの補足
type RowKind = SummaryRowKind;
interface RowDefItem {
  key: string;
  label: string;
  kind: RowKind;
  folded?: boolean;
  source: string;
  payFormula?: FormulaTemplate;
  planFormula?: FormulaTemplate;
  note?: string;
  vals: Record<string, string>;
  // 求めた値（丸める前の数値。fillSummaryRowValues が入れる）。千円表示の丸めに使う
  raw?: Partial<Record<string, number>>;
  // 追加口の分割を反映した場合の、支払・実績情報セルの内訳（計算式を持たない取得値のみ）
  splitTip?: string;
}

// 販売計画書・前年実績の列は固定値。全支払回数の明細から求めた支払・実績情報と並べて
// 比率が自然になるよう、見本（★支払画面集計修正）の値を同じ比で縮めて置いた
//（率の行は見本のまま。函数は函数の比、金額は追加口金額の比で縮めた）。
// 支払・実績情報の列は、実販FACT の行（実販函数・納品金額・社外売上高）だけが固定値で、
// それ以外は明細から求める（→ buildSummaryRows）。
const formatCount = (value: number): string => value.toLocaleString();

const ROWS: RowDefItem[] = [
  {
    key: 'actualFunc',
    label: '実販函数',
    kind: 'count',
    source: '実販FACT',
    // 実販FACT（固定値 → src/mocks/payment/payment-detail-with-invoice/paymentDetail）。明細から求めた支払函数
    //（初期表示 1,536）と並べて差が小さくなる値。
    vals: {
      pay: formatCount(WITH_INVOICE_ACTUAL_FUNC),
      plan: '1,544',
      prev: '1,527',
    },
  },
  {
    key: 'payFunc',
    label: '支払函数',
    kind: 'count',
    source: '支払情報',
    // 支払・実績情報は追加口明細から集計する（→ summaryPayValuesOf）。
    vals: {
      pay: '',
      plan: '1,544',
      prev: '1,527',
    },
  },
  {
    key: 'marginRate',
    label: 'マージン率',
    kind: 'rate',
    source: '支払情報',
    // ★支払画面集計修正 M6：（納品金額-支払NET売上高）/納品金額
    payFormula: {
      template: '（{deliveryAmount} − {payNetSales}）÷ {deliveryAmount}',
    },
    planFormula: {
      template: '（{deliveryAmount} − {payNetSales}）÷ {deliveryAmount}',
    },
    note: '納価未取得の場合は空欄',
    vals: {
      pay: '',
      plan: '10.0%',
      prev: '10.0%',
    },
  },
  {
    key: 'deliveryAmount',
    label: '納品金額',
    kind: 'amount',
    folded: true,
    source: '実販FACT',
    note: '納価未取得の場合は空欄',
    vals: {
      pay: formatCount(WITH_INVOICE_SUMMARY_FIXED_VALUES.deliveryAmount),
      plan: '3,576,000',
      prev: '3,341,000',
    },
  },
  {
    key: 'payNetSales',
    label: '支払NET売上高',
    kind: 'amount',
    folded: true,
    source: '支払情報',
    // ★支払画面集計修正 M8：社外売上高-追加口金額-拡売費（NET未承認）
    payFormula: {
      template: '{externalSales} − {addEntryAmount} − {promoNetUnapproved}',
    },
    vals: {
      pay: '',
      plan: '3,218,000',
      prev: '3,007,000',
    },
  },
  {
    key: 'addEntryAmount',
    label: '追加口金額',
    kind: 'amount',
    source: '支払情報',
    // 計画・前年は 社外売上高−支払NET売上高 で算出する（★支払画面集計修正 F9／I9）。
    planFormula: { template: '{externalSales} − {payNetSales}' },
    // 支払・実績情報は追加口明細から集計する（→ summaryPayValuesOf）。
    vals: {
      pay: '',
      plan: '2,344,000',
      prev: '2,260,000',
    },
  },
  {
    key: 'addEntryRate',
    label: '追加口率',
    kind: 'rate',
    source: '実績+支払',
    // ★支払画面集計修正 E10：追加口金額/社外売上高
    payFormula: { template: '{addEntryAmount} ÷ {externalSales}' },
    planFormula: { template: '{addEntryAmount} ÷ {externalSales}' },
    vals: {
      pay: '',
      plan: '42.1%',
      prev: '42.9%',
    },
  },
  {
    key: 'centerFeeRate',
    label: 'センターフィ率',
    kind: 'rate',
    source: '支払情報',
    // ★支払画面集計修正 M11：センターフィ額/納品金額
    payFormula: { template: '{centerFeeAmount} ÷ {deliveryAmount}' },
    note: '支払が無い場合は空欄',
    vals: {
      pay: '',
      plan: '2.5%',
      prev: '2.5%',
    },
  },
  {
    key: 'centerFeeAmount',
    label: 'センターフィ額',
    kind: 'amount',
    folded: true,
    source: '支払情報',
    // 計画・前年は 納品金額×センターフィ率 で算出する（★支払画面集計修正 F12／I12）。
    planFormula: { template: '{deliveryAmount} × {centerFeeRate}' },
    // 支払・実績情報は、追加口明細ごとの 社外売上高単価×数量×センターフィ率 の合計
    //（全支払回。社外売上高単価が納品金額に当たる）。
    // 合計表のセンターフィ（請求詳細のセンターフィの合算）とは別の値になる（→ buildSummaryRows）。
    note: '支払が無い場合は空欄。支払・実績情報は、追加口明細の「社外売上高単価×数量×センターフィ率」の合計（全支払回）',
    vals: {
      pay: '',
      plan: '89,400',
      prev: '83,525',
    },
  },
  {
    key: 'sales',
    label: '売上高',
    kind: 'amount',
    source: '実績+支払',
    // ★支払画面集計修正 M12：社外売上高-追加口金額-拡売費（NET未承認）-拡売費（NET未承認以外）
    payFormula: {
      template:
        '{externalSales} − {addEntryAmount} − {promoNetUnapproved} − {promoLinked}',
    },
    // 計画・前年は 支払NET売上高−拡売費（NET未承認以外）で算出する（F13／I13）。
    planFormula: { template: '{payNetSales} − {promoLinked}' },
    vals: {
      pay: '',
      plan: '2,984,000',
      prev: '2,773,000',
    },
  },
  {
    key: 'externalSales',
    label: '社外売上高',
    kind: 'amount',
    folded: true,
    source: '実販FACT',
    // 実販FACT（固定値 → src/mocks/payment/payment-detail-with-invoice/paymentDetail）。明細から求めた追加口金額で、
    // 追加口率・マージン率が見本と同じ 42%・10% 前後になる値に置いた。
    vals: {
      pay: formatCount(WITH_INVOICE_SUMMARY_FIXED_VALUES.externalSales),
      plan: '5,562,000',
      prev: '5,267,000',
    },
  },
  {
    key: 'mgmtProfitAmount',
    label: '管理利益額',
    kind: 'amount',
    source: '実績+支払',
    // 計画・前年は 管理利益率×売上高 で算出する（★支払画面集計修正 F15／I15）。
    // 支払・実績側は管理利益額が与えられ、管理利益率をそこから求める。
    planFormula: { template: '{mgmtProfitRate} × {sales}' },
    vals: {
      pay: '',
      plan: '731,080',
      prev: '668,293',
    },
  },
  {
    key: 'mgmtProfitRate',
    label: '管理利益率',
    kind: 'rate',
    source: '実績+支払',
    // ★支払画面集計修正 E16：管理利益額/売上高
    payFormula: { template: '{mgmtProfitAmount} ÷ {sales}' },
    vals: {
      pay: '',
      plan: '24.5%',
      prev: '24.1%',
    },
  },
  {
    key: 'promoNetUnapproved',
    label: '拡売費（NET未承認）',
    kind: 'amount',
    source: '支払情報',
    note: '拡売費は計画時には商流情報を持たないが、支払時に入力するため、対象の商流販売店の支払画面に反映する',
    // 支払・実績情報は拡売費明細から集計する（→ summaryPayValuesOf）。
    vals: {
      pay: '',
      plan: NOT_APPLICABLE,
      diff: NOT_APPLICABLE,
      errRate: NOT_APPLICABLE,
      prev: '3,240',
    },
  },
  {
    key: 'promoLinked',
    label: '拡売費（NET未承認以外）',
    kind: 'amount',
    source: '支払情報',
    note: '拡売費は計画時には商流情報を持たないが、支払時に入力するため、対象の商流販売店の支払画面に反映する',
    // 支払・実績情報は拡売費明細から集計する（→ summaryPayValuesOf）。
    vals: {
      pay: '',
      plan: '234,000',
      prev: '234,000',
    },
  },
];

// 行ID（AG Grid 公式 getRowId）。行定義 ROWS の key（表示項目名は表示単位で変わるため使わない）。
// モジュール直下に置いて参照を固定する（→ 02 §7.1）。
const getSummaryRowId = (params: GetRowIdParams<{ rowKey: string }>): string =>
  params.data.rowKey;

// 行キー → 項目名（行方向の計算式ツールチップの置換に使う）。
const ROW_LABELS: Record<string, string> = Object.fromEntries(
  ROWS.map((r) => [r.key, r.label])
);

// 函数の切り出し表示（実販・支払・その差）。全員が最初に見る値のため、
// 表とは別に上部へ抜き出して常に見えるようにする（→ ★支払画面集計修正 の注記）。
// 支払は追加口の分割を反映した値（分割後の自部署負担分）。差＝実販−支払。
const fnHighlightOf = (
  rows: RowDefItem[]
): { label: string; value: string; emphasis?: boolean }[] => {
  const payOf = (key: string) =>
    parseFormulaNumber(rows.find((r) => r.key === key)?.vals.pay);
  const pay = payOf('payFunc');
  const actual = payOf('actualFunc');
  const fmt = (n: number) => (Number.isFinite(n) ? formatSignedNumber(n) : '');
  return [
    { label: '実販', value: fmt(actual) },
    { label: '支払', value: fmt(pay) },
    { label: '差', value: fmt(actual - pay), emphasis: true },
  ];
};

// ── 支払・実績情報の列（→ 補足3-2 支払情報サマリの集計） ──
// 支払の行（支払函数・追加口金額・拡売費）は、全支払回数の追加口明細・拡売費明細から集計した値
// （detailTotals）を使う。追加口を分割した支払は、分割後の自部署負担分（明細の合計 − 分割先へ
// 出した分）で計算する（→ 20260901_第33回 決定事項17）。追加口明細グリッドは分割前の値のまま。
// 支払NET売上高・売上高・追加口率・マージン率・管理利益率は今の式で計算し直し、
// センターフィ額は追加口明細から求めた値、センターフィ率＝センターフィ額÷納品金額とする。
// 実販函数・納品金額・社外売上高（実販FACT）と、販売計画書・前年実績の列は行定義の固定値。
// 差・計画誤差率・前年比は列方向の式で求める（→ fillSummaryRowValues）。

// 分割先へ出した分の合計（全支払回。バラは入数でケース換算）。
export type SummarySplitOut = Pick<
  SplitOutTotal,
  'caseEquivalent' | 'addAmount'
>;

// 支払・実績情報の列を求めるための固定値（実販FACT の値と、管理利益額の近似の基準）。
// 管理利益額は式が定義されていないため、基準の管理利益額に売上高の基準からの増減を足して
// 近似する（→ summaryPayValuesOf、src/mocks/payment/payment-detail-with-invoice/paymentDetail）。
const SUMMARY_FIXED_VALUES = WITH_INVOICE_SUMMARY_FIXED_VALUES;

// 明細から求めた値を支払・実績情報の列へ入れた行定義を返す。
const buildSummaryRows = (
  detailTotals: SummaryDetailTotals,
  splitOut: SummarySplitOut,
  centerFeePayAmount: number
): RowDefItem[] => {
  const values = summaryPayValuesOf(
    detailTotals,
    SUMMARY_FIXED_VALUES,
    splitOut
  );
  const { deliveryAmount } = SUMMARY_FIXED_VALUES;
  const payByKey: Record<string, number> = {
    payFunc: values.payFunc,
    marginRate: values.marginRate,
    payNetSales: values.payNetSales,
    addEntryAmount: values.addEntryAmount,
    addEntryRate: values.addEntryRate,
    centerFeeRate:
      deliveryAmount > 0
        ? (centerFeePayAmount / deliveryAmount) * 100
        : Number.NaN,
    centerFeeAmount: centerFeePayAmount,
    sales: values.sales,
    mgmtProfitAmount: values.mgmtProfitAmount,
    mgmtProfitRate: values.mgmtProfitRate,
    promoNetUnapproved: values.promoNetUnapproved,
    promoLinked: values.promoLinked,
  };
  // 計算式を持たない取得値（支払函数・追加口金額）は、分割があるとき内訳をツールチップに出す。
  const hasSplit = splitOut.caseEquivalent !== 0 || splitOut.addAmount !== 0;
  const splitTips: Record<string, string> = hasSplit
    ? {
        payFunc: `明細の合計 ${detailTotals.payFunc.toLocaleString()}、分割先へ出した分 ${Math.round(
          splitOut.caseEquivalent
        ).toLocaleString()}（バラはケース換算）→ 自部署負担分 ${values.payFunc.toLocaleString()}`,
        addEntryAmount: `明細の合計 ${detailTotals.addEntryAmount.toLocaleString()}、分割先へ出した分 ${splitOut.addAmount.toLocaleString()} → 自部署負担分 ${values.addEntryAmount.toLocaleString()}`,
      }
    : {};
  return fillSummaryRowValues(ROWS, payByKey).map((row) => ({
    ...row,
    splitTip: splitTips[row.key],
  }));
};

// 値セルの並べ替え比較。セル値は「1,234」「10.0%」等の整形済み文字列のため、
// 数値へ戻して比較する。算出しない「–」は数値化できないため常に末尾へ寄せる。
const compareValueCells = (a: string, b: string): number => {
  const na = parseFormulaNumber(a);
  const nb = parseFormulaNumber(b);
  const aNaN = !Number.isFinite(na);
  const bNaN = !Number.isFinite(nb);
  if (aNaN && bNaN) return 0;
  if (aNaN) return 1;
  if (bNaN) return -1;
  return na - nb;
};

// 計算式テンプレートの `{key}` を項目名に置換した式（ツールチップ1行目相当）。
const expressionOf = (tpl: FormulaTemplate): string =>
  tpl.template.replace(
    /\{([^}]+)\}/g,
    (_, token) => ROW_LABELS[token] ?? token
  );

// 表示項目セルのツールチップ（実績算出元・計算式・補足）を組み立てる。
const buildRowTooltip = (row: RowDefItem): string =>
  [
    `実績算出元：${row.source}`,
    row.payFormula ? `計算式：${expressionOf(row.payFormula)}` : '',
    row.note ? `※${row.note}` : '',
    (SPLIT_AFFECTED_SUMMARY_KEYS as readonly string[]).includes(row.key)
      ? '※追加口の分割がある場合、支払・実績情報は分割後の自部署負担分で計算する'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

// 値セルのツールチップ。列ごとに参照方向が変わる。
//   支払・実績情報／販売計画書／前年実績 … 同じ列の別項目行を参照する行方向の式
//   差／計画誤差率／前年比               … 同じ行の別列を参照する列方向の式
// 計算式を持たない項目（実販FACT・支払情報からの取得値）は算出元を示す。
// セルのツールチップが計算式か（濃いグレー地・白文字で出す。UI/UX分科会 第4回 決定23）
const hasCellFormula = (
  row: RowDefItem,
  colKey: string,
  cellValue: string
): boolean =>
  cellValue !== NOT_APPLICABLE &&
  (!!COL_FORMULAS[colKey] ||
    !!(colKey === 'pay' ? row.payFormula : row.planFormula));

const buildCellTooltip = (
  row: RowDefItem,
  colKey: string,
  cellValue: string,
  valueOfRow: (rowKey: string, colKey: string) => string | null
): string => {
  if (cellValue === NOT_APPLICABLE) {
    return '拡売費は計画時に商流情報を持たないため、販売計画書・差・計画誤差率は算出しない';
  }

  const colFormula = COL_FORMULAS[colKey];
  if (colFormula) {
    return formulaTooltip(
      colFormula,
      (token) => COL_LABELS[token] ?? token,
      (token) => valueOfRow(row.key, token),
      cellValue
    );
  }

  const tpl = colKey === 'pay' ? row.payFormula : row.planFormula;
  if (tpl) {
    return formulaTooltip(
      tpl,
      (token) => ROW_LABELS[token] ?? token,
      (token) => valueOfRow(token, colKey),
      cellValue
    );
  }

  // 計算式を持たない取得値。列ごとに取得元を示す。
  // 追加口の分割の変更を反映した値は、初期表示からの増減の内訳も示す。
  if (colKey === 'pay' && row.splitTip) {
    return `実績算出元：${row.source}\n追加口分割の反映：${row.splitTip}`;
  }
  if (colKey === 'pay') return `実績算出元：${row.source}`;
  if (colKey === 'plan') return '販売計画書の値';
  return '前年実績の値';
};

interface AggregationPaneProps {
  // 支払情報サマリ右端のトグル（詳細／分割／振替）の選択値。
  //   詳細＝支払No.（支払明細情報・追加口・拡売費）、分割・振替＝他部門から分割された経費明細。
  summaryTab?: '詳細' | '分割' | '振替';
  // 分割（IN）・振替（IN）の右に出す件数（受けた明細の行数。Figma #58 梶田案・UX-168）
  inCounts?: { 分割: number; 振替: number };
  onSummaryTabChange?: (tab: '詳細' | '分割' | '振替') => void;
  // 分割・振替 選択時にカード本体へ表示する「他部門から分割された経費明細」一覧。
  // 計画詳細(マージン率固定・NET入力)の「年間集計」ボタンと同様に、カード内で表示を切り替える。
  // 一覧の高さは行の数に合わせる（FromOtherDeptList。UI/UX分科会 第3回 決定10・UX-193）。
  // 分割・振替で別々のグリッドを表示するため、選択中のタブも渡す。
  splitContent?: (tab: '分割' | '振替') => ReactNode;
  // 分割（IN）・振替（IN）の中の明細（拡売費・追加口）の切替。見出しの行に出す（UX-173）
  inTabs?: {
    options: SegmentToggleOption<SplitInTab>[];
    value: SplitInTab;
    onChange: (tab: SplitInTab) => void;
  };
  // 支払情報サマリの支払の行（支払函数・追加口金額・拡売費）の、明細から集計した値。
  // 全支払回数の追加口明細・拡売費明細の合計（分割前）。明細の編集に合わせて親が求め直す。
  detailTotals: SummaryDetailTotals;
  // 分割先へ出した分の合計（全支払回）。支払・実績情報列の支払系の項目を
  // 分割後の自部署負担分で計算し直す（→ 第33回 決定事項17）。未指定・0 なら分割なし。
  splitOut?: SummarySplitOut;
  // センターフィ額（支払・実績情報）。追加口明細から求めた全支払回の合計。
  centerFeePayAmount: number;
}

// 規約例外（画面ごとの部品）：追加口の請求書の有無で表示する行と計算（追加口の分割・センターフィ等）が違うため、中身が似ていても今は画面ごとに持つ。後で共通化する可能性あり（→ 02 §12.2）
export function AggregationPane({
  summaryTab = '詳細',
  onSummaryTabChange,
  inCounts,
  inTabs,
  splitContent,
  detailTotals,
  splitOut,
  centerFeePayAmount,
}: AggregationPaneProps) {
  const [isOpen, setIsOpen] = useState(true);
  // 「詳細」の表の高さ（分割（IN）・振替（IN）を同じ高さにする。UX-202）
  const detailHeight = useSummaryDetailHeight();

  // 明細から求めた値・追加口の分割・センターフィ額を反映した行定義と、函数の切り出し表示。
  // 親は描画のたびに新しいオブジェクトを渡すため、依存は数値で持つ。
  const { payFunc, addEntryAmount, promoNetUnapproved, promoLinked } =
    detailTotals;
  const splitCaseEquivalent = splitOut?.caseEquivalent ?? 0;
  const splitAddAmount = splitOut?.addAmount ?? 0;
  const rows = useMemo(
    () =>
      buildSummaryRows(
        { payFunc, addEntryAmount, promoNetUnapproved, promoLinked },
        { caseEquivalent: splitCaseEquivalent, addAmount: splitAddAmount },
        centerFeePayAmount
      ),
    [
      payFunc,
      addEntryAmount,
      promoNetUnapproved,
      promoLinked,
      splitCaseEquivalent,
      splitAddAmount,
      centerFeePayAmount,
    ]
  );
  const fnHighlight = useMemo(() => fnHighlightOf(rows), [rows]);
  // 表示単位（円／千円）。金額行のみ千円換算する。金額の桁が大きいため既定は千円。
  const [displayUnit, setDisplayUnit] = useState<'yen' | 'thousand'>(
    'thousand'
  );
  // 補助項目（Excelの「折り畳み」指定＝納品金額・支払NET売上高・センターフィ額・社外売上高）の表示。
  // 計画詳細(マージン率固定・NET入力)の販売計画(集計)詳細タブと同じトグルにそろえる。
  const [isFoldedShown, setIsFoldedShown] = useState(false);
  // 表の左上（表示項目の見出し）の「全展開」「折り畳み」へ渡す補助項目の表示（10/27 第4回 決定事項12・13。UI/UX UX-148）
  const expandHeaderStore = useExpandCollapseHeaderStore({
    isExpanded: isFoldedShown,
    onToggle: () => setIsFoldedShown((prev) => !prev),
  });

  // 列幅・並び順・ソートの永続化。
  // v1→v2：表示項目を行・情報の種類を列に置く構成へ組み替えた（→ ★支払画面集計修正）。
  // v2→v3：項目名「拡売費（NET未承認以外）」が収まるよう表示項目の列幅を広げた。
  // v3→v4：表示項目の見出しに「全展開」「折り畳み」を置くため、表示項目の列幅を広げた（UX-148）。
  // サマリ表の枠を列の幅まで縮めて中央に置く（UI/UX UX-283。Figma #17 → 02 §7）
  const summaryFrame = useCenterGridToColumns();
  const gridColumnStateProps = useGridColumnState(
    '支払詳細C.支払情報サマリ.columnState.v4',
    { onGridReady: summaryFrame.onGridReady }
  );

  // 表示単位を反映した全項目の値（補助項目を隠していても計算式の実値行に使うため全行分持つ）。
  const valueByKey = useMemo(() => {
    const map = new Map<string, Record<string, string>>();
    for (const r of rows) {
      const vals: Record<string, string> = {};
      for (const c of COLS) {
        vals[c.key] = convertSummaryCell(
          r.kind,
          !!c.convertible,
          r.vals[c.key] ?? '',
          displayUnit,
          r.raw?.[c.key]
        );
      }
      map.set(r.key, vals);
    }
    return map;
  }, [displayUnit, rows]);

  // 行データ（実販函数 〜 拡売費（NET未承認以外））。値セルのツールチップ（計算式）も併せて持つ。
  const rowData = useMemo(() => {
    const valueOfRow = (rowKey: string, colKey: string): string | null =>
      valueByKey.get(rowKey)?.[colKey] ?? null;

    return rows
      .filter((r) => isFoldedShown || !r.folded)
      .map((r) => {
        const vals = valueByKey.get(r.key) ?? {};
        const tips: Record<string, string> = {};
        // ツールチップが計算式の列（_fx）
        const fx = COLS.filter((c) =>
          hasCellFormula(r, c.key, vals[c.key] ?? '')
        ).map((c) => c.key);
        for (const c of COLS) {
          tips[`_tip_${c.key}`] = buildCellTooltip(
            r,
            c.key,
            vals[c.key] ?? '',
            valueOfRow
          );
        }
        return {
          _fx: fx,
          rowKey: r.key,
          // 項目名に単位（(千円)・(円)）は付けない（単位は「表示単位」の切替で分かる。→ UI/UX分科会 20261210 追加回 決定事項15・16、UI/UX UX-234）
          label: r.label,
          _tooltip: buildRowTooltip(r),
          ...Object.fromEntries(
            Object.entries(vals).map(([k, v]) => [
              k,
              v === NOT_APPLICABLE ? GRID_EMPTY_TEXT : v,
            ])
          ),
          ...tips,
        };
      });
  }, [valueByKey, isFoldedShown, rows]);

  // 値セルのスタイル（データ行は右寄せ）
  const valueCellStyle = () => ({ textAlign: 'right' as const });

  const buildValueCol = (c: ColDefItem): ColDef => ({
    headerName: c.name,
    field: c.key,
    headerTooltip: c.tooltip,
    width: c.width,
    // 見出しクリックでの並べ替え。整形済み文字列を数値へ戻して比較する。
    sortable: true,
    comparator: compareValueCells,
    ...GRID_NUMBER_TEXT_FILTER,
    cellStyle: valueCellStyle,
    // 各セルの計算式をツールチップで示す（→ ★支払画面集計修正 の計算式列）。計算式は濃いグレー地・白文字
    ...formulaTooltipProps(
      (params) =>
        params.data?._fx?.includes(c.key) ? params.data[`_tip_${c.key}`] : null,
      (params) => params.data?.[`_tip_${c.key}`] ?? ''
    ),
  });

  const columnDefs: (ColDef | ColGroupDef)[] = useMemo(() => {
    const defs: (ColDef | ColGroupDef)[] = [
      withExpandCollapseHeader<ColDef>(
        {
          headerName: '表示項目',
          field: 'label',
          width: 208,
          sortable: true,
          filter: true,
          // 実績算出元・計算式・補足はツールチップで示す（Excelの右側の注記に対応）。
          tooltipValueGetter: (params) => params.data?._tooltip ?? '',
          // 中身は左寄せ（grid.css の ag-cell-left-pinned）。
          // 先頭列に強制される中央寄せ・padding:0 を解除し、他セルと同じ左右余白に戻す。
          cellClass: 'ag-cell-left-pinned',
        },
        expandHeaderStore
      ),
      ...COLS.map((c) => buildValueCol(c)),
    ];
    return defs;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 値の列の定義（buildValueCol）は部品の値を読まない（列の一覧 COLS と比較・寄せの関数だけ）。列定義は最初の描画で1回だけ作る（expandHeaderStore は参照が変わらない）
  }, [expandHeaderStore]);

  const defaultColDef: ColDef = useMemo(
    () => ({
      // 共通の既定列定義（grid/）。ヘッダーの…メニュー・フィルターボタン非表示、
      // tooltip 等を内包（販売計画詳細と統一）。並べ替えは共通既定どおり有効。
      ...GRID_DEFAULT_COL_DEF,
      cellDataType: false,
    }),
    []
  );

  return (
    <CollapsibleCard
      title={<span className={CARD_TITLE_CLASS}>支払情報サマリ</span>}
      open={isOpen}
      onOpenChange={setIsOpen}
      titleActions={
        // 表示の切替はタイトル行の左（→ 02 §6）。
        // 詳細／分割（IN）／振替（IN）：詳細＝支払No.、分割（IN）・振替（IN）＝他部門から分割・振替を受けた経費明細
        // （受領側であることが分かるよう表示名に「（IN）」を付す）。
        // 詳細のときだけ、補助項目の表示切替と表示単位（円／千円）を並びの最後に置く。
        // 高さは函数の枠に合わせて固定し、分割（IN）・振替（IN）に切り替えても見出しの行の高さを変えない（UX-202）。
        <div className="flex min-h-11 shrink-0 items-center gap-2">
          <SegmentToggle
            ariaLabel="支払情報サマリの表示"
            className="shrink-0"
            options={[
              { value: '詳細', label: '詳細' },
              { value: '分割', label: '分割（IN）', count: inCounts?.分割 },
              { value: '振替', label: '振替（IN）', count: inCounts?.振替 },
            ]}
            value={summaryTab}
            onChange={(tab) => onSummaryTabChange?.(tab)}
          />
          {/* 分割（IN）・振替（IN）のときは、中の明細（拡売費・追加口）の切替を見出しの行に並べる
              （Figma 支払詳細(追加口請求書有) #60＝梶田案・UI/UX UX-173） */}
          {summaryTab !== '詳細' && inTabs && (
            <>
              <HeaderDivider />
              <SegmentToggle
                kind="child"
                ariaLabel={`${summaryTab}（IN）の明細`}
                options={inTabs.options}
                value={inTabs.value}
                onChange={inTabs.onChange}
              />
            </>
          )}
          {summaryTab === '詳細' && (
            <>
              {/* 函数の切り出し表示（実販・支払とその差）。全員が最初に見る値のため、表とは別に
                  見出しの行に出す（#60＝梶田案・UX-173。以前は表の上） */}
              <HeaderDivider />
              <div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-0.5">
                <span className="text-sm font-bold text-gray-900 whitespace-nowrap">
                  函数
                </span>
                <div className="flex items-stretch divide-x divide-gray-200">
                  {fnHighlight.map((f) => (
                    <div
                      key={f.label}
                      className="flex flex-col items-end px-3 min-w-0"
                    >
                      <span className="text-xs text-gray-500 whitespace-nowrap">
                        {f.label}
                      </span>
                      <span
                        className={`text-sm font-bold whitespace-nowrap ${
                          // マイナスは赤（→ 02 §7「マイナスの表記」・UX-160）
                          isNegativeDisplay(f.value)
                            ? 'text-red-700'
                            : f.emphasis
                              ? 'text-blue-700'
                              : 'text-gray-900'
                        }`}
                      >
                        {f.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              {/* 表示単位（円／千円）。金額行のみ千円換算する。 */}
              <HeaderDivider />
              <span className="text-sm text-blue-900 whitespace-nowrap font-bold">
                表示単位
              </span>
              <SegmentToggle
                kind="option"
                ariaLabel="表示単位"
                options={[
                  { value: 'yen', label: '円' },
                  { value: 'thousand', label: '千円' },
                ]}
                value={displayUnit}
                onChange={setDisplayUnit}
              />
            </>
          )}
        </div>
      }
    >
      <>
        {summaryTab !== '詳細' ? (
          // 分割・振替：カード本体に「他部門から分割された経費明細」一覧を表示する。
          // 高さは「詳細」の表と同じにする（切り替えてもカードの大きさが変わらない。UX-202）
          <SummaryInArea
            heightRem={detailHeight.heightRem}
            className={GRID_CARD_BODY_CLASS}
          >
            {splitContent?.(summaryTab === '振替' ? '振替' : '分割')}
          </SummaryInArea>
        ) : (
          <div ref={detailHeight.detailRef} className={GRID_CARD_BODY_CLASS}>
            {/* 枠を列の幅まで縮めて中央に置き（useCenterGridToColumns）、高さは行の数に合わせる（UI/UX UX-188・UX-283） */}
            <div
              className={`jbr-actual-bill-grid ${CENTERED_GRID_FRAME_CLASS}`}
              {...summaryFrame.frameProps}
            >
              {/* 罫線・ヘッダ背景・行高は共通テーマ（GRID_THEME）、見出しの寄せは
                    grid.css の共通指定（左寄せ）に委譲。
                    項目名列の左寄せは共通クラス（ag-cell-left-pinned）に委譲する。 */}
              {/* 規約例外（集計表）：表示項目（管理区分）ごとの行が決まっている集計表（支払情報サマリ）のため、件数表示（statusBar）は付けない */}
              <AgGridReact
                className="grid-summary-table"
                rowData={rowData}
                getRowId={getSummaryRowId}
                columnDefs={columnDefs}
                defaultColDef={defaultColDef}
                getContextMenuItems={gridFilterContextMenuItems}
                suppressMovableColumns={true}
                ensureDomOrder={true}
                domLayout="autoHeight"
                {...GRID_BASE_PROPS}
                {...gridColumnStateProps}
              />
            </div>
          </div>
        )}
      </>
    </CollapsibleCard>
  );
}
