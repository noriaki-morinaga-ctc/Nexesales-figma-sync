// 表示を切り替えるセグメント型の切替（全画面共通。UI/UX UX-056 → 02 §6「表示の切替（SegmentToggle）」）。
// 見た目は役割（kind）で3種類に分ける（検討事項一覧 No.67 案②・UI/UX UX-285）。
// tab＝表示する中身を切り替えるタブ（親のタブ・親子の無いタブ）：Asahi Blue の枠と塗り。
// child＝親のタブの右に続く子の切替（商品区分・集計期間など）：淡い青。
// option＝同じ中身の見え方だけを変える切替（原価軸・表示単位・ON／OFF など）：グレー地に白い選択。
import type { ReactNode } from 'react';

export interface SegmentToggleOption<T extends string> {
  value: T;
  label: ReactNode;
  // マウスを乗せたときの説明（何を表示するかが名前だけで分からないとき → 02 §6「表示の切替ボタンの説明」）
  title?: string;
  // 件数（明細の件数など）。渡すと名前の右に小さい文字（text-xs）で添える（→ 02 §6「切替に件数を出す」・UI/UX UX-118）
  count?: number;
  // 押せない選択肢（灰色の文字で押せない。理由は title に書く）。渡さない画面の見た目・動きは変わらない
  disabled?: boolean;
}

interface SegmentToggleProps<T extends string> {
  options: SegmentToggleOption<T>[];
  // 選ばれている値（どれも選ばれていないときは null）
  value: T | null;
  onChange: (value: T) => void;
  // 切替のまとまりの名前（読み上げ用。例：「金額単位」）
  ariaLabel: string;
  // 追加クラス（余白の調整など。色・枠・高さは指定しない）
  className?: string;
  // 大きさ。md＝既定（高さ h-8）、sm＝条件の帯など詰めて並べる所の小さい版（高さ h-7・左右の余白 px-2.5）、
  // lg＝画面でいちばん大事な切替の大きい版（高さ h-10・文字 text-base・件数 text-sm。計画詳細の「販売計画(詳細)｜拡売費計画」。UI/UX UX-144）
  size?: 'md' | 'sm' | 'lg';
  // 役割。tab＝既定、child＝親のタブに続く子、option＝値の見え方の切替（→ 02 §6「切替の3種類」）
  kind?: 'tab' | 'child' | 'option';
}

// 役割ごとの枠・区切り・選択中・選択していない側の見た目
const KIND_CLASSES = {
  tab: {
    group: 'overflow-hidden border-2 border-brand-blue',
    divider: 'border-l-2 border-brand-blue',
    selected: 'bg-brand-blue font-medium text-white',
    normal: 'bg-white font-medium text-brand-blue hover:bg-blue-50',
    disabled: 'bg-white font-medium text-gray-400',
  },
  child: {
    group:
      'overflow-hidden border border-brand-blue-soft-border bg-brand-blue-soft',
    divider: 'border-l border-brand-blue-soft-divider',
    selected: 'bg-brand-blue-soft-selected font-bold text-brand-blue',
    normal: 'font-medium text-brand-blue hover:bg-brand-blue-soft-hover',
    disabled: 'font-medium text-gray-400',
  },
  option: {
    group: 'gap-0.5 bg-gray-200 p-0.5',
    divider: '',
    selected: 'rounded-md bg-white font-bold text-brand-blue shadow-sm',
    normal: 'rounded-md font-medium text-gray-600 hover:bg-gray-100',
    disabled: 'rounded-md font-medium text-gray-400',
  },
} as const;

// 大きさごとの高さ（枠）・ボタンの左右の余白と文字の大きさ・件数の文字の大きさ
const SIZE_CLASSES = {
  md: { group: 'h-8', button: 'px-3 text-sm', count: 'text-xs' },
  sm: { group: 'h-7', button: 'px-2.5 text-sm', count: 'text-xs' },
  lg: { group: 'h-10', button: 'px-4 text-base', count: 'text-sm' },
} as const;

export function SegmentToggle<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
  size = 'md',
  kind = 'tab',
}: SegmentToggleProps<T>) {
  const kindClasses = KIND_CLASSES[kind];
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`flex ${SIZE_CLASSES[size].group} rounded-lg ${kindClasses.group} ${className}`}
    >
      {options.map((option, i) => {
        const selected = option.value === value;
        // 押せない選択肢は灰色の文字（マウスを重ねても色を変えない）
        const stateClass = option.disabled
          ? `cursor-not-allowed ${kindClasses.disabled}`
          : selected
            ? kindClasses.selected
            : kindClasses.normal;
        return (
          <button
            key={option.value}
            type="button"
            title={option.title}
            aria-pressed={selected}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
            className={`${SIZE_CLASSES[size].button} whitespace-nowrap transition-colors ${
              i > 0 ? kindClasses.divider : ''
            } ${stateClass}`}
          >
            {option.label}
            {/* 件数は名前より小さい文字で右に添える（見出しの行の幅を取りすぎないよう括弧は付けない） */}
            {option.count !== undefined && (
              <span
                className={`ml-1 ${SIZE_CLASSES[size].count} font-normal tabular-nums`}
              >
                {option.count}
                <span className="sr-only">件</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
