// 商流販売店関連マスタ：枝番（枝番ペインで追加・名称の変更）の状態と処理。
// page.tsx の行数を上限に収めるため、2026-11-29（範囲 A）に page.tsx から中身を変えずに移した

import { useState } from 'react';
import { toast } from 'sonner';
import { masterMessage } from '@/utils/common/masterMessages';
import type { BranchNumber } from './distributionRetailer.types';
import { nextBranchNumberCode } from './utils';
import { INITIAL_BRANCH_NUMBERS } from '@/mocks/master/distribution-retailer-master/mockData';

export function useBranchNumbers() {
  const [branchNumbers, setBranchNumbers] = useState<BranchNumber[]>(
    INITIAL_BRANCH_NUMBERS
  );
  const handleBranchNumberAdd = (name: string) => {
    setBranchNumbers((current) => [
      ...current,
      { code: nextBranchNumberCode(current), name },
    ]);
    toast.success(masterMessage('MSG-S-003', '枝番'));
  };
  const handleBranchNumberRename = (code: string, name: string) => {
    setBranchNumbers((current) =>
      current.map((branch) =>
        branch.code === code ? { ...branch, name } : branch
      )
    );
    toast.success(masterMessage('MSG-S-005', '枝番'));
  };
  return { branchNumbers, handleBranchNumberAdd, handleBranchNumberRename };
}
