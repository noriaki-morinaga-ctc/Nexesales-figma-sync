import { useState, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { RowActionMenu } from './GridComponents';

// 明細の行の操作（コピー・削除・分割など）を出す共通部品（UI/UX UX-126。UI/UX分科会 第2回 決定10 → 02 §7「行の操作」）。
// 表が持つ操作が3個までのときはアイコンを行に並べ、4個以上のときは「︙」のメニュー（RowActionMenu）にまとめる。
// 個数は表ごとに固定（その表が持つ操作の数）。行によって押せない操作は消さずに灰色にし、理由をツールチップに出す。
// 列の幅は rowActionsColumnWidth(操作の数) を width・minWidth・maxWidth に使う（右端に pinned: 'right'）。

/** 並べるのは3個まで。4個以上は「︙」のメニューにまとめる */
export const ROW_ACTIONS_MAX_INLINE = 3;

/** 操作の色（メニューと同じ。分割＝青・コピー＝緑・削除＝赤・戻す〔振替元へ戻す〕＝橙・そのほか＝グレー） */
export type RowActionTone = 'blue' | 'green' | 'red' | 'orange' | 'gray';

export interface RowAction {
  /** 操作の名前（ツールチップ・メニューの項目名） */
  label: string;
  /** アイコン（lucide-react） */
  icon: LucideIcon;
  /** 色 */
  tone: RowActionTone;
  /** 押したときの処理 */
  onClick: () => void;
  /** 押せない理由（文字があれば灰色で押せず、理由をツールチップ・項目名に添える） */
  disabledReason?: string | null;
  /** 理由を出さずに押せなくする */
  disabled?: boolean;
  /**
   * 押したときに、アイコンのすぐ下に小さい窓（Popover）を出して中身を描く（行数を入れて分割するなど → shared/common/RowCountPopover）。
   * 渡すと onClick は呼ばない（窓の中の操作で close を呼んで閉じる）。「︙」のメニューにまとめたときは、項目を選ぶと「︙」の下に窓を出す。
   * UI/UX分科会 第4回 決定1・2（UX-273）
   */
  popover?: (close: () => void) => ReactNode;
}

// 色ごとのクラス（並べるアイコン・メニューの項目）
const INLINE_TONE_CLASS: Record<RowActionTone, string> = {
  blue: 'text-brand-blue hover:bg-blue-50 hover:text-brand-blue-dark focus:ring-blue-500',
  green:
    'text-green-600 hover:bg-green-50 hover:text-green-800 focus:ring-green-500',
  red: 'text-red-600 hover:bg-red-50 hover:text-red-800 focus:ring-red-500',
  orange:
    'text-orange-500 hover:bg-orange-50 hover:text-orange-700 focus:ring-orange-500',
  gray: 'text-gray-600 hover:bg-gray-100 hover:text-gray-800 focus:ring-gray-500',
};
const MENU_TONE_CLASS: Record<RowActionTone, string> = {
  blue: 'text-brand-blue focus:text-brand-blue',
  green: 'text-green-600 focus:text-green-600',
  red: 'text-red-600 focus:text-red-600',
  orange: 'text-orange-500 focus:text-orange-500',
  gray: 'text-gray-700 focus:text-gray-700',
};

// 操作の列の幅（px。AG Grid の列の幅は表示したい幅をそのまま書く → 02 §7「列の幅」）。
// 「︙」1つと、アイコン1つは 45。アイコンを1つ足すごとに 23（アイコン 1.5rem＋間 0.25rem）。
export function rowActionsColumnWidth(count: number): number {
  const shown = count > ROW_ACTIONS_MAX_INLINE ? 1 : Math.max(count, 1);
  return 45 + (shown - 1) * 23;
}

// 操作の列の width・minWidth・maxWidth（どれも rowActionsColumnWidth(操作の数)）。列の定義に ...rowActionsColumnWidths(数) で書く。
// 3つとも同じにして、保存した列の幅（useGridColumnState）が残っていても操作の数の幅にそろえる。
export function rowActionsColumnWidths(count: number) {
  const width = rowActionsColumnWidth(count);
  return { width, minWidth: width, maxWidth: width };
}

interface RowActionsProps {
  /** その表が持つ操作（行によって押せないものも消さずに渡す） */
  actions: RowAction[];
  /** 読み上げの対象（例：サマリ商品名）。アイコンの aria-label を「〇〇をコピー」にする */
  subject?: string;
}

export function RowActions({ actions, subject }: RowActionsProps) {
  // 「︙」のメニューで選んだ、小さい窓を出す操作（メニューを閉じた後に「︙」の下へ窓を出す）
  const [popoverAction, setPopoverAction] = useState<RowAction | null>(null);
  if (actions.length > ROW_ACTIONS_MAX_INLINE) {
    return (
      <Popover
        open={popoverAction !== null}
        onOpenChange={(open) => {
          if (!open) setPopoverAction(null);
        }}
      >
        <PopoverAnchor asChild>
          <div className="h-full">
            <RowActionMenu>
              {actions.map((a) => {
                const off = a.disabled || !!a.disabledReason;
                const Icon = a.icon;
                return (
                  <DropdownMenuItem
                    key={a.label}
                    onClick={
                      off
                        ? undefined
                        : a.popover
                          ? () => setPopoverAction(a)
                          : a.onClick
                    }
                    // 行の操作（コピー・削除など）は値を変えるため「入力あり」にする（→ ui/use-input-activity）
                    data-input-activity-edit={off ? undefined : ''}
                    disabled={off}
                    title={a.disabledReason ?? undefined}
                    className={off ? 'text-gray-400' : MENU_TONE_CLASS[a.tone]}
                  >
                    <Icon className="h-4 w-4" />
                    {a.disabledReason
                      ? `${a.label}（${a.disabledReason}）`
                      : a.label}
                  </DropdownMenuItem>
                );
              })}
            </RowActionMenu>
          </div>
        </PopoverAnchor>
        <PopoverContent align="end" className="w-auto p-3">
          {popoverAction?.popover?.(() => setPopoverAction(null))}
        </PopoverContent>
      </Popover>
    );
  }
  return (
    <div className="flex h-full items-center justify-center gap-1">
      {actions.map((a) => {
        const off = a.disabled || !!a.disabledReason;
        if (a.popover && !off)
          return (
            <PopoverActionButton key={a.label} action={a} subject={subject} />
          );
        const Icon = a.icon;
        return (
          <button
            key={a.label}
            type="button"
            onClick={off ? undefined : a.onClick}
            data-input-activity-edit={off ? undefined : ''}
            disabled={off}
            aria-label={subject ? `${subject}を${a.label}` : a.label}
            title={
              a.disabledReason ? `${a.label}（${a.disabledReason}）` : a.label
            }
            className={`rounded p-1 transition-colors focus:ring-2 focus:outline-none ${
              off
                ? 'cursor-not-allowed text-gray-300'
                : INLINE_TONE_CLASS[a.tone]
            }`}
          >
            <Icon className="h-4 w-4" />
          </button>
        );
      })}
    </div>
  );
}

interface PopoverActionButtonProps {
  action: RowAction;
  subject?: string;
}

// 押すと小さい窓を開く操作のアイコン（RowAction.popover）。見た目は並べるアイコンと同じ
function PopoverActionButton({ action, subject }: PopoverActionButtonProps) {
  const [open, setOpen] = useState(false);
  const Icon = action.icon;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={subject ? `${subject}を${action.label}` : action.label}
          aria-haspopup="dialog"
          title={action.label}
          className={`rounded p-1 transition-colors focus:ring-2 focus:outline-none ${INLINE_TONE_CLASS[action.tone]}`}
        >
          <Icon className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-3">
        {action.popover?.(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  );
}
