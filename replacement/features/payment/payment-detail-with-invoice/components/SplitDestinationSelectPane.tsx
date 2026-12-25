// 支払詳細(追加口請求書有)の追加口分割 ─ ステップ1「分割先商流販売店の選択」。
//
// 下ペイン（BottomPane）の本文。当該支払の販売店に紐づく商流販売店を一覧にし、
// 分割先にする商流販売店にチェックを付ける。自部署は一覧に出さない（配ったあとの残りが自部署負担分）。
// 初期チェックは保存済みの分割先、無ければ前月に分割した商流販売店とし、担当者は前月との差分だけを
// チェックの付け外しで直せばよい（→ 20260901_第33回 決定事項4）。
// 表示件数の上限は設けない（→ 実装計画 暫定仕様）。絞り込みは右クリックメニューのフィルターで行う。
//
// 選択状態は親が持つ（selectedIds）。［前月設定に戻す］［選択をすべて解除］など親からの変更も
// グリッドのチェックへ反映するため、グリッドは selectedIds に合わせてチェックを付け直す。
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { AgGridReact } from 'ag-grid-react';
import type {
  ColDef,
  GetRowIdParams,
  GridReadyEvent,
  SelectionChangedEvent,
} from 'ag-grid-community';
import {
  GRID_DEFAULT_COL_DEF,
  GRID_BASE_PROPS,
  GRID_STATUS_BAR,
  gridFilterContextMenuItems,
  GRID_WRAP_HEADER_COL_DEF,
  useGridColumnState,
  GRID_EMPTY_TEXT,
  withNegativeMark,
} from '@/components/grid';
import type { SplitDestination } from '@/types/paymentDetail';

interface SplitDestinationSelectPaneProps {
  // 分割先候補の商流販売店（自部署を除く）
  candidates: SplitDestination[];
  // 選択中の分割先（SplitDestination.id）
  selectedIds: string[];
  // 前月に分割した分割先（「前月分割」列の表示に使う）
  prevMonthIds: string[];
  // 参照のみ（申請後の支払回）。チェックを変更できない（→ 第33回 決定事項16）
  readOnly?: boolean;
  // チェックの変更通知（グリッド上の操作のみ。親からの変更では呼ばない）
  onSelectionChange: (ids: string[]) => void;
}

// ステップ1の操作の説明（ペインの見出しの行の「説明」ツールチップに出す。UX-164）。
// チェックを付けた商流販売店が分割先であることを主に書く（→ 要件書 BI612 へのコメント C91）。
export const splitDestinationGuide = (readOnly: boolean): string =>
  readOnly
    ? '申請後のため、分割先は変更できません。［次へ］で分割の内容を確認できます。'
    : 'チェックを付けた商流販売店が分割先になります（初期表示は前月の分割先）。チェックを外した商流販売店は分割先から外れ、入力済みのケース・バラは自部署負担分に含めて計算し直します。分割先を選んだら［次へ］を押してください。';

export function SplitDestinationSelectPane({
  candidates,
  selectedIds,
  prevMonthIds,
  readOnly = false,
  onSelectionChange,
}: SplitDestinationSelectPaneProps) {
  const gridRef = useRef<AgGridReact<SplitDestination>>(null);

  const prevMonthIdSet = useMemo(() => new Set(prevMonthIds), [prevMonthIds]);
  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  // グリッドのチェックを selectedIds に合わせる。グリッド上の操作による変更と区別するため、
  // ここでの変更は source が 'api' になり、handleSelectionChanged では通知しない。
  const syncSelection = useCallback(() => {
    const api = gridRef.current?.api;
    // 参照のみのときは行選択を使わない（「選択」列で表示する）
    if (!api || readOnly) return;
    const ids = new Set(selectedIds);
    api.forEachNode((node) => {
      const shouldSelect = !!node.data && ids.has(node.data.id);
      if (node.isSelected() !== shouldSelect) node.setSelected(shouldSelect);
    });
  }, [selectedIds, readOnly]);

  useEffect(() => {
    syncSelection();
  }, [syncSelection]);

  // グリッド生成時にも初期チェックを付ける。列状態の復元の後に実行されるよう、
  // useGridColumnState の onGridReady へ連結する（最新の syncSelection を ref 経由で呼ぶ）。
  const syncSelectionRef = useRef(syncSelection);
  syncSelectionRef.current = syncSelection;
  const handleGridReady = useCallback(
    (_event: GridReadyEvent<SplitDestination>) => syncSelectionRef.current(),
    []
  );

  // 列幅・並び順・ソートの永続化。
  const gridColumnStateProps = useGridColumnState(
    // v2：見出しを折り返して列幅を値に合わせた（UX-163）。旧版の列幅は破棄する
    '支払詳細C.追加口分割.分割先選択.columnState.v2',
    { onGridReady: handleGridReady, autoSizeSkipHeader: true }
  );

  const handleSelectionChanged = (
    event: SelectionChangedEvent<SplitDestination>
  ) => {
    if (event.source === 'api') return;
    // 一覧の並び（候補の並び）の順で通知し、ステップ2の列の並びをそろえる。
    const selected = new Set(event.api.getSelectedRows().map((r) => r.id));
    onSelectionChange(
      candidates.filter((c) => selected.has(c.id)).map((c) => c.id)
    );
  };

  const getRowId = useCallback(
    (params: GetRowIdParams<SplitDestination>) => params.data.id,
    []
  );

  // 列の呼び方と並び順は親画面（支払詳細の基本情報）にそろえ、コードと名称の2列ずつで並べる。
  // 同じ販売店・一次店でも三次店まで見ないと商流販売店を判別できないため、三次店名称は広めに取る。
  // 見出しは折り返す（GRID_WRAP_HEADER_COL_DEF）ため、幅は値に合わせる（初回は値で自動調整。UX-163）。
  const columnDefs = useMemo<ColDef<SplitDestination>[]>(
    () => [
      // 参照のみのときは行選択を使わず、選択済みの分割先を非活性のチェックで示す
      //（AG Grid は選択不可の行へ setSelected できず、選択済みの分割先を表示できないため）。
      ...(readOnly
        ? [
            {
              headerName: '選択',
              colId: 'selectedReadOnly',
              width: 56,
              // 見出し「選択」が1文字ずつ折り返さない幅（値は小さいチェックだけのため自動調整では狭くなる）
              minWidth: 48,
              cellClass: 'cell-center',
              sortable: false,
              valueGetter: (p: { data?: SplitDestination }) =>
                !!p.data && selectedIdSet.has(p.data.id),
              cellRenderer: (p: { value: boolean }) => (
                <input
                  type="checkbox"
                  checked={p.value}
                  disabled
                  readOnly
                  aria-label={p.value ? '分割先（選択済み）' : '分割先ではない'}
                />
              ),
            },
          ]
        : []),
      { headerName: '販売店コード', field: 'storeCode', width: 88 },
      { headerName: '販売店', field: 'storeName', width: 112 },
      { headerName: '三次店コード', field: 'tertiaryCode', width: 88 },
      // 名称は上限の幅を付け、はみ出た文字は省略してマウスを乗せると全文を出す（基準の幅 1280px で横スクロール無し。UX-163）
      {
        headerName: '三次店',
        field: 'tertiaryName',
        width: 192,
        maxWidth: 192,
      },
      { headerName: '一次店コード', field: 'primaryCode', width: 88 },
      {
        headerName: '一次店',
        field: 'primaryName',
        width: 144,
        maxWidth: 144,
      },
      { headerName: '部署コード', field: 'deptCode', width: 80 },
      { headerName: '部署', field: 'deptName', width: 120, maxWidth: 120 },
      { headerName: '営業担当者コード', field: 'staffCode', width: 88 },
      { headerName: '営業担当者', field: 'staffName', width: 88 },
      {
        headerName: '計画ケース',
        field: 'planCases',
        width: 88,
        type: 'rightAligned',
        valueFormatter: withNegativeMark((p) =>
          typeof p.value === 'number'
            ? p.value.toLocaleString()
            : GRID_EMPTY_TEXT
        ),
      },
      {
        headerName: '前月分割',
        colId: 'prevMonth',
        width: 80,
        cellClass: 'cell-center',
        valueGetter: (p) =>
          p.data && prevMonthIdSet.has(p.data.id) ? '有' : GRID_EMPTY_TEXT,
      },
    ],
    [prevMonthIdSet, readOnly, selectedIdSet]
  );

  const defaultColDef = useMemo<ColDef<SplitDestination>>(
    () => ({
      // 共通の既定（行の型を持たない ColDef）を、この表の行の型の列設定として混ぜる
      ...(GRID_DEFAULT_COL_DEF as ColDef<SplitDestination>),
      // 見出しは折り返し、列幅は値に合わせて詰める（商流販売店を横スクロール無しで並べる。
      // Figma 支払詳細(追加口請求書有) #88・UI/UX UX-163）
      ...(GRID_WRAP_HEADER_COL_DEF as ColDef<SplitDestination>),
      editable: false,
    }),
    []
  );

  // 行選択（チェックボックス列）。参照のみのときは行選択を使わない（上の「選択」列で表示）。
  const rowSelection = useMemo(
    () =>
      readOnly
        ? undefined
        : {
            mode: 'multiRow' as const,
            checkboxes: true,
            headerCheckbox: true,
            // 行のどこをクリックしてもチェックを付け外しできる（Ctrl 不要。公式：
            // enableClickSelection＋enableSelectionWithoutKeys）。
            enableClickSelection: true,
            enableSelectionWithoutKeys: true,
          },
    [readOnly]
  );

  return (
    <div className="flex h-full flex-col">
      {/* 操作の説明は本文の行にせず、ペインの見出しの行の「説明」に出す（splitDestinationGuide。UX-164） */}
      <div className="min-h-0 flex-1 px-4 pb-2">
        <div className="h-full w-full">
          <AgGridReact<SplitDestination>
            ref={gridRef}
            rowData={candidates}
            columnDefs={columnDefs}
            defaultColDef={defaultColDef}
            getRowId={getRowId}
            getContextMenuItems={gridFilterContextMenuItems}
            rowSelection={rowSelection}
            selectionColumnDef={{
              width: 40,
              resizable: false,
              suppressMovable: true,
              suppressHeaderMenuButton: true,
            }}
            onSelectionChanged={handleSelectionChanged}
            statusBar={GRID_STATUS_BAR}
            {...gridColumnStateProps}
            {...GRID_BASE_PROPS}
          />
        </div>
      </div>
    </div>
  );
}
