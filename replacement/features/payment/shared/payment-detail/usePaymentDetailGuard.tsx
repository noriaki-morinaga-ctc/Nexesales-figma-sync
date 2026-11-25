// 支払詳細の入力の見張り。支払回数の切替・追加（usePaymentRounds）と「次の伝票へ」で、
// 何も入力していなければ確認を出さず、入力があれば確認を出す（UI/UX分科会 第2回 決定5）。支払詳細の各画面で共用する。
//
// 入力の有無は2つを合わせて見る。
//   ・入力のイベント（ui/use-input-activity）：inputHandlers を画面の本文を囲む要素に付ける。
//     値が元と同じに戻ったかは見ない。入力のイベントが起きた時点で入力ありとする
//   ・hasUnsavedChanges：画面が markUnsaved() で付ける未保存の印（入力のイベントが起きない変更。
//     例：追加口の分割の反映）。引用ボタンで保存を促す判定はこちらだけを使う（→ 20260814_第28回 決定事項6）
// どちらも、表示する回を切り替えた後（引用で回を追加したときも）・保存した後（resetInput）・次の伝票へ移った後に解除する。
import { useState } from 'react';
import { toast } from 'sonner';
import { requestConfirm } from '@/components/ui/confirm-dialog';
import {
  useInputActivity,
  type InputActivityHandlers,
  type InputActivityIgnoreHandlers,
} from '@/components/ui/use-input-activity';
import { NAVIGATION_DISCARD_CONFIRM } from '@/constants/discardConfirm';
import {
  usePaymentRounds,
  type UsePaymentRoundsResult,
} from './usePaymentRounds';
import { PaymentRoundConfirmDialog } from './PaymentRoundConfirmDialog';

interface UsePaymentDetailGuardOptions {
  // 支払回数の選択肢の初期値（既存の回）。
  initialOptions: string[];
  // 最初に表示する支払回数。省略時は選択肢の先頭。
  initialRound?: string;
  // 回を追加したときに呼ぶ。呼び出し側で当該回の初期データを用意する。
  onRoundAdded?: (round: string) => void;
  // プルダウン・「＋支払回数追加」で表示する回を切り替えた後に呼ぶ（回の保存内容を画面へ反映する画面で使う）。
  onRoundSwitched?: (round: string) => void;
}

// 支払回数の行（PaymentRoundBar）へそのまま渡す値
interface PaymentRoundBarValues {
  roundOptions: string[];
  invoiceCount: string;
  onSelectRound: (round: string) => void;
  onAddRound: () => void;
  inputIgnoreHandlers: InputActivityIgnoreHandlers;
}

export interface UsePaymentDetailGuardResult extends UsePaymentRoundsResult {
  // 画面の本文を囲む要素に付ける（入力のイベントを見張る）。
  inputHandlers: InputActivityHandlers;
  // 支払回数の行（PaymentRoundBar）に渡す（支払回数の選択は入力として数えない）。
  roundBarProps: PaymentRoundBarValues;
  // 支払回数の切替・追加の確認ポップアップ（画面に1つ置く）。
  roundConfirmDialog: React.ReactNode;
  // 未保存の印（markUnsaved で付けたもの）があるか。
  hasUnsavedChanges: boolean;
  // 未保存の印を付ける（入力のイベントが起きない変更のとき）。
  markUnsaved: () => void;
  // 入力あり・未保存の印を解除する（保存した後）。
  resetInput: () => void;
  // 「次の伝票へ」押下：入力があれば画面移動の確認を出してから移る。
  handleNextSlip: () => void;
}

export function usePaymentDetailGuard({
  initialOptions,
  initialRound,
  onRoundAdded,
  onRoundSwitched,
}: UsePaymentDetailGuardOptions): UsePaymentDetailGuardResult {
  const activity = useInputActivity();
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const isDirty = () => hasUnsavedChanges || activity.isEdited();
  const resetInput = () => {
    activity.reset();
    setHasUnsavedChanges(false);
  };

  const rounds = usePaymentRounds({
    initialOptions,
    initialRound,
    onRoundAdded,
    isDirty,
    // 表示する回を切り替えたら、前の回の入力は破棄されるため入力ありを解除する。
    onRoundSwitched: (round) => {
      resetInput();
      onRoundSwitched?.(round);
    },
  });

  const handleNextSlip = async () => {
    if (isDirty() && !(await requestConfirm(NAVIGATION_DISCARD_CONFIRM))) {
      return;
    }
    resetInput();
    // 遷移先は検討中（UI/UX分科会 第2回 宿題2）。モックのため移ったことだけを知らせる。
    toast.success('次の伝票へ移動しました。');
  };

  return {
    ...rounds,
    // 引用で回を追加して表示したときも、前の回の入力は破棄されるため解除する。
    addRoundNow: () => {
      const next = rounds.addRoundNow();
      resetInput();
      return next;
    },
    inputHandlers: activity.captureHandlers,
    roundBarProps: {
      roundOptions: rounds.options,
      invoiceCount: rounds.round,
      onSelectRound: rounds.selectRound,
      onAddRound: rounds.requestAddRound,
      inputIgnoreHandlers: activity.ignoreHandlers,
    },
    roundConfirmDialog: (
      <PaymentRoundConfirmDialog
        pending={rounds.pending}
        onConfirm={rounds.confirmPending}
        onCancel={rounds.cancelPending}
      />
    ),
    hasUnsavedChanges,
    markUnsaved: () => setHasUnsavedChanges(true),
    resetInput,
    handleNextSlip: () => void handleNextSlip(),
  };
}
