// 支払詳細の入力の見張り。支払回数の切替・追加（usePaymentRounds）と「次の伝票へ」「一覧へ戻る」で、
// 何も入力していなければ確認を出さず、入力があれば確認を出す（UI/UX分科会 第2回 決定5）。支払詳細の各画面で共用する。
//
// 入力の有無は2つを合わせて見る。
//   ・入力のイベント（ui/use-input-activity）：inputHandlers を画面の本文を囲む要素に付ける。
//     値が元と同じに戻ったかは見ない。入力のイベントが起きた時点で入力ありとする
//   ・hasUnsavedChanges：画面が markUnsaved() で付ける未保存の印（入力のイベントが起きない変更。
//     例：追加口の分割の反映）。引用ボタンで保存を促す判定はこちらだけを使う（→ 20260814_第28回 決定事項6）
// どちらも、表示する回を切り替えた後（引用で回を追加したときも）・保存した後（resetInput）・次の伝票へ移った後に解除する。
import { useState } from 'react';
import { requestConfirm } from '@/components/ui/confirm-dialog';
import {
  confirmButtonClassOf,
  leaveWithDiscardConfirm,
} from '@/components/shared/common/footerOperation';
import {
  useInputActivity,
  type InputActivityHandlers,
  type InputActivityIgnoreHandlers,
} from '@/components/ui/use-input-activity';
import { NAVIGATION_DISCARD_CONFIRM } from '@/constants/discardConfirm';
import {
  nextRoundOf,
  usePaymentRounds,
  type UsePaymentRoundsResult,
} from './usePaymentRounds';
import { PaymentRoundConfirmDialog } from './PaymentRoundConfirmDialog';
import { useBackToList } from '@/components/ui/use-list-search';
import { useNextSlip } from './nextSlip';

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
  // 「次の伝票へ」押下：入力があれば画面移動の確認を出してから、支払一覧に見えていた順で次の伝票へ移る（→ nextSlip.ts）。
  handleNextSlip: () => void;
  // 次の伝票があるか（無い・支払一覧以外から開いたときは「次の伝票へ」を非活性にする）
  hasNextSlip: boolean;
  // 本文（スクロールする領域）に付けるクラス（「次の伝票へ」で開いたときだけ薄い状態から出し直す）
  slipBodyClassName: string;
  // 「一覧へ戻る」押下：入力があれば画面移動の確認を出してから支払一覧へ移る（フッター動線の整理「編集アリ→ダイアログ」）。
  handleBackToList: () => void;
  // 支払回数追加（引用）の「引用」押下：回を足す前に必ず確認を出す（入力があれば破棄の文も出す）。
  // 「引用」を押したら true（UI/UX分科会 第4回 決定16）。
  confirmQuoteRound: () => Promise<boolean>;
}

export function usePaymentDetailGuard({
  initialOptions,
  initialRound,
  onRoundAdded,
  onRoundSwitched,
}: UsePaymentDetailGuardOptions): UsePaymentDetailGuardResult {
  // 一覧へ戻る（一覧は前回の検索条件で開く → ui/use-list-search。UI/UX分科会 第4回 決定9）
  const backToList = useBackToList();
  const activity = useInputActivity();
  // 次の伝票（UI/UX分科会 第4回 決定10〜12）
  const nextSlip = useNextSlip();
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
    // トーストは出さない（伝票が変わったことは本文の出し直しで見せる）
    nextSlip.goNextSlip();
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
    hasNextSlip: nextSlip.hasNextSlip,
    slipBodyClassName: nextSlip.slipBodyClassName,
    confirmQuoteRound: () =>
      requestConfirm({
        title: '支払回数追加（引用）の確認',
        description: `支払回数「${nextRoundOf(rounds.options)}」を追加し、選んだ明細を引用します。${isDirty() ? '入力中の内容は破棄されます。' : ''}よろしいですか？`,
        confirmLabel: '引用',
        // 実行ボタンは引用のペインの「引用」と同じ青
        confirmClassName: confirmButtonClassOf('引用'),
      }),
    handleBackToList: () =>
      void leaveWithDiscardConfirm(isDirty(), () => backToList('payment-list')),
  };
}
