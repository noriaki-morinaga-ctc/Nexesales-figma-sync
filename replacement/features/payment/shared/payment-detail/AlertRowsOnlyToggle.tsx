// 支払詳細の表の「赤行のみ表示」（今は追加口〔追加口請求書有〕で使う）（Figma 支払詳細(追加口請求書有) #95 梶田案・UI/UX UX-170）。
// ・赤い行（請求NET＜計画NET・計画に無い明細）だけに絞り込む切替。押している間は塗り（aria-pressed）
// ・ボタンに赤い行の件数を出し、赤い行が無いときは押せない（無くなったら絞り込みを解く）
// ・絞り込みは AG Grid の外部フィルター（isExternalFilterPresent／doesExternalFilterPass）で行う。
//   参照を固定するため、押しているかは ref でも持つ（→ 02 §7.1）
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import type { GridApi } from 'ag-grid-community';

interface UseAlertRowsOnlyOptions<T> {
  rows: T[];
  // 赤い行か
  isAlertRow: (row: T | undefined) => boolean;
  // 行を直接書き換える表のため、再集計の合図（合計行など）が変わったら数え直す・絞り込み直す
  recountKey: unknown;
  gridApiRef: RefObject<GridApi | null>;
}

export function useAlertRowsOnly<T>({
  rows,
  isAlertRow,
  recountKey,
  gridApiRef,
}: UseAlertRowsOnlyOptions<T>) {
  const count = useMemo(
    () => rows.filter((row) => isAlertRow(row)).length,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recountKey の更新を再集計の合図に使う
    [rows, isAlertRow, recountKey]
  );
  const [isOn, setIsOn] = useState(false);
  const isOnRef = useRef(false);
  const isActive = isOn && count > 0;
  useEffect(() => {
    isOnRef.current = isActive;
    // 押した・解いたときと、編集で赤い行が変わったときに絞り込み直す
    gridApiRef.current?.onFilterChanged();
  }, [isActive, recountKey, gridApiRef]);
  const isExternalFilterPresent = useCallback(() => isOnRef.current, []);
  const doesExternalFilterPass = useCallback(
    (node: { data?: T }) => isAlertRow(node.data),
    [isAlertRow]
  );
  return {
    count,
    isActive,
    toggle: () => setIsOn((prev) => !prev),
    gridProps: { isExternalFilterPresent, doesExternalFilterPass },
  };
}

interface AlertRowsOnlyToggleProps {
  count: number;
  isActive: boolean;
  onToggle: () => void;
  className?: string;
}

export function AlertRowsOnlyToggle({
  count,
  isActive,
  onToggle,
  className = '',
}: AlertRowsOnlyToggleProps) {
  return (
    <button
      type="button"
      className={`btn-toolbar-outline ${className}`}
      aria-pressed={isActive}
      disabled={count === 0}
      onClick={onToggle}
    >
      <span
        aria-hidden="true"
        className="h-3 w-3 rounded-sm border border-red-400 bg-red-100"
      />
      {isActive ? '赤行のみ表示中（解除）' : '赤行のみ表示'}
      <span className="rounded-full bg-red-100 px-1.5 text-xs font-bold tabular-nums text-red-800">
        {count}
        <span className="sr-only">件</span>
      </span>
    </button>
  );
}
