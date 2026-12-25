// 計画詳細(自販機)：経費計画グリッドの列の定義（転置：行＝経費項目、列＝拠点／区分の2段の見出し）。画面の状態・処理は引数で受け取る。
// 画面は最初の描画で1回だけ作る（列の定義を作り直さない。値は ref から読む）。
import type { MutableRefObject, Dispatch, SetStateAction } from 'react';
import type {
  CellClassParams,
  EditableCallbackParams,
  GridApi,
  IRowNode,
  NewValueParams,
  ValueFormatterParams,
  ValueGetterParams,
  ValueSetterParams,
} from 'ag-grid-community';
import type {
  createExpensePlanInitialRows,
  EXPENSE_BASELINE,
} from '@/mocks/sales-plan/plan-detail-vending/expense';
import {
  GRID_COLORS,
  GRID_EMPTY_TEXT,
  totalCellStyle,
  sectionRowCellStyle,
  withNegativeMark,
} from '@/components/grid';
import { REF_HIGHLIGHT_BORDER } from './constants';
import { formatDecimal1, formatExpenseNumber } from './utils';

type ExpensePlanRow = ReturnType<typeof createExpensePlanInitialRows>[number];

// 経費計画の上に固定する段：単位の行と、経費金額合計（expensePlanData の0行目）。
// 合計行は表の一番上に固定し、スクロールしても残す（手売り・自販機共通。
// → UI/UX分科会 20261210 追加回 決定事項14・UI/UX UX-235）。
// 計算・色・入力の可否・数式ガイドは expensePlanData の何行目か（行の番号）で決めているため、
// AG Grid の行の位置（rowIndex）ではなく、下の expenseRowNo／expenseNodeAt で読み替える。
const EXPENSE_UNIT_ROW_CATEGORY = '単位';

// 経費率の列（オペ条件口率・帳合料率。値は行の rateField の項目に持つ → UI/UX UX-260）
export const EXPENSE_RATE_COL_ID = 'expenseRate';

// 単位の行（固定の段の1行目）か
export const isExpenseUnitRow = (node: IRowNode | null | undefined) =>
  !!node?.rowPinned && node.data?.category === EXPENSE_UNIT_ROW_CATEGORY;

// 行の番号（expensePlanData の何行目か）。経費金額合計＝0、単位の行＝-1、本体の行＝表の位置＋1
export const expenseRowNo = (node: IRowNode | null | undefined): number => {
  if (!node) return -1;
  if (node.rowPinned) return isExpenseUnitRow(node) ? -1 : 0;
  return node.rowIndex == null ? -1 : node.rowIndex + 1;
};

// 行の番号から表の行を引く（経費金額合計は固定の段の2行目＝単位の行の下）
export const expenseNodeAt = (
  api: GridApi | null | undefined,
  rowNo: number
): IRowNode | undefined =>
  rowNo === 0
    ? api?.getPinnedTopRow(1)
    : rowNo > 0
      ? api?.getDisplayedRowAtIndex(rowNo - 1)
      : undefined;

// 画面から受け取る状態・処理
interface ExpensePlanColumnDeps {
  expenseHighlightedCellsRef: MutableRefObject<string[]>;
  isDiffModeRef: MutableRefObject<boolean>;
  expenseBaselineData: typeof EXPENSE_BASELINE;
  recalculateExpensePlan: () => void;
  setExpensePlanData: Dispatch<SetStateAction<ExpensePlanRow[]>>;
  expensePlanDataRef: MutableRefObject<ExpensePlanRow[]>;
  isExpenseCellEditable: (rowIndex: number, field: string) => boolean;
  getExpenseCellStyle: (
    params: CellClassParams
  ) => Record<string, string | undefined>;
  computeCatPlanValues: (api: GridApi) => Record<number, number>;
  computeExpenseActual: (rowIndex: number, field: string) => number;
}

// 経費計画用のカラム定義（転置：行=経費項目、列=拠点/区分の2レベルヘッダー）
export const buildExpensePlanColumnDefs = ({
  expenseHighlightedCellsRef,
  isDiffModeRef,
  expenseBaselineData,
  recalculateExpensePlan,
  setExpensePlanData,
  expensePlanDataRef,
  isExpenseCellEditable,
  getExpenseCellStyle,
  computeCatPlanValues,
  computeExpenseActual,
}: ExpensePlanColumnDeps) => {
  const num = (v: any) =>
    parseFloat(String(v ?? '0').replace(/[,%]/g, '')) || 0;

  const onBranchChanged = (params: any) => {
    const newData = expensePlanDataRef.current.map((row, idx) =>
      idx === expenseRowNo(params.node) ? { ...row, ...params.data } : row
    );
    setExpensePlanData(newData);
    recalculateExpensePlan();
  };

  // 拠点列の算出値を返す。
  //   604:ロケ契約料他前払い金(償却)(12) ＝ ロケ契約中(14) + ロケ契約見込(13)
  //   経費金額合計(0)・営業経費 小計(1) ＝ オペ協力金(9)〜前払金(償却)(12) の合算
  //     （12 は小計行のため、その子 13・14 は二重計上を避けて含めない。
  //       自販機関係費(16〜18)の拠点列は「－」のため、0 と 1 は同じ値になる → UI/UX UX-120）
  const branchValue = (api: any, rowIndex: number, field: string): number => {
    const rawAt = (i: number) => {
      const node = expenseNodeAt(api, i);
      const data = node?.data ?? expensePlanDataRef.current[i];
      return num((data as any)?.[field]);
    };
    if (rowIndex === 12) return rawAt(14) + rawAt(13);
    if (rowIndex === 0 || rowIndex === 1) {
      return rawAt(9) + rawAt(10) + rawAt(11) + branchValue(api, 12, field);
    }
    return rawAt(rowIndex);
  };

  // 拠点列（本社/支社）：その他経費は入力、経費金額合計行(0)は当該列の合算。
  // ヘッダーは「管理コード（改行）名称」の2段表示。折り返しと高さ調整は AG Grid 公式の
  // wrapHeaderText / autoHeaderHeight で行い、改行位置は headerName の \n で固定する
  // （\n を有効にする white-space の指定は下の <style> 側）。
  const branchCol = (field: string, headerName: string) => ({
    headerName,
    field,
    wrapHeaderText: true,
    autoHeaderHeight: true,
    width: 88,
    editable: (params: any) =>
      isExpenseCellEditable(expenseRowNo(params.node), field),
    valueGetter: (params: any) => {
      // 固定上段（単位行）は生値をそのまま表示
      if (isExpenseUnitRow(params.node)) return params.data[field];
      if (params.data?.isParent && !params.data?.showAsValue) return '';
      const r = expenseRowNo(params.node);
      // 経費金額合計(0)・営業経費 小計(1)・前払金(償却)(12) は算出行のため合算値を返す
      if (r === 0 || r === 1 || r === 12)
        return branchValue(params.api, r, field);
      return params.data[field];
    },
    valueFormatter: withNegativeMark((params: any) =>
      formatExpenseNumber(params.value)
    ),
    cellStyle: (params: any) => getExpenseCellStyle(params),
    onCellValueChanged: onBranchChanged,
  });

  // 実績/予算列（読み取り専用）
  const plainCol = (field: string, headerName: string, width = 96) => ({
    headerName,
    field,
    width,
    editable: false,
    valueGetter: (params: any) => {
      if (isExpenseUnitRow(params.node)) return params.data[field];
      if (params.data?.isParent && !params.data?.showAsValue) return '';
      const r = expenseRowNo(params.node);
      // 計算行（経費金額合計=0・営業経費 小計=1・条件口=2・条件口率=6・ロケ運転費率=8・
      // 自販機関係費 小計=15）の前月実績・予算・前年同月実績は、設定数式に基づく計算値を表示する。
      // ロケ運転費(7)は数式を削除し固定値のため生データをそのまま表示する。
      if (
        [0, 1, 2, 6, 8, 15].includes(r) &&
        (field === 'catZengetsuJisseki' ||
          field === 'catYosan' ||
          field === 'catZennenJisseki')
      ) {
        return computeExpenseActual(r, field);
      }
      return params.data[field];
    },
    valueFormatter: withNegativeMark((params: any) => {
      // 条件口率(6)・ロケ運転費率(8) は率行のため % 付きで表示。
      // 小数第1位まで表示（小数第2位を四捨五入）。
      const r = expenseRowNo(params.node);
      if ((r === 6 || r === 8) && !isExpenseUnitRow(params.node)) {
        const v = params.value;
        if (v === null || v === undefined || v === '' || v === '－')
          return v ?? '';
        const n = parseFloat(String(v).replace(/[,%]/g, ''));
        return isNaN(n) ? String(v) : formatDecimal1(n) + '%';
      }
      return formatExpenseNumber(params.value);
    }),
    cellStyle: (params: any) => getExpenseCellStyle(params),
  });

  // 比列（cellRenderer が比率を算出）
  const ratioCol = (field: string, headerName: string, width = 80) => ({
    headerName,
    field,
    width,
    editable: false,
    valueGetter: (params: any) =>
      params.data?.isParent && !params.data?.showAsValue
        ? ''
        : params.data[field],
    cellStyle: (params: any) => getExpenseCellStyle(params),
  });

  return [
    {
      // 経費項目ラベル
      headerName: '経費項目',
      // 行の名前の列は隠せないよう列選択に出さない（何の行か分からなくなるため。UI/UX分科会 第2回 決定19 → 02 §8・UX-061）
      suppressColumnsToolPanel: true,
      field: 'category',
      // この列は列グループに属さず見出しの段を縦にまたぐため、見出しの高さを中身に合わせない
      // （見出し全体の高さを自分の高さとして測り、見出しが伸び続けるため。高さはほかの列に合わせて決まる → UX-062）
      autoHeaderHeight: false,
      width: 192,
      lockPosition: true,
      // 横寄せは共通クラスで指定する（上段に固定した行は中央。→ 02 §6 セルの寄せ）
      cellClass: (params: any) =>
        isExpenseUnitRow(params.node) ? 'cell-center' : 'ag-cell-left',
      cellStyle: (params: any) => {
        if (isExpenseUnitRow(params.node)) {
          return {
            backgroundColor: GRID_COLORS.readonly,
          };
        }
        const rowIndex = expenseRowNo(params.node);
        const rowData = params.data;
        // 字下げ：経費金額合計（rowIndex 0）・区切り行（営業経費／自販機関係費）は字下げしない。
        // 区切り行の配下の項目は1段（1rem）、その子行（オペ条件口など）は2段字下げして
        // 親子関係を示す（→ 02 §7「データ種の区切り（見出し）行」）
        const paddingLeft =
          rowIndex === 0 || rowData?.isGroupHeaderRow
            ? '0.5rem'
            : rowData?.isChild
              ? '2.5rem'
              : '1.5rem';
        const cellKey = `${rowIndex}-category`;
        const isHighlighted =
          expenseHighlightedCellsRef.current.includes(cellKey);
        // 経費金額合計行（rowIndex === 0）は合計行、区切り行（営業経費など）は区切り行のスタイル。
        // その他の行タイトルは通常（編集不可＝灰）背景。太字は合計行と区切り行（→ 02 §7・UX-117）
        const base = {
          paddingLeft,
          border: isHighlighted ? REF_HIGHLIGHT_BORDER : undefined,
        };
        if (rowIndex === 0) return totalCellStyle(base);
        if (rowData?.isGroupHeaderRow) return sectionRowCellStyle(base);
        return { ...base, backgroundColor: GRID_COLORS.readonly };
      },
    },
    {
      // 経費率（オペ条件口率・帳合料率）。経費項目のセルの中に置いていた率を、列として独立させる
      // （Figma 計画詳細(自販機) #34・UI/UX UX-260。率の無い行はグレーの「-」）。
      // 帳合料率は入力できる（isExpenseCellEditable）、オペ条件口率は参照のみ。値は行の rateField の項目に持つ
      headerName: '経費率',
      colId: EXPENSE_RATE_COL_ID,
      field: EXPENSE_RATE_COL_ID,
      width: 72,
      editable: (params: EditableCallbackParams) =>
        isExpenseCellEditable(expenseRowNo(params.node), EXPENSE_RATE_COL_ID),
      valueGetter: (params: ValueGetterParams) => {
        const row = params.data as Record<string, unknown> | undefined;
        // 固定上段（単位行）は生値をそのまま表示
        if (isExpenseUnitRow(params.node)) return row?.[EXPENSE_RATE_COL_ID];
        const rateField = row?.rateField as string | undefined;
        if (!row || !rateField) return '';
        const rate = row[rateField] ?? '';
        if (!isDiffModeRef.current) return rate;
        // 差分表示：率（今の値 − 基準値）。基準値は expenseBaselineData[行の番号][rateField] に持つ
        const base = (
          expenseBaselineData[expenseRowNo(params.node)] as
            | Record<string, unknown>
            | undefined
        )?.[rateField];
        const parseRate = (v: unknown) =>
          parseFloat(
            String(v ?? '')
              .replace(/[%,+]/g, '')
              .replace(/▲/g, '-')
          );
        const cur = parseRate(rate);
        const baseNum = parseRate(base);
        if (base === undefined || isNaN(cur) || isNaN(baseNum)) return '';
        // 小数第1位まで（小数第2位を四捨五入）
        return Math.round((cur - baseNum) * 10) / 10;
      },
      valueSetter: (params: ValueSetterParams) => {
        const row = params.data as Record<string, unknown> | undefined;
        const rateField = row?.rateField as string | undefined;
        if (!row || !rateField) return false;
        row[rateField] = params.newValue;
        return true;
      },
      valueFormatter: withNegativeMark((params: ValueFormatterParams) => {
        if (isExpenseUnitRow(params.node)) return String(params.value ?? '');
        const v = params.value;
        // 率の無い行は値が無いセルの印（グレーの「-」→ 02 §7 空欄）
        if (v == null || v === '' || v === '－') return GRID_EMPTY_TEXT;
        // 差分表示は ±0.0%／+1.0%／▲1.0%（数値で受け取る）
        if (typeof v === 'number')
          return v === 0
            ? '±0.0%'
            : v > 0
              ? `+${formatDecimal1(v)}%`
              : `▲${formatDecimal1(Math.abs(v))}%`;
        const n = parseFloat(String(v).replace(/[%,]/g, ''));
        return isNaN(n) ? String(v) : formatDecimal1(n) + '%';
      }),
      cellStyle: (params: CellClassParams) => {
        // 背景（入力できる行は白）と数式ガイドの強調の枠は、ほかの列と同じく「行の番号-列」で決まる
        const style = getExpenseCellStyle(params);
        if (isDiffModeRef.current && typeof params.value === 'number') {
          // 差分の文字色は増減で変わる動的値のため style で渡す
          const color =
            params.value > 0
              ? GRID_COLORS.increaseText
              : params.value < 0
                ? GRID_COLORS.decreaseText
                : undefined;
          return color ? { ...style, color } : style;
        }
        return style;
      },
      onCellValueChanged: (params: NewValueParams) => {
        const newData = expensePlanDataRef.current.map((row, idx) =>
          idx === expenseRowNo(params.node) ? { ...row, ...params.data } : row
        );
        setExpensePlanData(newData);
        recalculateExpensePlan();
      },
    },
    {
      // 計画金額
      headerName: '計画金額',
      field: 'catPlan',
      width: 96,
      editable: (params: any) =>
        isExpenseCellEditable(expenseRowNo(params.node), 'catPlan'),
      valueGetter: (params: any) => {
        // 固定上段（単位行）は生値をそのまま表示
        if (isExpenseUnitRow(params.node)) return params.data.catPlan;
        if (params.data?.isParent && !params.data?.showAsValue) return '';
        const r = expenseRowNo(params.node);
        // ロケ運転費金額(7) は手入力で数式クリア済みなら生値
        if (r === 7 && !params.data?.catPlan_formula) {
          return params.data.catPlan;
        }
        const computed = computeCatPlanValues(params.api);
        if (r in computed) return computed[r];
        return params.data.catPlan;
      },
      valueSetter: (params: any) => {
        params.data.catPlan = params.newValue;
        // ロケ運転費(7)は入力後、数式を適用せず入力値を採用する。
        // 数式を undefined にすると valueGetter/computeCatPlanValues が
        // 生の入力値を使用する（後続の {...row, ...params.data} で上書き反映）。
        if (expenseRowNo(params.node) === 7) {
          params.data.catPlan_formula = undefined;
        }
        return true;
      },
      valueFormatter: withNegativeMark((params: any) => {
        if (params.data?.isParent && !params.data?.showAsValue) return '';
        const r = expenseRowNo(params.node);
        if (r === 6) {
          // 条件口率：計算値（数値）は小数第1位まで % 付きで表示
          return typeof params.value === 'number'
            ? formatDecimal1(params.value) + '%'
            : (params.value ?? '');
        }
        if (r === 8) {
          // ロケ運転費率（生値 "19%"）を小数第1位まで % 付きで表示
          const v = params.value;
          if (v == null || v === '' || v === '－') return v ?? '';
          const n = parseFloat(String(v).replace(/[,%]/g, ''));
          return isNaN(n) ? String(v) : formatDecimal1(n) + '%';
        }
        return formatExpenseNumber(params.value);
      }),
      cellStyle: (params: any) => getExpenseCellStyle(params),
      onCellValueChanged: (params: any) => {
        const newData = expensePlanDataRef.current.map((row, idx) =>
          idx === expenseRowNo(params.node) ? { ...row, ...params.data } : row
        );
        setExpensePlanData(newData);
        recalculateExpensePlan();
      },
    },
    {
      headerName: '管理コード別',
      children: [
        branchCol('catHonsha', '10010\n本社'),
        branchCol('catShishaA', '10020\n支社A　自販機部門'),
        branchCol('catShishaBKyotsu', '10180\n支社B　自販機(共通)'),
        branchCol('catShishaBKaitaku', '10210\n支社B　開発(開拓)'),
      ],
    },
    {
      headerName: '前月',
      children: [
        plainCol('catZengetsuJisseki', '前月実績'),
        ratioCol('catZengetsuHi', '前月比'),
      ],
    },
    {
      headerName: '予算',
      children: [
        plainCol('catYosan', '予算'),
        ratioCol('catYosanHi', '予算比'),
      ],
    },
    {
      headerName: '前年',
      children: [
        plainCol('catZennenJisseki', '前年実績'),
        ratioCol('catZennenHi', '前年比'),
      ],
    },
  ];
};
