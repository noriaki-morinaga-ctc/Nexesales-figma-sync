// 商流販売店関連マスタ：計画単位ビュー（計画単位カード＋取引制度区分カード〔月別バー〕＋構成する商流販売店と商品分類）。
// ・一覧の計画単位コードをクリックすると、本文の上の表示の切替が「計画単位ビュー」になり、このビューを出す
// ・表示基準月・全期間表示は本文の上の 1 行目（ViewSwitchBar）にあり、ここでは受け取って使うだけ
// ・商品分類はグリッドのチェックボックスで直接編集する（複数の商流販売店をまとめて直す操作のため）。
//   同じ列でチェックを付けられるのは 1 行だけ。別の行にチェックを付けると、前に付いていた行のチェックは外れる（付け替え）。
//   セルのどこを押しても切り替わる。計画終了済みの行・参照のみの権限では変えられない（列の定義は utilsPlanUnitColumns.tsx）
// ・付け替えは「商品分類 → 担当の商流販売店 1 件」の対応を持ち、列の valueGetter／valueSetter で読み書きする。
//   ほかの行のセルの値は書き換えない（→ 02 §7.3）。行データも作り直さない（→ 02 §7.1）
// ・変更したセルは共通の強調（黄）で示す。保存は確認（外れる側と付く側を 1 行ずつ）を出してから行う
// ・保存していない変更があるかは画面（page.tsx）へ知らせる。「商流販売店一覧」へ切り替えるときの破棄の確認は画面が出す
// ・行の初期の並びは三次店コード・一次店コードの昇順（データの取得の順で付ける。T-090）

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AgGridReact } from 'ag-grid-react';
import type { CellValueChangedEvent, GetRowIdParams } from 'ag-grid-community';
import { RotateCcw, Save } from 'lucide-react';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  GRID_BASE_PROPS,
  GRID_DEFAULT_COL_DEF,
  GRID_STATUS_BAR,
  useChangedCells,
  useGridColumnState,
  withHeaderTooltips,
} from '@/components/grid';
import type {
  BranchNumber,
  DistributionRetailer,
  PlanUnit,
  PlanUnitMemberRow,
  ProductClassOwners,
  TradeSystemPeriod,
} from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import {
  GRID_TOOLTIP_HIDE_DELAY,
  GRID_TOOLTIP_SHOW_DELAY,
  MONTH_BAR_LEAD_MONTHS,
  MONTH_BAR_LENGTH,
  OPERATION_MONTH,
  PLAN_UNIT_COLUMN_STATE_KEY,
  productClassName,
} from '@/features/master/distribution-retailer-master/constants';
import {
  buildMonthBarCells,
  buildPlanUnitMemberRows,
  memberLabel,
} from '@/features/master/distribution-retailer-master/utils';
import {
  addMonths,
  isMonthInRange,
} from '@/features/master/distribution-retailer-master/utilsMonthRanges';
import { planUnitRangeOf } from '@/features/master/distribution-retailer-master/utilsPlanUnit';
import {
  planUnitColumnDefs,
  planUnitRowClassRules,
  productClassCodeOfColumn,
  productClassCodes,
  type PlanUnitGridContext,
} from '@/features/master/distribution-retailer-master/utilsPlanUnitColumns';
import {
  keepMemberOwnerships,
  ownerGapLabels,
  productClassChanges,
  setProductClassOwner,
  unassignedProductClassCodes,
} from '@/features/master/distribution-retailer-master/utilsProductClassOwners';
import { sortPlanUnitMemberRows } from '@/features/master/distribution-retailer-master/utilsView';
import { OwnerGapNote } from './OwnerGapNote';
import { PlanUnitInfoCard } from './PlanUnitInfoCard';
import { TradeSystemCard } from './TradeSystemCard';

// 商品分類コードの並び
const PRODUCT_CLASS_CODES = productClassCodes();

// 行 ID（編集で変わらない内部の ID）。モジュール直下で参照を安定させる
const getRowId = (p: GetRowIdParams<PlanUnitMemberRow>): string => p.data.id;

interface PlanUnitViewProps {
  planUnit: PlanUnit;
  /** 計画単位を構成する商流販売店（計画期間の外のものも含む） */
  members: DistributionRetailer[];
  branchNumbers: BranchNumber[];
  /** 保存済みの商品分類の担当 */
  savedOwners: ProductClassOwners;
  /** 取引制度区分の設定ペインで入力中の内容（ペインを開いている間だけ。月別バーに出す） */
  previewPeriods: TradeSystemPeriod[] | null;
  baseMonth: string;
  isAllPeriods: boolean;
  canEdit: boolean;
  /** 月別バーの月をクリックした（表示基準月をその月にする） */
  onBaseMonthChange: (month: string) => void;
  onOpenTradeSystemPane: () => void;
  onSaveOwners: (owners: ProductClassOwners) => void;
  /** 保存していない商品分類の変更があるか（変わるたびに知らせる。外れるときは false） */
  onDirtyChange: (isDirty: boolean) => void;
}

export function PlanUnitView({
  planUnit,
  members,
  branchNumbers,
  savedOwners,
  previewPeriods,
  baseMonth,
  isAllPeriods,
  canEdit,
  onBaseMonthChange,
  onOpenTradeSystemPane,
  onSaveOwners,
  onDirtyChange,
}: PlanUnitViewProps) {
  const gridRef = useRef<AgGridReact<PlanUnitMemberRow>>(null);
  const { isCellChanged, trackCellChange, resetChangedCells } =
    useChangedCells();

  // 商品分類の担当（入力中）。グリッドは ref を読み書きし、画面の表示（未保存の判定・担当なしの一覧）は state で持つ
  const ownersRef = useRef<ProductClassOwners>(savedOwners);
  // 変更の記録を済ませた時点の担当（チェックが外れた行を求めるのに使う）
  const trackedOwnersRef = useRef<ProductClassOwners>(savedOwners);
  const [draftOwners, setDraftOwners] =
    useState<ProductClassOwners>(savedOwners);
  // 行データを作り直す合図（保存・取消で進める。セルの編集では進めない → 02 §7.1）
  const [rowsRevision, setRowsRevision] = useState(0);
  const [isSaveConfirmOpen, setIsSaveConfirmOpen] = useState(false);
  // 月別バーの先頭の月（表示基準月の少し前から 24 か月）
  const [barStartMonth, setBarStartMonth] = useState(() =>
    addMonths(baseMonth, -MONTH_BAR_LEAD_MONTHS)
  );

  // 入力中の担当を、保存済みの内容に戻す（保存の後・取消・計画単位の切替）
  const resetDraft = useCallback(
    (owners: ProductClassOwners) => {
      ownersRef.current = owners;
      trackedOwnersRef.current = owners;
      setDraftOwners(owners);
      resetChangedCells();
      setRowsRevision((n) => n + 1);
    },
    [resetChangedCells]
  );
  useEffect(() => {
    resetDraft(savedOwners);
  }, [savedOwners, resetDraft]);

  // 表示基準月が月別バーの外に出たら、見える位置へ動かす
  useEffect(() => {
    setBarStartMonth((start) =>
      isMonthInRange(baseMonth, {
        startMonth: start,
        endMonth: addMonths(start, MONTH_BAR_LENGTH - 1),
      })
        ? start
        : addMonths(baseMonth, -MONTH_BAR_LEAD_MONTHS)
    );
  }, [baseMonth]);

  const unitRange = useMemo(() => planUnitRangeOf(members), [members]);

  const monthBarCells = useMemo(
    () =>
      buildMonthBarCells(
        barStartMonth,
        unitRange,
        previewPeriods ?? planUnit.tradeSystemPeriods,
        members,
        baseMonth
      ),
    [barStartMonth, unitRange, previewPeriods, planUnit, members, baseMonth]
  );

  // 行データは、構成する商流販売店・表示基準月・全期間表示が変わったときと、保存・取消のときだけ作り直す。
  // 並びは三次店コード・一次店コードの昇順（本番は SQL の ORDER BY。AG Grid の初期ソートは使わない）
  const rowData = useMemo(
    () =>
      sortPlanUnitMemberRows(
        buildPlanUnitMemberRows(members, baseMonth, isAllPeriods)
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- rowsRevision は作り直しの合図（値は使わない）
    [members, baseMonth, isAllPeriods, rowsRevision]
  );
  // 全期間表示がオフのときに、計画期間の外で表示していない商流販売店の件数
  const hiddenMemberCount = members.length - rowData.length;
  const columnDefs = useMemo(
    () => withHeaderTooltips(planUnitColumnDefs()),
    []
  );
  // 列の初期幅は全画面と同じく自動調整（内容フィット → 02 §7「列状態の永続化」・UI/UX UX-225）。
  // 商品分類の列だけは幅を決めて見出しを折り返すため、列の定義で自動調整から外す
  const gridColumnStateProps = useGridColumnState(PLAN_UNIT_COLUMN_STATE_KEY);

  const ownerOf = useCallback(
    (productClassCode: string) => ownersRef.current[productClassCode] ?? '',
    []
  );
  const setOwner = useCallback(
    (productClassCode: string, retailerId: string, isOwner: boolean) => {
      const next = setProductClassOwner(
        ownersRef.current,
        productClassCode,
        retailerId,
        isOwner
      );
      if (next === ownersRef.current) return false;
      ownersRef.current = next;
      return true;
    },
    []
  );
  const gridContext = useMemo<PlanUnitGridContext>(
    () => ({ canEdit, isCellChanged, ownerOf, setOwner }),
    [canEdit, isCellChanged, ownerOf, setOwner]
  );

  // 権限の切替は context 経由のため、セルを描き直して編集可否の色とチェックボックスの活性を反映する
  useEffect(() => {
    gridRef.current?.api?.refreshCells({ force: true });
  }, [canEdit, rowData]);

  // 保存済みの担当との違い（未保存の判定と、保存の確認に出す内容）
  const changes = useMemo(
    () => productClassChanges(savedOwners, draftOwners, PRODUCT_CLASS_CODES),
    [savedOwners, draftOwners]
  );
  const isDirty = changes.length > 0;
  // 未保存の変更の有無を画面へ知らせる（このビューが外れるときは変更も捨てられるので false）
  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(() => () => onDirtyChange(false), [onDirtyChange]);
  const handleResetClick = () => resetDraft(savedOwners);
  // 保存：計画単位を構成する商流販売店以外の担当が紛れていないことを確かめてから渡す
  const handleSaveConfirm = () => {
    setIsSaveConfirmOpen(false);
    onSaveOwners(
      keepMemberOwnerships(
        ownersRef.current,
        members.map((m) => m.id)
      )
    );
  };

  // チェックボックスを切り替えたとき：切り替えたセルと、チェックが外れた行のセルを変更として記録し、その列を描き直す
  const handleCellValueChanged = useCallback(
    (e: CellValueChangedEvent<PlanUnitMemberRow>) => {
      trackCellChange(e);
      const columnId = e.column.getColId();
      const productClassCode = productClassCodeOfColumn(columnId);
      const previousOwnerId = trackedOwnersRef.current[productClassCode] ?? '';
      trackedOwnersRef.current = ownersRef.current;
      if (previousOwnerId !== '' && previousOwnerId !== e.data.id) {
        const node = e.api.getRowNode(previousOwnerId);
        if (node)
          trackCellChange({
            node,
            column: e.column,
            oldValue: true,
            newValue: false,
          });
      }
      e.api.refreshCells({ columns: [columnId], force: true });
      setDraftOwners(ownersRef.current);
    },
    [trackCellChange]
  );

  const memberById = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );
  // 担当が決まっていない商品分類（どの行にもチェックが無い）と、担当がいない月がある商品分類（未保存の変更を含めて判定）
  const unassignedCodes = unassignedProductClassCodes(
    draftOwners,
    PRODUCT_CLASS_CODES
  );
  const ownerGaps = ownerGapLabels(
    draftOwners,
    members,
    unitRange,
    OPERATION_MONTH,
    PRODUCT_CLASS_CODES
  );

  // 保存の確認に出す内容（外れる側 → 付く側を 1 行ずつ）
  const ownerLabel = (retailerId: string): string => {
    const owner = memberById.get(retailerId);
    return owner ? memberLabel(owner) : '担当なし';
  };
  const changeLines = changes.map(
    (c) =>
      `${productClassName(c.productClassCode)}：${ownerLabel(c.fromRetailerId)} → ${ownerLabel(c.toRetailerId)}`
  );

  return (
    <>
      <div className="px-3 pb-2 flex-1 min-h-0 flex flex-col">
        {/* 計画単位カード：計画単位コード・キー・件数・計画期間 */}
        <PlanUnitInfoCard
          planUnit={planUnit}
          members={members}
          branchNumbers={branchNumbers}
          unitRange={unitRange}
          baseMonth={baseMonth}
        />

        {/* 取引制度区分（月別バー）。設定は右ペイン（取引制度・閾値設定）で行う */}
        <TradeSystemCard
          cells={monthBarCells}
          isPreviewing={previewPeriods !== null}
          canEdit={canEdit}
          onOpenTradeSystemPane={onOpenTradeSystemPane}
          onShift={(delta) =>
            setBarStartMonth((start) => addMonths(start, delta))
          }
          onShowBaseMonth={() =>
            setBarStartMonth(addMonths(baseMonth, -MONTH_BAR_LEAD_MONTHS))
          }
          onSelectMonth={onBaseMonthChange}
        />

        {/* 構成する商流販売店と商品分類（残りの高さいっぱいに広げる。グリッドの高さは画面で固定しない） */}
        <CollapsibleCard
          title="構成する商流販売店と商品分類"
          fillParent
          className="data-[state=open]:min-h-80"
          contentClassName="p-2 flex flex-col flex-1 min-h-0"
        >
          <OwnerGapNote unassignedCodes={unassignedCodes} gaps={ownerGaps} />
          {/* 全期間表示がオフで、表示基準月が計画期間の外のため出していない商流販売店があるとき（登録できていないと誤解しないように知らせる） */}
          {hiddenMemberCount > 0 && (
            <p
              className="mb-2 shrink-0 text-sm text-gray-700"
              data-hidden-member-note
            >
              計画期間の外の商流販売店が {hiddenMemberCount} 件あります。
            </p>
          )}
          <div className="plan-unit-class-grid flex-1 min-h-0 w-full">
            <AgGridReact<PlanUnitMemberRow>
              ref={gridRef}
              rowData={rowData}
              columnDefs={columnDefs}
              defaultColDef={GRID_DEFAULT_COL_DEF}
              domLayout="normal"
              getRowId={getRowId}
              context={gridContext}
              rowClassRules={planUnitRowClassRules}
              onCellValueChanged={handleCellValueChanged}
              // 入力できる列は商品分類（チェックボックス）だけで、切り替えはクリック・Space で行う。
              // ダブルクリックでチェックボックスのエディタを開かない（開くとチェックが左へずれる。AG Grid 公式。キーは列の suppressKeyboardEvent）
              suppressClickEdit
              statusBar={GRID_STATUS_BAR}
              // ツールチップの待ち時間（出るまで 0.3 秒。一覧のグリッドとそろえる）
              tooltipShowDelay={GRID_TOOLTIP_SHOW_DELAY}
              tooltipHideDelay={GRID_TOOLTIP_HIDE_DELAY}
              // 共通基本プロパティ（Enter 縦移動・セル範囲選択・Undo など）
              {...GRID_BASE_PROPS}
              // 列状態の保存／復元（共通フック）
              {...gridColumnStateProps}
            />
          </div>
        </CollapsibleCard>
      </div>

      {/* 画面下部のアクションバー：右に「変更を取り消す」「保存」（左には置かない） */}
      <div
        data-screen-footer
        className="bg-white border-t border-gray-200 px-3 py-2 flex-shrink-0"
      >
        <div className="flex flex-wrap items-center justify-end gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="btn-action-base btn-action-outline"
              disabled={!isDirty}
              onClick={handleResetClick}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              変更を取り消す
            </button>
            <button
              type="button"
              className="btn-action-base btn-action-blue"
              disabled={!isDirty || !canEdit}
              onClick={() => setIsSaveConfirmOpen(true)}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              保存
            </button>
          </div>
        </div>
      </div>

      {/* 商品分類の保存の確認（付け替えの内容を 1 行ずつ） */}
      <ConfirmDialog
        open={isSaveConfirmOpen}
        onOpenChange={setIsSaveConfirmOpen}
        title="商品分類の保存の確認"
        description={
          <span className="whitespace-pre-line">
            {`${changeLines.join('\n')}\n商品分類を保存します。よろしいですか？`}
          </span>
        }
        confirmLabel="保存"
        onConfirm={handleSaveConfirm}
      />
    </>
  );
}
