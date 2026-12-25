import { SquarePen, Trash2 } from 'lucide-react';
import type { ICellRendererParams } from 'ag-grid-community';
import {
  GRID_ACTION_COLUMN,
  RowActions,
  rowActionsColumnWidths,
} from '@/components/grid';

// アクションセルレンダラー（更新・削除。共通部品 RowActions で2個を並べる → UX-126・02 §7「行の操作」）
const ActionsCellRenderer = (props: ICellRendererParams) => {
  const { onEditRow, onDeleteRow } = props.context;

  if (!props.data) return null;

  return (
    <RowActions
      actions={[
        {
          label: '更新',
          icon: SquarePen,
          tone: 'blue',
          onClick: () => onEditRow(props.data),
        },
        {
          label: '削除',
          icon: Trash2,
          tone: 'red',
          onClick: () => onDeleteRow(props.data),
        },
      ]}
    />
  );
};

// 操作の列の部品（セルの部品と幅。幅は操作の数＝2個で決める → UX-126）。列の定義に ...ACTIONS_CELL_COLUMN で書く
export const ACTIONS_CELL_COLUMN = {
  ...GRID_ACTION_COLUMN,
  cellRenderer: ActionsCellRenderer,
  ...rowActionsColumnWidths(2),
};
