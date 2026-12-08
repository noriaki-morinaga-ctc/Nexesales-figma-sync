// 「コード:名称」を1つの値で持つ列を、「〇〇コード」の列と「〇〇」（名称）の列の2列で見せる
// （コードと名称は別の列に分ける。プロジェクト標準 → 02 §7「コードと名称の列」・UI/UX分科会 第3回 決定5・UI/UX UX-199）。
// 値（valueGetter・field・編集・連動）は1つのまま、表示（valueFormatter）だけを分ける。
// 「〇〇コード」の列は「〇〇」の列のすぐ左に置く（同じ列のまとまりに入る）。どちらの列から選び直しても同じ値が変わる
import type { ColDef, ValueFormatterParams } from 'ag-grid-community';
import { codeOfCodeName, nameOfCodeName } from '@/utils/common/nameCode';
import { withNegativeMark } from './gridCommon';

// コードの列の幅（px。8桁のコードが入る）
const CODE_COLUMN_WIDTH = 88;

// 使い方：列の定義の並びの中で ...codeNameColumns('販売店コード', { headerName: '販売店', … })
// 行の型は付けない（ColDef の既定の行の型。どの表の列の定義の並び〔ColDef<行の型>〕にも置ける）
export function codeNameColumns(
  codeHeaderName: string,
  def: ColDef
): [ColDef, ColDef] {
  const id = def.colId ?? (typeof def.field === 'string' ? def.field : '');
  const prev = def.valueFormatter;
  const formatterOf =
    (pick: (value: string) => string) => (params: ValueFormatterParams) => {
      const value = pick(String(params.value ?? ''));
      return typeof prev === 'function' ? prev({ ...params, value }) : value;
    };
  return [
    {
      ...def,
      headerName: codeHeaderName,
      colId: `${id}Code`,
      // コードの列は幅を決める（名称の列の flex・最小幅は引き継がない）
      width: CODE_COLUMN_WIDTH,
      flex: undefined,
      minWidth: undefined,
      valueFormatter: withNegativeMark(formatterOf(codeOfCodeName)),
    },
    {
      ...def,
      colId: id,
      valueFormatter: withNegativeMark(formatterOf(nameOfCodeName)),
    },
  ];
}
