// 商流販売店関連マスタ：一覧の行の削除（確認・削除できないことの知らせ・削除の確定）の状態と処理。
// 2026-11-29（範囲 A）に page.tsx から移した。削除の計算（simulateRetailerDelete）・確認の文（deleteConfirmLines）は
// utilsRetailerSave.ts・utils.ts にあり、ここは呼ぶだけ

import { useCallback, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { toast } from 'sonner';
import {
  masterConfirmMessage,
  masterMessage,
} from '@/utils/common/masterMessages';
import type { MasterState } from './distributionRetailer.types';
import { ENTITY_LABEL } from './constants';
import { retailerKeyLabel } from './utils';
import { deleteConfirmLines } from './utilsImpactLines';
import { simulateRetailerDelete } from './utilsRetailerSave';

interface UseRetailerDeleteParams {
  master: MasterState;
  setMaster: Dispatch<SetStateAction<MasterState>>;
  /** 削除した商流販売店を編集ペインで開いていたら閉じる */
  onDeleted: (id: string) => void;
}

export function useRetailerDelete({
  master,
  setMaster,
  onDeleted,
}: UseRetailerDeleteParams) {
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [inUseTargetId, setInUseTargetId] = useState<string | null>(null);

  // グリッドのセルから呼ぶ処理は参照を固定するため、最新の状態を ref で読む
  const masterRef = useRef(master);
  masterRef.current = master;

  const handleDeleteRequest = useCallback((id: string) => {
    const target = masterRef.current.retailers.find((r) => r.id === id);
    if (!target) return;
    // 計画・支払などで使われている商流販売店は削除できない
    if (target.isInUse) setInUseTargetId(id);
    else setDeleteTargetId(id);
  }, []);
  const deleteTarget = deleteTargetId
    ? master.retailers.find((r) => r.id === deleteTargetId)
    : undefined;
  const inUseTarget = inUseTargetId
    ? master.retailers.find((r) => r.id === inUseTargetId)
    : undefined;
  const deleteSimulation = deleteTarget
    ? simulateRetailerDelete(master, deleteTarget.id)
    : null;
  const deleteText = deleteTarget
    ? masterConfirmMessage(
        'MSG-C-001',
        `${ENTITY_LABEL}「${retailerKeyLabel(deleteTarget)}」`
      )
    : { title: '', description: '' };
  // 確認の本文（確認の文と、論理削除する計画単位・期間の短縮の行。範囲 B の deleteConfirmLines）
  const deleteLines = [
    deleteText.description,
    ...(deleteSimulation ? deleteConfirmLines(deleteSimulation) : []),
  ];
  const handleDeleteConfirm = () => {
    if (!deleteSimulation || !deleteTarget) return;
    setMaster(deleteSimulation.nextState);
    onDeleted(deleteTarget.id);
    toast.success(masterMessage('MSG-S-002', ENTITY_LABEL));
    setDeleteTargetId(null);
  };

  return {
    deleteTarget,
    deleteTitle: deleteText.title,
    deleteLines,
    inUseTarget,
    handleDeleteRequest,
    handleDeleteConfirm,
    closeDeleteConfirm: () => setDeleteTargetId(null),
    closeInUse: () => setInUseTargetId(null),
  };
}
