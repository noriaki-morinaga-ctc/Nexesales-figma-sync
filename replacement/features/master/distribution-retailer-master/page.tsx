// 商流販売店関連マスタ（手書きの画面）。画面の外枠・状態・表示の切替・ペインと確認の開閉を受け持つ。
// 構成：
//   本文の 1 行目 表示の切替（商流販売店一覧｜計画単位ビュー）・表示基準月・全期間表示（どちらの表示でも同じ値）
//   A 一覧（検索条件＋商流販売店の一覧）
//   B 計画単位ビュー（一覧の計画単位コードから開いた計画単位を保持し、表示の切替で一覧と行き来する）
//   C 商流販売店の登録・編集（右ペイン） D 取引制度区分の設定（右ペイン） E 枝番の登録・変更（右ペイン）
//   F 確認（削除・影響のある保存・未保存の破棄）とトースト
// ・商流販売店は一次店・三次店・販売店の組が業務キー。計画単位は 販売店・部署・枝番（その他販売店は三次店企業も）で決まり、
//   取引制度区分は計画単位ごとに期間で持つ。商品分類は計画単位の中で 1 つの商流販売店だけが担当する
// ・一括アップロードはこの画面に置かない（一括アップロード画面で行う）。全件ダウンロードは一覧の右クリックのエクスポート
// ・モックのためデータはメモリ上で持ち、操作時点の年月は 2026/11 に固定する（constants.ts の OPERATION_MONTH）
// ・権限（モック）：参照は全ユーザー、更新はマスタ管理者。参照のみは更新系を非活性で表示する

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FilterModel } from 'ag-grid-community';
import { toast } from 'sonner';
import { masterMessage } from '@/utils/common/masterMessages';
import { ScreenTitle } from '@/components/ui/screen-title';
import { confirmDiscardActivePane } from '@/components/ui/use-exclusive-pane';
import { useOrgCascadeSearch } from '@/components/ui/use-org-cascade-search';
import { nowString } from '@/features/master/shared';
import type { OrgCascadeConfig } from '@/utils/common/orgCascade';
import { BranchNumberPane } from './components/BranchNumberPane';
import { EditPane } from './components/EditPane';
import { ListCard } from './components/ListCard';
import { MockRoleSwitch, type MockRole } from './components/MockRoleSwitch';
import { PlanUnitView } from './components/PlanUnitView';
import {
  DeleteConfirmDialog,
  DiscardConfirmDialog,
  InUseDialog,
  SaveConfirmDialog,
} from './components/RetailerDialogs';
import { SearchCard, type SearchValues } from './components/SearchCard';
import { TradeSystemPane } from './components/TradeSystemPane';
import { ViewSwitchBar } from './components/ViewSwitchBar';
import type {
  ListCriteria,
  ListRow,
  MasterState,
  ProductClassOwners,
} from './distributionRetailer.types';
import {
  OPERATION_MONTH,
  SCREEN_MESSAGES,
  SCREEN_TITLE,
  VIEW_BASE_MONTH_ID,
  type MasterView,
} from './constants';
import { buildListRows } from './utils';
import { downloadUploadSheet } from './utilsUploadSheet';
import { orgCodesOf } from './masterOptions';
import {
  INITIAL_OWNERS,
  INITIAL_PLAN_UNITS,
  INITIAL_PRIVATE_CODE_CHANNELS,
  INITIAL_RETAILERS,
} from '@/mocks/master/distribution-retailer-master/mockData';
import {
  activePlanUnitsOf,
  membersOfPlanUnit,
  planUnitRangeOf,
} from './utilsPlanUnit';
import { useBranchNumbers } from './useBranchNumbers';
import { useRetailerDelete } from './useRetailerDelete';
import { useRetailerEditPane } from './useRetailerEditPane';
import { useTradeSystemPane } from './useTradeSystemPane';
import { planUnitKeyTextOf } from './utilsView';

// 検索条件の組織項目の連動（事業場 → 部署 → 営業担当。末端組織は検索条件に置かない）
const ORG_CASCADE_CONFIG: OrgCascadeConfig = {
  levels: ['office', 'department', 'salesRep'],
  labels: { office: '事業場', department: '部署', salesRep: '営業担当' },
  units: { salesRep: '名' },
};

// 検索条件の初期値（クリアで戻す値）。すべて未選択（条件なし）。表示基準月・全期間表示は検索条件の外に持つ
const INITIAL_SEARCH_VALUES: SearchValues = {
  retailerCodes: [],
  tertiaryWholesalerCodes: [],
  primaryWholesalerCodes: [],
  channelCodes: [],
  tradeSystemKeys: [],
};

// マスタの初期状態（モックデータ）
const INITIAL_MASTER: MasterState = {
  retailers: INITIAL_RETAILERS,
  planUnits: INITIAL_PLAN_UNITS,
  ownersByPlanUnit: INITIAL_OWNERS,
  privateCodeChannels: INITIAL_PRIVATE_CODE_CHANNELS,
};

// 組織項目の選択値をつないで持つときの区切り
const ORG_KEY_SEPARATOR = ',';
const splitOrgKey = (key: string): string[] =>
  key ? key.split(ORG_KEY_SEPARATOR) : [];

export default function DistributionRetailerMaster() {
  const [master, setMaster] = useState<MasterState>(INITIAL_MASTER);
  const { branchNumbers, handleBranchNumberAdd, handleBranchNumberRename } =
    useBranchNumbers();
  const [role, setRole] = useState<MockRole>('maintainer');
  const canEdit = role === 'maintainer';

  // 表示の切替（一覧／計画単位ビュー）と、保持している計画単位（計画単位ビューは 1 つ。開き直すと置き換える）
  const [activeView, setActiveView] = useState<MasterView>('list');
  const [heldPlanUnitCode, setHeldPlanUnitCode] = useState<string | null>(null);
  // 表示基準月・全期間表示（一覧と計画単位ビューで同じ値。タブを切り替えても続く）
  const [viewMonth, setViewMonth] = useState(OPERATION_MONTH);
  const [isAllPeriods, setIsAllPeriods] = useState(false);
  // 計画単位ビューに保存していない商品分類の変更があるか（一覧へ切り替えるときの破棄の確認に使う）
  const [isPlanUnitDirty, setIsPlanUnitDirty] = useState(false);
  const [isViewDiscardOpen, setIsViewDiscardOpen] = useState(false);

  // 検索条件（検索ボタンは無く、変えるたびに一覧を絞り込む）
  const [searchValues, setSearchValues] = useState<SearchValues>(
    INITIAL_SEARCH_VALUES
  );
  const org = useOrgCascadeSearch(ORG_CASCADE_CONFIG);
  // 一覧の列フィルター（計画単位ビューから一覧へ切り替えたときに戻す）
  const listFilterModelRef = useRef<FilterModel | null>(null);

  // E 枝番ペイン
  const [isBranchNumberPaneOpen, setIsBranchNumberPaneOpen] = useState(false);

  // 計画単位ビューを、確認を出さずに開く（右ペインを閉じ、計画単位を保持して計画単位ビューを選ぶ）
  const showPlanUnitView = useCallback((planUnitCode: string) => {
    setIsBranchNumberPaneOpen(false);
    setHeldPlanUnitCode(planUnitCode);
    setActiveView('planUnit');
  }, []);

  // C 登録・編集ペイン（「登録して／更新して計画単位ビューへ」は保存の後にペインを閉じてから開く）
  const editPane = useRetailerEditPane({
    master,
    setMaster,
    baseMonth: viewMonth,
    isAllPeriods,
    onShowPlanUnit: showPlanUnitView,
  });
  const { closeEditPane } = editPane;

  // 画面を開いたとき、表示基準月へフォーカスする（権限切替より先に当てる）
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      document.getElementById(VIEW_BASE_MONTH_ID)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // ---- 一覧 ----
  // 組織項目の選択値は毎回新しい配列で返るため、文字列にして変化を見る（一覧の行を作り直しすぎない）
  const officeKey = org.values('office').join(ORG_KEY_SEPARATOR);
  const departmentKey = org.values('department').join(ORG_KEY_SEPARATOR);
  const salesRepKey = org.values('salesRep').join(ORG_KEY_SEPARATOR);
  const criteria = useMemo<ListCriteria>(
    () => ({
      ...searchValues,
      baseMonth: viewMonth,
      isAllPeriods,
      officeCodes: orgCodesOf('office', splitOrgKey(officeKey)),
      departmentCodes: orgCodesOf('department', splitOrgKey(departmentKey)),
      salesRepCodes: orgCodesOf('salesRep', splitOrgKey(salesRepKey)),
    }),
    [
      searchValues,
      viewMonth,
      isAllPeriods,
      officeKey,
      departmentKey,
      salesRepKey,
    ]
  );
  const listRows = useMemo(
    () => buildListRows(master, branchNumbers, criteria),
    [master, branchNumbers, criteria]
  );

  const handleSearchChange = (patch: Partial<SearchValues>) =>
    setSearchValues((values) => ({ ...values, ...patch }));
  // クリア：検索条件だけを未選択に戻す（表示基準月・全期間表示・列フィルタ・並べ替えは変えない）
  const handleSearchClear = () => {
    setSearchValues(INITIAL_SEARCH_VALUES);
    org.reset();
  };

  // F 削除の確認・削除できないことの知らせ（削除した商流販売店を編集ペインで開いていたら閉じる）
  const retailerDelete = useRetailerDelete({
    master,
    setMaster,
    onDeleted: (id) => {
      if (editPane.editingId === id) closeEditPane();
    },
  });

  // ---- B 計画単位ビュー ----
  // 保持している計画単位（論理削除した計画単位〔構成する商流販売店が 0 件になった。決定 Q-14〕は開けない）
  const heldPlanUnit = heldPlanUnitCode
    ? activePlanUnitsOf(master.planUnits).find(
        (u) => u.code === heldPlanUnitCode
      )
    : undefined;
  const heldMembers = useMemo(
    () =>
      heldPlanUnit ? membersOfPlanUnit(master.retailers, heldPlanUnit) : [],
    [master.retailers, heldPlanUnit]
  );
  const heldUnitRange = useMemo(
    () => planUnitRangeOf(heldMembers),
    [heldMembers]
  );
  const heldOwners = useMemo<ProductClassOwners>(
    () =>
      heldPlanUnitCode ? (master.ownersByPlanUnit[heldPlanUnitCode] ?? {}) : {},
    [master.ownersByPlanUnit, heldPlanUnitCode]
  );
  // 保持している計画単位が論理削除されたら、保持を外して「計画単位ビュー」を押せない状態に戻す（知らせは出さない）
  const isHeldPlanUnitLost = heldPlanUnitCode !== null && !heldPlanUnit;
  useEffect(() => {
    if (!isHeldPlanUnitLost) return;
    setHeldPlanUnitCode(null);
    setActiveView('list');
  }, [isHeldPlanUnitLost]);

  // D 取引制度区分の設定ペイン
  const tradeSystemPane = useTradeSystemPane({
    setMaster,
    planUnit: heldPlanUnit,
    unitRange: heldUnitRange,
  });
  const { closeTradeSystemPane } = tradeSystemPane;

  // 一覧の計画単位コード・商品分類のセルから計画単位ビューを開く。
  // 開いている右ペインに未保存の入力があれば、破棄を確認してから切り替える
  const openPlanUnitView = useCallback(
    async (planUnitCode: string) => {
      if (!(await confirmDiscardActivePane())) return;
      closeEditPane();
      showPlanUnitView(planUnitCode);
    },
    [closeEditPane, showPlanUnitView]
  );
  // 「商流販売店一覧」へ切り替える（取引制度区分設定ペインを閉じる。保持している計画単位は残す）
  const showListView = () => {
    closeTradeSystemPane();
    setIsPlanUnitDirty(false);
    setActiveView('list');
  };
  // 保存していない商品分類の変更の破棄の確認で「破棄」を押したとき
  const handleViewDiscardConfirm = () => showListView();
  // 表示の切替を押したとき
  const handleSelectView = async (view: MasterView) => {
    if (view === activeView) return;
    if (view === 'planUnit') {
      // 一覧から：右ペインの未保存の入力を確かめて閉じ、保持している計画単位を最新のデータで出す
      if (!heldPlanUnit) return;
      void openPlanUnitView(heldPlanUnit.code);
      return;
    }
    // 計画単位ビューから：取引制度区分設定ペインの入力 → 保存していない商品分類の変更 の順に破棄を確かめる
    if (!(await confirmDiscardActivePane())) return;
    if (isPlanUnitDirty) setIsViewDiscardOpen(true);
    else showListView();
  };

  const handleSaveOwners = (owners: ProductClassOwners) => {
    if (!heldPlanUnitCode) return;
    setMaster((current) => ({
      ...current,
      ownersByPlanUnit: {
        ...current.ownersByPlanUnit,
        [heldPlanUnitCode]: owners,
      },
    }));
    toast.success(SCREEN_MESSAGES.productClassSaved);
  };

  // アップロード用シート：一覧に出ている行（列フィルタ・並べ替えの後）を、現在の値で出す
  const handleDownloadUploadSheet = (rows: ListRow[]) => {
    const fileName = downloadUploadSheet(
      rows,
      master.retailers,
      SCREEN_TITLE,
      nowString().replace(/[/ :]/g, '')
    );
    toast.success(
      masterMessage('MSG-S-004', `アップロード用シート（${fileName}）`)
    );
  };

  // 権限（モック）の切替。参照のみに切り替えたら、右ペイン（登録・編集、取引制度区分、枝番）を閉じる
  const handleRoleChange = (nextRole: MockRole) => {
    setRole(nextRole);
    if (nextRole === 'viewer') {
      closeEditPane();
      closeTradeSystemPane();
      setIsBranchNumberPaneOpen(false);
    }
  };

  const isPlanUnitShown = activeView === 'planUnit' && heldPlanUnit;

  // 一覧と計画単位ビューは同じ外枠。画面側に縦スクロールを出さず、グリッドの中だけをスクロールさせる
  return (
    <div className="min-w-300 h-full flex flex-col">
      {/* 画面名はヘッダー（システム名の右）に表示する */}
      <ScreenTitle title={SCREEN_TITLE} />
      {/* 本文の 1 行目（どちらの表示でも同じ位置・同じ高さ） */}
      <div className="px-3 pt-3 shrink-0">
        <ViewSwitchBar
          activeView={isPlanUnitShown ? 'planUnit' : 'list'}
          canOpenPlanUnit={heldPlanUnit !== undefined}
          onSelectView={handleSelectView}
          baseMonth={viewMonth}
          onBaseMonthChange={setViewMonth}
          isAllPeriods={isAllPeriods}
          onAllPeriodsChange={setIsAllPeriods}
          rightSlot={<MockRoleSwitch role={role} onChange={handleRoleChange} />}
        />
      </div>
      {isPlanUnitShown && (
        <PlanUnitView
          planUnit={heldPlanUnit}
          members={heldMembers}
          branchNumbers={branchNumbers}
          savedOwners={heldOwners}
          previewPeriods={tradeSystemPane.previewPeriods}
          baseMonth={viewMonth}
          isAllPeriods={isAllPeriods}
          canEdit={canEdit}
          onBaseMonthChange={setViewMonth}
          onOpenTradeSystemPane={tradeSystemPane.handleOpenTradeSystemPane}
          onSaveOwners={handleSaveOwners}
          onDirtyChange={setIsPlanUnitDirty}
        />
      )}
      {/* 計画単位ビューの間も検索条件カードは消さずに隠す（タブで一覧へ戻っても開閉が続くように。点検の No.9）。
          共通部品の CollapsibleCard は、閉じた状態で作り直すと中身が見えたままになるため、作り直さない */}
      <div
        className={
          isPlanUnitShown ? 'hidden' : 'px-3 pb-3 flex-1 min-h-0 flex flex-col'
        }
      >
        <SearchCard
          values={searchValues}
          org={org}
          onChange={handleSearchChange}
          onClear={handleSearchClear}
        />
        {!isPlanUnitShown && (
          <ListCard
            rows={listRows}
            canEdit={canEdit}
            filterModelRef={listFilterModelRef}
            onCreate={editPane.handleCreate}
            onEdit={editPane.handleEdit}
            onDelete={retailerDelete.handleDeleteRequest}
            onOpenPlanUnit={openPlanUnitView}
            onOpenBranchNumbers={() => setIsBranchNumberPaneOpen(true)}
            onDownloadUploadSheet={handleDownloadUploadSheet}
          />
        )}
      </div>

      <EditPane
        open={editPane.isEditPaneOpen}
        mode={editPane.paneMode}
        draft={editPane.draft}
        dirty={editPane.isPaneDirty}
        errors={editPane.paneErrors}
        original={editPane.original}
        privateCodeChannels={master.privateCodeChannels}
        branchNumbers={branchNumbers}
        impact={editPane.impact}
        onChange={editPane.handleDraftChange}
        onSubmit={editPane.handleSubmit}
        onClose={closeEditPane}
      />

      <TradeSystemPane
        open={tradeSystemPane.isTradeSystemPaneOpen}
        planUnit={heldPlanUnit ?? null}
        planUnitKeyText={
          heldPlanUnit ? planUnitKeyTextOf(heldPlanUnit, branchNumbers) : ''
        }
        unitRange={heldUnitRange}
        memberCount={heldMembers.length}
        rows={tradeSystemPane.periodRows}
        dirty={tradeSystemPane.isPeriodDirty}
        errors={tradeSystemPane.periodErrors}
        onRowsChange={tradeSystemPane.setPeriodRows}
        onSubmit={tradeSystemPane.handleTradeSystemSubmit}
        onClose={closeTradeSystemPane}
      />

      <BranchNumberPane
        open={isBranchNumberPaneOpen}
        branchNumbers={branchNumbers}
        retailers={master.retailers}
        canEdit={canEdit}
        onAdd={handleBranchNumberAdd}
        onRename={handleBranchNumberRename}
        onClose={() => setIsBranchNumberPaneOpen(false)}
      />

      <DeleteConfirmDialog
        open={retailerDelete.deleteTarget !== undefined}
        title={retailerDelete.deleteTitle}
        lines={retailerDelete.deleteLines}
        onClose={retailerDelete.closeDeleteConfirm}
        onConfirm={retailerDelete.handleDeleteConfirm}
      />
      <InUseDialog
        target={retailerDelete.inUseTarget}
        onClose={retailerDelete.closeInUse}
      />
      <SaveConfirmDialog
        open={editPane.pendingSave !== null}
        actionLabel={editPane.actionLabel}
        lines={editPane.confirmLines}
        onClose={() => editPane.setPendingSave(null)}
        onConfirm={() =>
          editPane.commitSave(
            editPane.pendingSave?.isPlanUnitOpenedAfter === true
          )
        }
      />
      <DiscardConfirmDialog
        open={isViewDiscardOpen}
        onClose={() => setIsViewDiscardOpen(false)}
        onConfirm={handleViewDiscardConfirm}
      />
    </div>
  );
}
