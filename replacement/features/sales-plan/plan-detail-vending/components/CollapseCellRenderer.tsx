import type { ICellRendererParams } from 'ag-grid-community';
import { ChevronDown } from 'lucide-react';

// 折りたたみボタンを出す行（hasCollapse）と、開閉するまとまりの番号（collapseGroup）
interface CollapseRow {
  hasCollapse?: boolean;
  collapseGroup?: number;
}

// 表の context（開閉の状態と切り替え）
interface CollapseContext {
  collapsedRows?: Record<number, boolean>;
  toggleCollapse?: (groupIndex: number) => void;
}

// セルレンダラー：折りたたみボタン。
// シェブロンは開閉カード（CollapsibleCard）と同じ見た目・挙動に揃える
// （h-5 w-5・text-gray-500／展開時に 180 度回転して上向き・折り畳み時は下向き）。
export function CollapseCellRenderer(
  props: ICellRendererParams<CollapseRow, string, CollapseContext>
) {
  if (!props.data?.hasCollapse) {
    return <span>{props.value}</span>;
  }
  const isCollapsed =
    props.context?.collapsedRows?.[props.data.collapseGroup ?? -1] || false;
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (props.data?.collapseGroup !== undefined)
            props.context?.toggleCollapse?.(props.data.collapseGroup);
        }}
        className="flex cursor-pointer items-center border-none bg-transparent p-0 focus:ring-2 focus:ring-blue-500 focus:outline-none"
        aria-expanded={!isCollapsed}
        aria-label={isCollapsed ? '展開' : '折り畳み'}
      >
        <ChevronDown
          className={`h-5 w-5 text-gray-500 transition-transform ${
            isCollapsed ? '' : 'rotate-180'
          }`}
        />
      </button>
      <span>{props.value}</span>
    </div>
  );
}
