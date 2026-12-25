import type { ColDef } from 'ag-grid-community';
import { Info } from 'lucide-react';

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { COPY_SOURCE_COLORS, existingFuncCellStyle } from '@/styles/gridStyles';

import type { CellColorLegendItem } from './GridComponents';

// 列に固有の凡例を、その列の見出しのツールチップで出す（UI/UX分科会 第3回 決定14・15。UI/UX UX-190）。
// 列に固有の凡例は表の上に常に並べない（画面がうるさくなるため）。左端の帯・No. 列の印など、
// その列だけに付く印の凡例は No. 列の見出しに付ける。
// 表全体に関わる凡例（行全体を塗る色・いくつもの列のセルを塗る色）は、表の上に常に出す（GridLegend。
// 第3回 議事録へのコメントで「グリッド全体に対する凡例は常時表示」と整理された。UI/UX UX-211）。
// 入力できないセル（灰）・編集したセル（黄）は見れば分かるため凡例に入れない。
// AG Grid 公式の headerTooltip は文字だけで色の見本を出せず、全体の設定（省略されたときだけ出す）にも
// 縛られるため、公式の innerHeaderComponent で見出しの名前の部分を差し替えて出す。

interface LegendInnerHeaderProps {
  // 列の見出しの名前（AG Grid が渡す）
  displayName: string;
  // 凡例（innerHeaderComponentParams で渡す）
  items: CellColorLegendItem[];
}

interface LegendSwatchProps {
  item: CellColorLegendItem;
  // 白い地の上に出すとき true（表の上の凡例）。false はツールチップ（濃い色の地）の上
  onLight?: boolean;
}

// 凡例の1件の見本（帯・アイコン・セルの色）
function LegendSwatch({ item, onLight = false }: LegendSwatchProps) {
  if (item.icon) {
    return (
      <item.icon
        // ツールチップ（濃い色の地）では文字と同じ色、白い地では表の中と同じ灰にする
        className={onLight ? 'h-4 w-4 text-gray-500' : 'h-4 w-4'}
        aria-hidden="true"
      />
    );
  }
  if (item.band) {
    return (
      <span
        className="inline-block h-3.5 w-1 rounded-sm"
        style={{ backgroundColor: item.color }}
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className={`inline-block h-4 w-6 rounded-xs border ${onLight ? 'border-gray-300' : 'border-white'}`}
      style={{
        // 実績セルの印（左上の三角）は表の中と同じ描き方にする（existingFuncCellStyle）
        ...(item.actualMark ? existingFuncCellStyle() : {}),
        backgroundColor: item.color,
        ...(item.borderColor
          ? { boxShadow: `inset 0 0 0 2px ${item.borderColor}` }
          : {}),
      }}
      aria-hidden="true"
    />
  );
}

// 見出しの名前の右に「凡例あり」の印を付け、乗せると凡例を出す見出しの中身。
// 並べ替え・絞り込みの印は AG Grid の見出しのまま残す。
export function LegendInnerHeader({
  displayName,
  items,
}: LegendInnerHeaderProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          className="flex min-w-0 cursor-help items-center gap-1"
          aria-label={`${displayName}（凡例：${items.map((i) => i.label).join('、')}）`}
        >
          <span className="truncate">{displayName}</span>
          <Info className="h-4 w-4 shrink-0 text-gray-500" aria-hidden="true" />
        </span>
      </TooltipTrigger>
      {/* 吹き出しは白地（青い地だと引用などの青い帯・色の見本と重なって見分けにくいため。UI/UX分科会 第4回 決定6）。
          矢印（直下の span）は白地では枠が付かず浮くため出さない */}
      <TooltipContent
        side="bottom"
        align="start"
        className="max-w-120 border border-gray-300 bg-white text-left text-sm text-gray-700 shadow-md [&>span]:hidden"
      >
        <ul className="flex flex-col gap-1.5 py-0.5">
          {items.map((item) => (
            <li key={item.label} className="flex items-center gap-2">
              <span className="flex w-6 shrink-0 justify-center">
                <LegendSwatch item={item} onLight />
              </span>
              <span>{item.label}</span>
            </li>
          ))}
        </ul>
      </TooltipContent>
    </Tooltip>
  );
}

interface GridLegendProps {
  items: CellColorLegendItem[];
  className?: string;
}

// 表全体に関わる凡例を、表のすぐ上の行（明細追加の左）に常に出す（UI/UX UX-211）。
// 表示は「見本 → 説明」の順。色だけに頼らず必ず説明を添える（→ 06 色以外の手がかり）。
export function GridLegend({ items, className = '' }: GridLegendProps) {
  if (items.length === 0) return null;
  return (
    <ul
      className={`flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-600 ${className}`}
      aria-label="凡例"
    >
      {items.map((item) => (
        <li
          key={item.label}
          className="flex items-center gap-1 whitespace-nowrap"
        >
          <LegendSwatch item={item} onLight />
          <span>{item.label}</span>
        </li>
      ))}
    </ul>
  );
}

// 見出しの名前と印が切れない最小の列幅（px。AG Grid の列の幅は px のため、表示の幅をそのまま書く → 02 §7「列の幅」）。
// 文字の幅（半角 7・全角 11.2＝text-sm）＋印（h-4＝12.8）と間（3.2）＋セルの左右の余白（12.8）＋並べ替えの印などのゆとり（8）。
// 列幅の自動調整が見出しを測らない表でも、見出しの文字が詰められて切れないようにする
const legendHeaderMinWidth = (headerName: string | undefined): number => {
  const textWidth = [...(headerName ?? '')].reduce(
    (sum, ch) => sum + (ch.charCodeAt(0) < 0x80 ? 7 : 11.2),
    0
  );
  return Math.ceil(textWidth + 12.8 + 3.2 + 12.8 + 8);
};

// 列の定義に凡例のツールチップを付ける（公式 headerComponentParams.innerHeaderComponent）。
// 凡例が空のときは何も付けない。列の最小幅は、見出しの名前と印が切れない幅を下限にする。
export function withLegendHeader<T extends ColDef>(
  def: T,
  items: CellColorLegendItem[]
): T {
  if (items.length === 0) return def;
  return {
    ...def,
    minWidth: Math.max(def.minWidth ?? 0, legendHeaderMinWidth(def.headerName)),
    headerComponentParams: {
      ...def.headerComponentParams,
      innerHeaderComponent: LegendInnerHeader,
      innerHeaderComponentParams: { items },
    },
  };
}

interface CopySourceLegendItemsOptions {
  // コピー元ペイン（青）を入れるか（既定: 入れる）
  showReference?: boolean;
  // コピー元ペイン（青）の名前。画面のコピー元ボタンの文言に合わせる
  referenceLabel?: string;
  // 新規追加（オレンジ）を入れるか（既定: 入れる）
  showNew?: boolean;
}

// 左端の帯（コピー元ペイン＝青／コピー＝緑／新規＝オレンジ）の凡例。
// 「コピー」「新規」は全画面で同じ文言にするため、画面から変えられない（UI/UX UX-277）。
// 帯を描く共通の色（COPY_SOURCE_COLORS）と同じ色で作る。
export function copySourceLegendItems({
  showReference = true,
  referenceLabel = '販売計画(コピー元)',
  showNew = true,
}: CopySourceLegendItemsOptions = {}): CellColorLegendItem[] {
  return [
    ...(showReference
      ? [
          {
            color: COPY_SOURCE_COLORS.reference,
            band: true,
            label: referenceLabel,
          },
        ]
      : []),
    { color: COPY_SOURCE_COLORS.detail, band: true, label: 'コピー' },
    ...(showNew
      ? [{ color: COPY_SOURCE_COLORS.new, band: true, label: '新規' }]
      : []),
  ];
}
