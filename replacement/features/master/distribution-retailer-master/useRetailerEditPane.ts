// 商流販売店関連マスタ：登録・編集ペイン（右ペイン）の状態と処理。
// 2026-11-29（範囲 A）に page.tsx から移した。保存の計算（simulateRetailerSave）・確認の文（saveConfirmLines）は
// utilsRetailerSave.ts・utils.ts にあり、ここは呼ぶだけ

import { useCallback, useMemo, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import { masterMessage } from '@/utils/common/masterMessages';
import { confirmDiscardActivePane } from '@/components/ui/use-exclusive-pane';
import { MOCK_USER_NAME, nowString } from '@/features/master/shared';
import type {
  MasterState,
  RetailerDraft,
  RetailerPaneMode,
} from './distributionRetailer.types';
import { ENTITY_LABEL } from './constants';
import { validateRetailerDraft } from './utils';
import {
  applyDraftChange,
  canJudgePlanUnit,
  draftFromRetailer,
  emptyRetailerDraft,
  isSameDraft,
} from './utilsRetailerDraft';
import { needsNewTradeSystem, saveConfirmLines } from './utilsImpactLines';
import { isMonthInRange } from './utilsMonthRanges';
import { simulateRetailerSave } from './utilsRetailerSave';

// 保存の計算で、登録する前の商流販売店に仮に付ける ID
const PREVIEW_ID = 'preview';

interface UseRetailerEditPaneParams {
  master: MasterState;
  setMaster: Dispatch<SetStateAction<MasterState>>;
  /** 表示基準月・全期間表示（登録した商流販売店が一覧に出ないときの知らせに使う） */
  baseMonth: string;
  isAllPeriods: boolean;
  /** 「登録して計画単位ビューへ」「更新して計画単位ビューへ」の保存の後に、計画単位ビューを開く（確認を出さない） */
  onShowPlanUnit: (planUnitCode: string) => void;
}

export function useRetailerEditPane({
  master,
  setMaster,
  baseMonth,
  isAllPeriods,
  onShowPlanUnit,
}: UseRetailerEditPaneParams) {
  const [isEditPaneOpen, setIsEditPaneOpen] = useState(false);
  const [paneMode, setPaneMode] = useState<RetailerPaneMode>('create');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<RetailerDraft>(emptyRetailerDraft);
  // 破棄の確認の判定に使う、ペインを開いた時点の入力値
  const [baseline, setBaseline] = useState<RetailerDraft>(emptyRetailerDraft);
  const [paneErrors, setPaneErrors] = useState<string[]>([]);
  // 影響のある保存の確認（確認を出している間だけ値を持つ）
  const [pendingSave, setPendingSave] = useState<{
    isPlanUnitOpenedAfter: boolean;
  } | null>(null);

  // グリッドのセルから呼ぶ処理は参照を固定するため、最新の状態を ref で読む
  const latestRef = useRef({ master, isEditPaneOpen });
  latestRef.current = { master, isEditPaneOpen };

  const original = editingId
    ? master.retailers.find((r) => r.id === editingId)
    : undefined;
  const isPaneDirty = !isSameDraft(draft, baseline);
  // 保存したときに起きること（計画単位を判定できるだけの入力がそろってから計算する）
  const simulation = useMemo(
    () =>
      isEditPaneOpen && canJudgePlanUnit(draft)
        ? simulateRetailerSave(master, {
            mode: paneMode,
            id: editingId ?? PREVIEW_ID,
            draft,
            user: MOCK_USER_NAME,
            now: '',
          })
        : null,
    [isEditPaneOpen, draft, master, paneMode, editingId]
  );
  const impact = simulation?.impact ?? null;
  const confirmLines = impact ? saveConfirmLines(impact) : [];

  const openEditPane = (
    mode: RetailerPaneMode,
    nextDraft: RetailerDraft,
    id: string | null
  ) => {
    setPaneMode(mode);
    setDraft(nextDraft);
    setBaseline(nextDraft);
    setEditingId(id);
    setPaneErrors([]);
    setIsEditPaneOpen(true);
  };
  const closeEditPane = useCallback(() => {
    setIsEditPaneOpen(false);
    setPaneErrors([]);
  }, []);

  // 登録ペインを開く。同じペインの中身を入れ替えるときは、未保存の入力の破棄を確認する
  const handleCreate = async () => {
    if (isEditPaneOpen && !(await confirmDiscardActivePane())) return;
    openEditPane('create', emptyRetailerDraft(), null);
  };
  const handleEdit = useCallback(async (id: string) => {
    const current = latestRef.current;
    const target = current.master.retailers.find((r) => r.id === id);
    if (!target) return;
    if (current.isEditPaneOpen && !(await confirmDiscardActivePane())) return;
    // チャネルの初期値はプライベートコード変換マスタの値（変換マスタが正）
    openEditPane('update', draftFromRetailer(target, current.master), id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- openEditPane は state の setter だけを使うため、初回の参照で足りる
  }, []);

  // 入力の連動（組織・営業担当・自販機の項目など）を当てる
  const handleDraftChange = (patch: Partial<RetailerDraft>) => {
    setDraft(applyDraftChange(draft, patch, master, original));
  };

  // 保存を確定する（登録は入力をクリアして続けて登録できる。更新はペインを閉じる）
  const commitSave = (isPlanUnitOpenedAfter: boolean) => {
    const result = simulateRetailerSave(master, {
      mode: paneMode,
      id: editingId ?? `dr-${Date.now()}`,
      draft,
      user: MOCK_USER_NAME,
      now: nowString(),
    });
    // 登録・更新の後も、一覧の列フィルターは保ったまま（グリッドは行データだけを差し替える）
    setMaster(result.nextState);
    setPendingSave(null);
    if (paneMode === 'update') {
      toast.success(masterMessage('MSG-S-005', ENTITY_LABEL));
      closeEditPane();
      // 「更新して計画単位ビューへ」：保存後に入っている計画単位（移動したときは移動先。新しい計画単位は採番したコード）を開く
      if (isPlanUnitOpenedAfter && result.impact.hasPlanUnit)
        onShowPlanUnit(result.impact.targetPlanUnitCode);
      return;
    }
    toast.success(masterMessage('MSG-S-003', ENTITY_LABEL));
    // 登録した商流販売店が一覧に出ないとき（計画期間が表示基準月の外）は、出し方を知らせる
    const isHiddenInList =
      !isAllPeriods &&
      !isMonthInRange(baseMonth, {
        startMonth: draft.planStartMonth,
        endMonth: draft.planEndMonth,
      });
    if (isHiddenInList)
      toast.info(
        `計画期間が表示基準月（${baseMonth}）の外のため、全期間表示をオンにすると表示されます。`
      );
    if (isPlanUnitOpenedAfter && result.impact.hasPlanUnit) {
      closeEditPane();
      onShowPlanUnit(result.impact.targetPlanUnitCode);
      return;
    }
    const cleared = emptyRetailerDraft();
    setDraft(cleared);
    setBaseline(cleared);
    setPaneErrors([]);
  };

  // 登録・更新：チェック →（影響があれば確認）→ 保存
  const handleSubmit = (isPlanUnitOpenedAfter: boolean) => {
    const isTradeSystemRequired = needsNewTradeSystem(impact);
    const messages = validateRetailerDraft(
      master,
      paneMode,
      draft,
      original,
      isTradeSystemRequired
    );
    if (messages.length > 0) {
      setPaneErrors(messages);
      return;
    }
    setPaneErrors([]);
    if (confirmLines.length > 0) setPendingSave({ isPlanUnitOpenedAfter });
    else commitSave(isPlanUnitOpenedAfter);
  };

  return {
    isEditPaneOpen,
    paneMode,
    editingId,
    draft,
    isPaneDirty,
    paneErrors,
    original,
    impact,
    confirmLines,
    pendingSave,
    setPendingSave,
    closeEditPane,
    handleCreate,
    handleEdit,
    handleDraftChange,
    handleSubmit,
    commitSave,
    actionLabel: paneMode === 'update' ? '更新' : '登録',
  };
}
