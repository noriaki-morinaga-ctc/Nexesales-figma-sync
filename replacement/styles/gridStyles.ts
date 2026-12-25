import type {
  CellClassParams,
  CellStyle,
  GridApi,
  IRowNode,
  RowClassParams,
} from 'ag-grid-community';

// グリッドセルの共通カラー方針（画面設計標準 準拠）。
// グリッドの色の値は本ファイルだけに書く（全画面共通の正）。grid.css は applyGridColorVariables が
// 登録する CSS 変数（--grid-…）で同じ色を参照し、hex を直書きしない。
// 「【NEXTSALES】画面設計標準.pptx」スライド15/21/24 の配色をここに集約し、
// 各画面のグリッド cellStyle から本ヘルパーを呼ぶことで全画面の配色を統一する。
// （inline style は原則禁止だが、AG Grid の cellStyle コールバックは設計標準で許可）
export const GRID_COLORS = {
  editable: '#ffffff', // 編集可セル：白
  readonly: '#f3f4f6', // 編集不可セル：薄い灰（gray-100。全画面共通。UX-117）
  inheritedText: '#4b5563', // 継承表示（親行の値をそのまま参照表示する等）：グレー文字（gray-600。編集不可の灰のセルの上でもコントラスト 4.5:1 以上 → 06）
  // 合計・集計行：背景は塗らない（白）。太字と下の濃い線（totalRowBorder）で示す（UX-117）。セルは totalCellStyle で付ける
  total: '#ffffff',
  totalRowBorder: '#374151', // 合計行の下の線：濃いグレー（gray-700・2px）
  planValue: '#ffffff', // 計画値：白系
  actualValue: '#f9fafb', // 実績値：ごく薄い灰（gray-50。計画値の白・編集不可の gray-100 と区別）
  // 入力変更セル背景：薄い黄。枠は付けない（UX-035）。yellow-50（#fefce8）では薄すぎたため、元の yellow-100（#fef9c3）との
  // 中間の濃さにした（UI/UX分科会 第4回 決定5・UX-269。検討事項一覧の No8 の新案の色）
  changedBg: '#fefbd6',
  // 下ペインの「選択内容を反映」等で値が入ったセルの背景：薄い水色。
  // 入力変更（薄い黄）と区別し、どのセルに反映されたかをその場で分かるようにする。
  appliedBg: '#e0f2fe',
  overText: '#b91c1c', // 100%超過：赤字（red-700。編集不可の灰のセルの上でもコントラスト 4.5:1 以上 → 06）
  // 比率の 100%超過で、経費以外の項目（函数・売上高・利益など。超えるのが良いこと）の文字色：青字
  // （blue-700。灰のセルの上でもコントラスト 4.5:1 以上 → 06。経費の項目は overText の赤。UX-096）
  overTextGood: '#1d4ed8',
  // 増減（差分）列の文字色。増加分（プラス）＝青字／減少分（マイナス）＝赤字。
  // （販売計画表（自販機）経費計画の ＋青／▲・−赤 表現を標準とする）
  increaseText: '#2563eb', // 増減の増加分（プラス）：青字
  decreaseText: '#b91c1c', // 増減の減少分（マイナス）：赤字（red-700 → 06）
  neutralText: '#374151', // 増減なし（±0）・実数表示の文字：濃いグレー
  // 入力できるプルダウンのセルの右端の印（▼）：グレー（gray-500。白地で約4.8:1・灰のセルでも 3:1 以上。UX-103）
  pulldownMark: '#6b7280',
  // 計画詳細(自販機)の率の入力欄の枠（実績セルの印ではない）。
  existingFuncBorder: '#93c5fd', // 落ち着いた薄青
  // 実績セル（実績が反映された月のセル）の印。枠は付けず、セルの左上に小さな三角を出す
  // （existingFuncCellStyle を使う。UX-045）。
  actualMark: '#2563eb', // 実績セルの印（左上の三角）：青（blue-600）
  // 計算式（派生）セルにホバー中、その算出元セルを示す強調枠（濃い青）。
  // 実体は grid.css の `.ag-cell.formula-ref-highlight`（--grid-source-highlight-border で参照）。
  sourceHighlightBorder: '#2563eb', // 算出元セルの強調枠：濃い青
  // 列グループの区切り線：薄い青。まとまった列グループ（例：追加口分割の自部署負担分／分割先ごとの
  // ケース・バラ・金額）の境目を、通常の縦罫線（gridLine）より太く示す。
  groupDivider: '#93c5fd',
  // 通常の罫線色：薄いグレー。GRID_THEME（gridCommon.ts）の borderColor にも使う。
  // 見出しの段の間を短い線で区切る場合など、テーマの罫線と同じ色で描くときに使う。
  gridLine: '#e5e7eb',
  // 行ハイライト（1行全体）。CSSクラスによる行強調で使用する。
  // データ種の区切り（見出し）行：グレー。値を持たない見出し行の背景に使う。
  // 編集不可セル（readonly）より一段濃くして「行の集まりの境目」を示す。文字は太字・濃いグレー（UX-117）。
  sectionRowBg: '#e5e7eb', // gray-200
  sectionRowText: '#374151', // gray-700
  // 警告行（計画差異が大きい等）：薄い赤（red-100。行の中の赤字 red-700 とのコントラスト 4.5:1 以上 → 06。entryAlertRowBg と同じ色）
  alertRowBg: '#fee2e2',
  // 期限超過のセルの背景：薄い赤（grid.css の .cell-overdue。UI/UX UX-028・UX-286 → 02 §7「期限超過の表示」）
  overdueBg: '#fee2e2',
  // 支払詳細(追加口請求書有)の追加口明細で、請求NET＜計画NET（サマリ商品の計画）・計画に無い明細の行（UI/UX UX-149）。
  // 行全体は薄い赤で示し、担当者が直す・確かめる列（支払NET〈追加口分〉・支払NET〈全体〉・
  // 拡売費バラ単価〈NET未承認〉・照合支払区分）だけをセルの内側の赤い枠で強調する（grid.css の .cell-entry-alert-frame。
  // 濃い赤で塗るのは大げさなため枠にした → Figma 支払詳細(追加口請求書有) #2・UI/UX UX-214）。
  entryAlertRowBg: '#fee2e2', // 行全体：薄い赤（red-100）
  entryAlertCellBorder: '#ef4444', // 強調する列の枠：赤（red-500。薄い赤の背景との差 3:1 以上 → 06）
  localeContractRowBg: '#dcfce7', // 読み取り専用の特例行（ロケ契約料等）：緑系
  // 分割のまとまり（UI/UX UX-168）：枝番の「└」の線と、開いている分割の親行の上・最後の枝番行の下の線
  //（grid.css の .cell-split-〇〇・.row-split-〇〇）。No. 列の左端の帯は付けない（青い帯は計画引用だけ。UI/UX分科会 第4回 決定6）
  splitParentBand: '#2563eb', // blue-600（枝番の「└」）
  splitGroupLine: '#60a5fa', // blue-400（主張が強すぎないよう blue-700 から薄くした → Figma 支払詳細(追加口請求書有) #49・UX-224）
  // ヘッダー（列見出し）：薄い青の背景・紺の文字・列の区切りは上下を空けた薄いグレーの線
  // （UI/UX分科会 決定事項21＝宮澤案。GRID_THEME の headerBackgroundColor 等で使う。UX-031）
  headerBackground: '#eaf0fb',
  headerText: '#14275e',
  headerColumnDivider: '#aeb9ca',
  // 編集できる列があるグリッドの、編集できない列・列グループの見出し：グレーの背景・グレーの文字
  // （編集できる列の見出しは上の薄い青＋紺のまま。gridHeaderStyle で使う。UX-050）。
  // 入力の無い一覧では、押しても動かない列の見出しに使う（UX-287）
  headerReadonlyBackground: '#f3f4f6', // gray-100
  headerReadonlyText: '#4b5563', // gray-600（背景の上でコントラスト 4.5:1 以上 → 06）
  // 年間集計・拡売費集計の表（UI/UX分科会 第2回 決定11＝ASD木村の案1・UX-133）：
  // 項目の列の背景（薄い灰青）と、予算・前年実績の行の文字（灰。計画／実績の行を目立たせる）
  aggItemBackground: '#f1f5f9', // slate-100
  aggSubRowText: '#6b7280', // gray-500（白の上でコントラスト 4.5:1 以上 → 06）
  // 数式ガイド：クリック（起点）セルの強調。青背景＋青「実線」枠。
  // 背景は合計行(total)と同色だが、青実線枠と用途（クリック時のみ表示）で区別する。
  clickHighlightBg: '#dbeafe', // クリックセル背景：薄い青
  clickHighlightBorder: '#3b82f6', // クリックセル枠：青（実線）
  // 数式ガイド：参照セル（算出元）の強調。緑背景＋緑「実線」枠。
  // 依存セルとは色相に加え線種（実線/破線）でも区別する（赤緑色覚配慮＝呼び出し側で指定）。
  refHighlightBg: '#bbf7d0', // 参照セル背景：薄い緑
  refHighlightBorder: '#22c55e', // 参照セル枠：緑（実線）
  // 数式ガイド：依存セル（起点セルの変更で影響を受ける先）の強調。オレンジ背景＋オレンジ「破線」枠。
  dependentBg: '#fed7aa', // 依存セル背景：薄いオレンジ
  dependentBorder: '#f97316', // 依存セル枠：オレンジ（破線）
  // 必須項目が未入力のセルの強調。赤「破線」枠＋赤字（背景は塗らない）。
  // 「未保存の差分（changedBg＝薄い黄の背景だけ・枠なし）」とは用途が異なるため、
  // 色・線種・背景の有無で分ける。数式ガイドの依存セル（オレンジ破線）とは背景の有無で区別する。
  requiredEmptyBorder: '#b91c1c', // 必須未入力セルの枠・文字：赤（破線。red-700 → 06）
  // 固定上段（単位・税抜き注記行＝pinnedTopRowData）とデータ行の境目に引く罫線。
  // テーマの行罫線（borderColor＝gridLine）より濃くして「ヘッダー相当の行の終わり」を示す。
  pinnedRowBorder: '#9ca3af',
  // ── 画面独自の <style>・cellStyle で使う色（以前は各画面に hex を直書きしていたもの）──
  background: '#ffffff', // グリッド・セルの既定の背景：白（GRID_THEME の backgroundColor）
  strongDivider: '#d1d5db', // 濃いめの区切り線（項目の境目・四半期の境目・見出しの縦線）
  editingBg: '#fef08a', // 編集中のセルの背景：黄
  editingBorder: '#fbbf24', // 編集中のセルの枠：濃い黄
  rejectedBg: '#f9fafb', // 不採用行の背景：readonly より薄い灰（gray-50。変更できる行と区別）
  treeLevel1Bg: '#f9fafb', // 集計ツリーの2階層目のラベル列：ごく薄いグレー
  treeLevel2Bg: '#f3f4f6', // 集計ツリーの3階層目のラベル列：薄いグレー
  // 行を開いたときの見た目（grid.css の grid-mirrored-detail。Figma 計画一覧 #43・UX-288）
  openedRowBg: '#e2ecf9', // 開いた親の行：薄い青（見出しの薄い青より少し濃い）
  detailFrameBorder: '#60a5fa', // 中の表を囲む枠：青（blue-400）
  detailBlankBg: '#f3f4f6', // 枠の中の何も入らない部分：グレー（gray-100）
  detailRowBg: '#f9fafb', // 展開した詳細行（masterDetail）の背景：ごく薄いグレー
  displayOnlyBg: '#f7f7f7', // 一覧の明細グリッドの表示専用の列：ごく薄いグレー
  mutedText: '#888888', // 合計行の項目名を目立たせない文字：グレー
  salesCategoryBg: '#D9F2FF', // 販売計画の区分（見出し列）：薄い水色
  paymentCategoryBg: '#CFEFD6', // 支払の区分（見出し列）：薄い緑
  salesHeaderBg: '#1e90ff', // 販売計画の集計表（TOP）の見出し：青
  paymentHeaderBg: '#32cd32', // 支払の集計表（TOP）の見出し：緑
  unifiedBorder: '#cfcfcf', // 枠と行の区切りを太線でそろえる表（grid-unified）の線：グレー
  checkboxBorder: '#6b7280', // 選べるチェックボックス（未チェック）の枠：濃いグレー
  checkboxDisabledBorder: '#d1d5db', // 選べないチェックボックスの枠：薄いグレー
  selectionDisabledBg: '#f7f7f7', // 選べない行のチェックボックス列：ごく薄いグレー
  highlightBorderBg: '#eff6ff', // 強調枠を付けたセルの背景：ごく薄い青
  // ── 実販EDI（実販FACT）の突合（計画詳細(マージン率固定)。補足8-7）──
  // 追加の行をドラッグ中に、突合できる計画行に付ける破線の枠：青
  ediDropBorder: '#2563eb',
  // 計画納価と結び付いていないEDI納価（計画納価が空欄の追加の行）のセル：赤の塗り＋白の太字
  ediMismatchBg: '#dc2626',
  ediMismatchText: '#ffffff',
  // 計画行に反映済みのEDI納価のセル：薄い緑の背景＋緑の文字（green-800。コントラスト 4.5:1 以上 → 06）
  ediReflectedBg: '#ecfdf5',
  ediReflectedText: '#166534',
  // 計画納価とEDI納価が違う（手動で突合した）行の計画納価のセル：黄みのオレンジの塗り（閾値のアラートと同じ見せ方）
  ediPriceDiffBg: '#fcd34d',
} as const;

// ── コピー由来（行の追加経路）を示す左端カラーバー ──────────────
// 明細グリッドに追加された行が「どの操作でコピー／追加されたか」を、
// 左端の列（No. 等）のセルの左ボーダー帯で示す（全画面で同一カラーに統一）。
// 行背景色は反映済/不採用などの状態表示に使う画面があるため、
// 痕跡表現は背景ではなく左ボーダーに寄せて衝突を避ける。
export const COPY_SOURCE_COLORS = {
  reference: '#2563eb', // 計画引用＝参照ペインからのコピー：青
  detail: '#16a34a', // グリッドのコピーアイコンによる行コピー：緑
  new: '#ea580c', // 明細追加（新規行）：オレンジ
} as const;

export type CopySource = keyof typeof COPY_SOURCE_COLORS;

// 追加・コピーした行を1秒強調する色（左端の帯の色を薄くした色 → 02 §8「行の追加位置」・UX-112）。
// 共通フック useRevealNewRows が行に付ける data-reveal-source と grid.css で使う。
export const COPY_SOURCE_FLASH_COLORS = {
  reference: '#dbeafe', // 青（blue-100）
  detail: '#dcfce7', // 緑（green-100）
  new: '#ffedd5', // オレンジ（orange-100）
} as const satisfies Record<CopySource, string>;

// GRID_COLORS・COPY_SOURCE_COLORS・COPY_SOURCE_FLASH_COLORS を CSS 変数として :root に登録する（grid.css が参照する）。
// 変数名はキーをケバブケースにしたもの（例：changedBg → --grid-changed-bg、
// COPY_SOURCE_COLORS.new → --grid-copy-new、COPY_SOURCE_FLASH_COLORS.new → --grid-copy-flash-new）。main.tsx で描画前に1回呼ぶ。
const GRID_COLOR_STYLE_ID = 'grid-color-variables';
// 表の必須の列の見出しに付ける印（grid.css の .header-required が --grid-required-mark で描く → 02 §7「必須の列の見出し（※）」）。
// CSS の content に全角の記号を直接書くと Figma Make で文字化けするため（→ 01・UX-123）、JS から変数で渡す
export const GRID_REQUIRED_MARK = '※';
export function applyGridColorVariables(): void {
  if (document.getElementById(GRID_COLOR_STYLE_ID)) return;
  const toKebab = (key: string) =>
    key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  const declarations = [
    ...Object.entries(GRID_COLORS).map(
      ([key, color]) => `--grid-${toKebab(key)}: ${color};`
    ),
    ...Object.entries(COPY_SOURCE_COLORS).map(
      ([key, color]) => `--grid-copy-${toKebab(key)}: ${color};`
    ),
    ...Object.entries(COPY_SOURCE_FLASH_COLORS).map(
      ([key, color]) => `--grid-copy-flash-${toKebab(key)}: ${color};`
    ),
    `--grid-required-mark: ${JSON.stringify(GRID_REQUIRED_MARK)};`,
  ];
  const style = document.createElement('style');
  style.id = GRID_COLOR_STYLE_ID;
  style.textContent = `:root { ${declarations.join(' ')} }`;
  document.head.appendChild(style);
}

// コピー由来に応じた左ボーダー帯の cellStyle 断片を返す。
// 左端の列の cellStyle にスプレッド合成して使う（未設定時は空＝帯なし）。
export function copySourceLeftBorder(
  copySource?: CopySource | null
): CellStyle {
  if (!copySource) return {};
  return { borderLeft: `0.25rem solid ${COPY_SOURCE_COLORS[copySource]}` };
}

// 合計行・区切り行のスタイル関数に渡す追加のスタイル（強調の枠など、値が無いときの undefined も渡せる）
type CellStyleInput = Record<string, string | number | undefined>;

// 値の無い（undefined の）項目を捨てる。AG Grid は undefined の項目をスタイルから消すため、
// 渡したままにすると、ほかの指定（強調の枠など）とぶつかって消えることがある
const definedStyle = (base: CellStyleInput): CellStyleInput =>
  Object.fromEntries(Object.entries(base).filter(([, v]) => v !== undefined));

// 行種別（計画／実績／合計）に対応する背景色を返す。
export type RowKind = 'plan' | 'actual' | 'total';

export function rowKindColor(kind: RowKind): string {
  switch (kind) {
    case 'total':
      return GRID_COLORS.total;
    case 'actual':
      return GRID_COLORS.actualValue;
    case 'plan':
    default:
      return GRID_COLORS.planValue;
  }
}

// 行種別に応じた背景色の行のスタイル（getRowStyle 用）を返す（base に追加スタイルをマージ可能）。
export function rowKindBg(kind: RowKind, base: CellStyleInput = {}): CellStyle {
  // 行（getRowStyle）に付けるため、合計行の下の線は行の下の枠で描く（セルの内側の影は行では隠れる）
  if (kind === 'total')
    return {
      backgroundColor: GRID_COLORS.total,
      fontWeight: 'bold',
      borderBottom: `2px solid ${GRID_COLORS.totalRowBorder}`,
      ...definedStyle(base),
    } as CellStyle;
  return { backgroundColor: rowKindColor(kind), ...base } as CellStyle;
}

// 合計・集計行のセルの cellStyle（背景は白・太字・下に濃い 2px の線。UX-117）。
// 合計行のセルは背景色だけでなく、必ずこれで付ける（下の線が合計行の印になる）。base に追加のスタイルをマージできる。
type TotalCellStyle = Record<
  'backgroundColor' | 'fontWeight' | 'boxShadow',
  string
>;
export function totalCellStyle(): TotalCellStyle;
export function totalCellStyle<T extends CellStyleInput>(
  base: T
): TotalCellStyle & T;
export function totalCellStyle(base: CellStyleInput = {}): CellStyleInput {
  return {
    backgroundColor: GRID_COLORS.total,
    fontWeight: 'bold',
    // 下の線はセルの内側の影で描く（border だとセルの右の透明な枠との角が欠けるため）
    boxShadow: `inset 0 -2px 0 ${GRID_COLORS.totalRowBorder}`,
    ...definedStyle(base),
  };
}

// データ種の区切り（見出し）行のセルの cellStyle（グレーの背景・濃いグレーの太字。UX-117）。
type SectionRowCellStyle = Record<
  'backgroundColor' | 'color' | 'fontWeight',
  string
>;
export function sectionRowCellStyle(): SectionRowCellStyle;
export function sectionRowCellStyle<T extends CellStyleInput>(
  base: T
): SectionRowCellStyle & T;
export function sectionRowCellStyle(base: CellStyleInput = {}): CellStyleInput {
  return {
    backgroundColor: GRID_COLORS.sectionRowBg,
    color: GRID_COLORS.sectionRowText,
    fontWeight: 'bold',
    ...definedStyle(base),
  };
}

// 編集可否に応じた背景色（編集可=白 / 編集不可=灰）の cellStyle を返す。
export function editableBg(editable: boolean, base: CellStyle = {}): CellStyle {
  return {
    backgroundColor: editable ? GRID_COLORS.editable : GRID_COLORS.readonly,
    ...base,
  };
}

// 比率（予算比・前年比など。％値）が 100%（=100）を超えたときの文字色（UI/UX UX-096）。
// 経費の項目（量経追加口・拡売費・売上原価・変動費・売上値引）は赤（overText）、
// それ以外の項目（函数・売上高・利益など）は青（overTextGood）。超えていなければ undefined（既定の黒）。
// value は％値（例: 105 で 105%）。'20.0%' のような％付き文字列・カンマ区切りも許容（parseFloat で数値化）。
export function rateOverTextColor(
  value: unknown,
  isExpense: boolean
): string | undefined {
  const num =
    typeof value === 'number'
      ? value
      : parseFloat(String(value ?? '').replace(/,/g, ''));
  if (!Number.isFinite(num) || num <= 100) return undefined;
  return isExpense ? GRID_COLORS.overText : GRID_COLORS.overTextGood;
}

// 率（％）セル用。100%（=100）超過なら文字色を付けた cellStyle を返す（色は rateOverTextColor）。
// isExpense：経費の項目の列か（既定 false＝青）。base に背景色等を渡してマージできる。
export function rateCellStyle(
  value: unknown,
  base: CellStyle = {},
  isExpense = false
): CellStyle {
  const color = rateOverTextColor(value, isExpense);
  return color ? { ...base, color } : { ...base };
}

// 入力変更セルの強調スタイル（薄い黄の背景だけ。枠は付けない）。一覧上のみで使用。
export function changedCellStyle(base: CellStyle = {}): CellStyle {
  return {
    backgroundColor: GRID_COLORS.changedBg,
    ...base,
  };
}

// 必須項目が未入力のセルの強調（赤の破線枠＋赤字）。
// 背景は塗らず base（通常は編集可＝白）をそのまま活かすことで、
// 「未保存の差分（changedCellStyle＝黄背景＋オレンジ実線枠）」と重ならないようにする。
// 文字色も赤にするのは、未選択時に表示される「ー」自体を手がかりとし、
// 色相のみで区別させないため（guidelines/06_accessibility.md）。
export function requiredEmptyCellStyle(base: CellStyle = {}): CellStyle {
  return {
    ...base,
    borderColor: GRID_COLORS.requiredEmptyBorder,
    borderWidth: '1px',
    borderStyle: 'dashed',
    color: GRID_COLORS.requiredEmptyBorder,
  };
}

// 実績セル（実績が反映された月のセル）の印。枠は付けず、セルの左上に小さな青い三角を出す
// （背景のグラデーションで描く。三角の一辺 0.625rem。→ 02 §7「実績セルの印」・UX-045）。
// base に背景色（通常は planValue=白・readonly=灰）を渡してマージできる（背景色はそのまま残る）。
export function existingFuncCellStyle(base: CellStyle = {}): CellStyle {
  return {
    ...base,
    backgroundImage: `linear-gradient(135deg, ${GRID_COLORS.actualMark} 50%, transparent 50%)`,
    backgroundSize: '0.625rem 0.625rem',
    backgroundRepeat: 'no-repeat',
    backgroundPosition: 'left top',
  };
}

// ============================================
// 分割のまとまりの表示（UI/UX UX-168 → 02 §7「分割した行のまとまり」）
// ============================================
// 分割の親行（枝番を持つ行）と枝番行（分割先）を、「└」の字下げと開いているまとまりの上下の線で1つに見せる。
// No. 列の左端の帯は付けない（青い帯は計画引用の行だけ。UI/UX分科会 第4回 決定6）。色・形は grid.css が持つ。
export const SPLIT_CELL_CLASS = {
  parent: 'cell-split-parent', // No. 列：分割の親行（今は見た目の指定なし。まとまりの目印）
  branch: 'cell-split-branch', // No. 列：先頭に「└」・字下げ
} as const;
export const SPLIT_ROW_CLASS = {
  start: 'row-split-start', // 開いている分割の親行：上に太い線
  end: 'row-split-end', // 最後の枝番行：下に太い線
} as const;

/**
 * 分割の No. 列に付ける cellClassRules（枝番の「└」。左端の帯は付けない → UI/UX分科会 第4回 決定6）。
 * isParent：枝番を持つ親行か、isBranch：枝番行か（どちらも行データで判定する）。
 */
export function splitNoCellClassRules<T>(
  isParent: (data: T | undefined, params: CellClassParams) => boolean,
  isBranch: (data: T | undefined) => boolean
) {
  return {
    [SPLIT_CELL_CLASS.parent]: (p: CellClassParams) =>
      !isBranch(p.data) && isParent(p.data, p),
    [SPLIT_CELL_CLASS.branch]: (p: CellClassParams) => isBranch(p.data),
  };
}

/**
 * 開いている分割のまとまりの上下の線を付ける rowClassRules。
 * 表示中の次の行が枝番なら親行（上に線）、枝番行で次の行が枝番でなければ最後の枝番（下に線）。
 * 開閉（外部フィルター）を変えたあとは api.redrawRows() で付け直す。
 */
export function splitGroupRowClassRules<T>(
  isBranch: (data: T | undefined) => boolean
) {
  const nextIsBranch = (p: RowClassParams) => {
    const i = p.node.rowIndex;
    if (i == null) return false;
    return isBranch(p.api.getDisplayedRowAtIndex(i + 1)?.data);
  };
  return {
    [SPLIT_ROW_CLASS.start]: (p: RowClassParams) =>
      !isBranch(p.data) && nextIsBranch(p),
    [SPLIT_ROW_CLASS.end]: (p: RowClassParams) =>
      isBranch(p.data) && !nextIsBranch(p),
  };
}

/**
 * 分割の行（親行・枝番行）だけを描き直し、まとまりの上下の線を付け直す。
 * 枝番の追加・削除で「最後の枝番」が変わっても、値の変わらない行は描き直されないため、
 * 表の onRowDataUpdated から呼ぶ（新しい行の光らせ〔useRevealNewRows〕より先に呼ぶ）。
 */
export function redrawSplitRows<T>(
  api: GridApi,
  isSplitRow: (data: T | undefined) => boolean
) {
  const rowNodes: IRowNode[] = [];
  api.forEachNode((n) => {
    if (isSplitRow(n.data as T | undefined)) rowNodes.push(n);
  });
  if (rowNodes.length > 0) api.redrawRows({ rowNodes });
}
