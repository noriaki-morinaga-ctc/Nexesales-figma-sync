// 計画詳細の対象年月と、その切替の確認。手売りの計画詳細（マージン率固定・NET固定・商流販売店に紐づき無し）で共用する。
//
// 何も入力していなければ確認を出さずに切り替え、入力があれば「対象年月変更の確認」を出す（UI/UX分科会 第2回 決定5）。
// 入力の有無は ui/use-input-activity で見る：返す activity.captureHandlers を画面の本文を囲む要素に付ける。
// 値が元と同じに戻ったかは見ない。入力のイベントが起きた時点で入力ありとし、切り替えた後・保存した後（activity.reset）に解除する。
import { useState } from 'react';
import { requestConfirm } from '@/components/ui/confirm-dialog';
import {
  useInputActivity,
  type UseInputActivityResult,
} from '@/components/ui/use-input-activity';
import { TARGET_MONTH_RESET_CONFIRM } from '@/constants/discardConfirm';

// 対象年月の初期値（モック）
const DEFAULT_TARGET_YEAR_MONTH = '2025/10';

interface PlanTargetMonthGuard {
  // 対象年月（YYYY/MM）
  targetYearMonth: string;
  // 対象年月の切替（入力があれば確認してから切り替える）
  handleTargetYearMonthChange: (next: string) => void;
  // 画面の入力の見張り
  activity: UseInputActivityResult;
}

export function usePlanTargetMonthGuard(
  initialYearMonth = DEFAULT_TARGET_YEAR_MONTH
): PlanTargetMonthGuard {
  const activity = useInputActivity();
  const [targetYearMonth, setTargetYearMonth] = useState(initialYearMonth);
  const handleTargetYearMonthChange = (next: string) => {
    if (next === targetYearMonth) return;
    void activity.runWithDiscardConfirm(
      () => setTargetYearMonth(next),
      () => requestConfirm(TARGET_MONTH_RESET_CONFIRM)
    );
  };
  return { targetYearMonth, handleTargetYearMonthChange, activity };
}
