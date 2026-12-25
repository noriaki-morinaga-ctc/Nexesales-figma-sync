// 支払詳細(自販機)：RowMenuCellRenderer（セルの部品）
import { Trash2, Copy } from 'lucide-react';
import { ICellRendererParams } from 'ag-grid-community';
import { RowActions, type RowAction } from '@/components/grid';
import { isSplitDestRow } from '@/features/payment/payment-detail-vending/utilsRows';
import { SplitIcon } from '@/components/shared/common/SplitIcon';
import { RowCountPopover } from '@/components/shared/common/RowCountPopover';

// 行の操作（分割・コピー・削除）を共通部品 RowActions で出す（3個までは並べる。UX-126 → 02 §7「行の操作」）。
// ・分割は経費明細グリッドだけ（ロケ契約料前払金グリッドでは showSplit=false で出さない＝その表は2個）。
//   分割先の行は分割できないため灰色にする。
export const RowMenuCellRenderer = (props: ICellRendererParams) => {
  if (!props.data) return null;
  const { showSplit, onSplitRow, onCopyRow, onDeleteRow } = props.context;
  const split: RowAction = {
    label: '分割',
    icon: SplitIcon,
    tone: 'blue',
    onClick: () => onSplitRow(props.data, 1),
    // 押すと「分割先の行数」の小さい窓を出し、入れた数だけ分割先の行を足す（UI/UX分科会 第4回 決定1。UX-273）
    popover: (close) => (
      <RowCountPopover
        label="分割先の行数"
        onSubmit={(count) => {
          close();
          onSplitRow(props.data, count);
        }}
      />
    ),
    disabledReason: isSplitDestRow(props.data)
      ? '分割先の行は分割できません'
      : null,
  };
  return (
    <RowActions
      actions={[
        ...(showSplit ? [split] : []),
        {
          label: 'コピー',
          icon: Copy,
          tone: 'green',
          onClick: () => onCopyRow(props.data),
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
