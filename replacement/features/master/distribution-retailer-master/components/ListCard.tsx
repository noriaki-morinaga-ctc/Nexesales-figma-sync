// 商流販売店関連マスタ：商流販売店一覧カード（参照専用のグリッド）。
// ・見出しは 2 段（業務のまとまりの列グループ）。列の定義は utilsListColumns.tsx。内部コードは出さない。
//   列は全部表示し、表示・非表示と並びは利用者ごとに保存する
// ・計画単位コードのクリックで計画単位ビューへ。取引制度区分・商品分類は表示基準月の時点の値（参照だけ）
// ・表示基準月が計画期間の外の行（全期間表示がオンのときだけ出る）はグレーの文字にして「期間外」を付ける
// ・操作列（編集・削除）は右端に固定。参照のみの権限では灰色で押せず、理由を出す。見出しの右の「枝番」「登録」も参照のみでは押せない
// ・全件ダウンロードは右クリックのエクスポート（共通メニュー）。一括アップロードは一括アップロード画面で行い、
//   ここには一覧に出ている行を入れたアップロード用シートの取得だけを置く（参照のみでも使える）
// ・同じ計画の行を色で強調する表示は作らない（計画単位は計画単位コードで見分ける）

import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { AgGridReact } from 'ag-grid-react';
import type {
  FilterChangedEvent,
  FilterModel,
  GetRowIdParams,
  GridReadyEvent,
  RowDoubleClickedEvent,
} from 'ag-grid-community';
import { Download, Hash, Plus } from 'lucide-react';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import {
  GRID_BASE_PROPS,
  GRID_DEFAULT_COL_DEF,
  GRID_STATUS_BAR,
  useGridColumnState,
  withHeaderTooltips,
} from '@/components/grid';
import type { ListRow } from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import {
  ENTITY_LABEL,
  GRID_TOOLTIP_HIDE_DELAY,
  GRID_TOOLTIP_SHOW_DELAY,
  LIST_COLUMN_STATE_KEY,
} from '@/features/master/distribution-retailer-master/constants';
import {
  listColumnDefs,
  listRowClassRules,
  type ListGridContext,
} from '@/features/master/distribution-retailer-master/utilsListColumns';

// 行 ID（編集で変わらない内部の ID）。モジュール直下で参照を安定させる
const getRowId = (p: GetRowIdParams<ListRow>): string => p.data.id;

interface ListCardProps {
  rows: ListRow[];
  canEdit: boolean;
  /** 列フィルターの内容（計画単位ビューから一覧へ切り替えたときに戻す。保持は画面側） */
  filterModelRef: MutableRefObject<FilterModel | null>;
  onCreate: () => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onOpenPlanUnit: (planUnitCode: string) => void;
  onOpenBranchNumbers: () => void;
  /** アップロード用シートを出す（一覧に出ている行。列フィルタ・並べ替えを当てた後の並び） */
  onDownloadUploadSheet: (rows: ListRow[]) => void;
}

export function ListCard({
  rows,
  canEdit,
  filterModelRef,
  onCreate,
  onEdit,
  onDelete,
  onOpenPlanUnit,
  onOpenBranchNumbers,
  onDownloadUploadSheet,
}: ListCardProps) {
  const gridRef = useRef<AgGridReact<ListRow>>(null);

  // 表示するとき、計画単位ビューへ切り替える前の列フィルターを戻す
  const handleGridReady = useCallback(
    (e: GridReadyEvent<ListRow>) => {
      if (filterModelRef.current) e.api.setFilterModel(filterModelRef.current);
    },
    [filterModelRef]
  );
  // 列状態（列幅・並び順・ソート・表示）は利用者ごとに保存する。列構成を変えたら版を上げる
  // （v4：見出しを 2 段にし、枝番・計画単位コードを動かした。v3 で保存した並びを引き継がない）
  const gridColumnStateProps = useGridColumnState(LIST_COLUMN_STATE_KEY, {
    onGridReady: handleGridReady,
  });

  const columnDefs = useMemo(() => withHeaderTooltips(listColumnDefs()), []);

  const gridContext = useMemo<ListGridContext>(
    () => ({ canEdit, onEdit, onDelete, onOpenPlanUnit }),
    [canEdit, onEdit, onDelete, onOpenPlanUnit]
  );

  // 権限の切替は context 経由のため、操作列のセルを描き直して活性／非活性を反映する
  useEffect(() => {
    gridRef.current?.api?.refreshCells({ columns: ['actions'], force: true });
  }, [canEdit]);

  // 「期間外」の印と計画単位の件数は、列の値（手売り／自販機・計画単位コード）が同じでも変わる。
  // 値が同じセルは描き直されないため、行データが変わったらこの 2 列を描き直す
  useEffect(() => {
    gridRef.current?.api?.refreshCells({
      columns: ['salesTypeLabel', 'planUnitCode'],
      force: true,
    });
  }, [rows]);

  const handleFilterChanged = (e: FilterChangedEvent<ListRow>) => {
    filterModelRef.current = e.api.getFilterModel();
  };

  // 行のダブルクリックでも編集ペインを開く（更新権限があるとき）
  const handleRowDoubleClicked = (e: RowDoubleClickedEvent<ListRow>) => {
    if (e.data && canEdit) onEdit(e.data.id);
  };

  // アップロード用シート：一覧に出ている行（検索条件・全期間表示・列フィルタ・並べ替えを当てた後）を、一覧の並びで渡す
  const handleDownloadClick = () => {
    const shown: ListRow[] = [];
    gridRef.current?.api?.forEachNodeAfterFilterAndSort((node) => {
      if (node.data) shown.push(node.data);
    });
    onDownloadUploadSheet(shown);
  };

  // 一覧カード：残りの高さいっぱいに広げ、グリッドの中だけをスクロールさせる。
  // ボタンは行選択と連動しないため、見出しの右に置く
  return (
    <CollapsibleCard
      title={`${ENTITY_LABEL}一覧`}
      fillParent
      className="data-[state=open]:min-h-95"
      contentClassName="p-2 flex flex-col flex-1 min-h-0"
      headerActions={
        <>
          <button
            type="button"
            onClick={onOpenBranchNumbers}
            className="btn-toolbar-outline"
            disabled={!canEdit}
          >
            <Hash className="h-4 w-4" aria-hidden="true" />
            枝番
          </button>
          <button
            type="button"
            onClick={handleDownloadClick}
            className="btn-toolbar-outline"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            アップロード用シートDL
          </button>
          <button
            type="button"
            onClick={onCreate}
            className="btn-toolbar-outline"
            disabled={!canEdit}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            登録
          </button>
        </>
      }
    >
      <div className="flex-1 min-h-0 w-full">
        <AgGridReact<ListRow>
          ref={gridRef}
          rowData={rows}
          columnDefs={columnDefs}
          defaultColDef={GRID_DEFAULT_COL_DEF}
          domLayout="normal"
          getRowId={getRowId}
          context={gridContext}
          rowClassRules={listRowClassRules}
          onFilterChanged={handleFilterChanged}
          onRowDoubleClicked={handleRowDoubleClicked}
          statusBar={GRID_STATUS_BAR}
          // ツールチップの待ち時間（計画単位ビューのグリッドとそろえる）
          tooltipShowDelay={GRID_TOOLTIP_SHOW_DELAY}
          tooltipHideDelay={GRID_TOOLTIP_HIDE_DELAY}
          // 共通基本プロパティ（Enter 縦移動・セル範囲選択など）
          {...GRID_BASE_PROPS}
          // 列状態の保存／復元（共通フック）
          {...gridColumnStateProps}
        />
      </div>
    </CollapsibleCard>
  );
}
