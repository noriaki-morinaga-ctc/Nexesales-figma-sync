// 「コード:名称」を1つの値で持つ列を、「〇〇コード」の列と「〇〇」（名称）の列の2列で見せる
// （コードと名称は別の列に分ける。プロジェクト標準 → 02 §7「コードと名称の列」・UI/UX分科会 第3回 決定5・UI/UX UX-199）。
// 値（valueGetter・field・編集・連動）は1つのまま、表示（valueFormatter）だけを分ける。
// 「〇〇コード」の列は「〇〇」の列のすぐ左に置く（同じ列のまとまりに入る）。どちらの列から選び直しても同じ値が変わる。
// 値が1つのままでも、画面の見え方・操作は「見えている文字」に合わせる：
// ・値が無いときは「-」（列の既定の書式と同じ）
// ・並べ替え・列フィルタの候補・ツールチップは、その列に見えている文字（コード／名称）で行う
// ・貼り付け（Ctrl+V）はコピーした文字（コードだけ・名称だけ）を候補から「コード:名称」へ戻して入れる
// ・編集したセルの黄色（useChangedCells）は2列で1つ（同じ値のため、片方を変えたら両方を黄色にする）
import type {
  ColDef,
  ValueFormatterParams,
  ValueParserParams,
} from 'ag-grid-community';
import type { SingleComboboxOption } from '@/components/ui/single-combobox';
import { codeOfCodeName, nameOfCodeName } from '@/utils/common/nameCode';
import { formatEmptyAsDash, withNegativeMark } from './gridCommon';

// コードの列の幅（px。8桁のコードが入る）
const CODE_COLUMN_WIDTH = 88;

// 列の値（「コード:名称」）から、その列に見せる部分を取り出す関数
type PickPart = (value: string) => string;

// 列の候補（cellEditorParams.comboOptions）。cellEditorParams が関数のときは行ごとの候補を作る
const comboOptionsOf = (params: ValueParserParams): SingleComboboxOption[] => {
  const editorParams = params.colDef.cellEditorParams;
  const resolved =
    typeof editorParams === 'function' ? editorParams(params) : editorParams;
  return Array.isArray(resolved?.comboOptions) ? resolved.comboOptions : [];
};

// 貼り付けた文字を「コード:名称」の値へ戻す（AG Grid 公式 valueParser。貼り付けと編集の確定で呼ばれる）。
// エディタで選んだ値（「コード:名称」）はそのまま。コードだけ・名称だけの文字は、列の候補から
// コード・名称・値のどれかが一致するものを1つに決めて、その値にする。決まらないときは元の値のまま。
const parseCodeNameValue = (params: ValueParserParams): unknown => {
  const text = String(params.newValue ?? '').trim();
  if (text === '') return '';
  const options = comboOptionsOf(params);
  const exact = options.find((option) => option.value === text);
  if (exact) return exact.value;
  if (text.includes(':')) return text;
  const hits = options.filter(
    (option) =>
      codeOfCodeName(option.value) === text ||
      nameOfCodeName(option.value) === text ||
      option.code === text ||
      option.label === text
  );
  return hits.length === 1 ? hits[0].value : params.oldValue;
};

// 見えている文字（コード／名称）で並べる（コードは数字の大きさの順）
const compareBy =
  (pick: PickPart) =>
  (a: unknown, b: unknown): number =>
    pick(String(a ?? '')).localeCompare(pick(String(b ?? '')), 'ja', {
      numeric: true,
    });

// 使い方：列の定義の並びの中で ...codeNameColumns('販売店コード', { headerName: '販売店', … })
// 行の型は付けない（ColDef の既定の行の型。どの表の列の定義の並び〔ColDef<行の型>〕にも置ける）
export function codeNameColumns(
  codeHeaderName: string,
  def: ColDef
): [ColDef, ColDef] {
  const id = def.colId ?? (typeof def.field === 'string' ? def.field : '');
  const prev = def.valueFormatter;
  // 値が無いときは列の既定の書式（formatEmptyAsDash）と同じく「-」を出す
  const formatterOf = (pick: PickPart) => (params: ValueFormatterParams) => {
    const value = pick(String(params.value ?? ''));
    return typeof prev === 'function'
      ? prev({ ...params, value })
      : formatEmptyAsDash({ ...params, value });
  };
  const columnOf = (pick: PickPart): ColDef => ({
    ...def,
    valueFormatter: withNegativeMark(formatterOf(pick)),
    valueParser: def.valueParser ?? parseCodeNameValue,
    comparator: def.comparator ?? compareBy(pick),
    // 列フィルタ（選択式）の候補も見えている文字で出し、その順に並べる
    filterParams: {
      valueFormatter: withNegativeMark(formatterOf(pick)),
      comparator: compareBy(pick),
      ...def.filterParams,
    },
    // 省略されたときのツールチップも見えている文字（「コード:名称」のままにしない）
    tooltipValueGetter:
      def.tooltipValueGetter ?? ((params) => pick(String(params.value ?? ''))),
    // 編集したセルの黄色を2列で共有する鍵（useChangedCells が見る）
    context: { ...def.context, cellChangeKey: id },
  });
  const codeColumn = columnOf(codeOfCodeName);
  const nameColumn = columnOf(nameOfCodeName);
  return [
    {
      ...codeColumn,
      headerName: codeHeaderName,
      colId: `${id}Code`,
      // コードの列は幅を決める（名称の列の flex・最小幅は引き継がない）
      width: CODE_COLUMN_WIDTH,
      flex: undefined,
      minWidth: undefined,
    },
    { ...nameColumn, colId: id },
  ];
}
