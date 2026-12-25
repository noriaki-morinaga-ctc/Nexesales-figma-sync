// フッターの操作を押したときの、確認ダイアログ・完了のトースト・押した後の画面遷移（共通）。
// どの操作で何を出すかは、ASD の「フッター動線の整理」の表のとおり（UI/UX分科会 第4回 決定7・13〜15）。
// 表は計画・支払などの系ごとに持つ（計画＝utils/sales-plan/common/planStatusAfterAction.ts、
// 支払・振替＝utils/payment/payment-detail/paymentFooterActions.ts、請求＝各画面）。
// 文言は共通メッセージ一覧の形にそろえる（確認＝「〇〇の確認／△△を〇〇します。よろしいですか？」、
// 完了＝「△△を〇〇しました。」）。
import { toast } from 'sonner';
import { requestConfirm } from '@/components/ui/confirm-dialog';
import { NAVIGATION_DISCARD_CONFIRM } from '@/constants/discardConfirm';

// 確認の文で操作名を動詞にするとき、送り仮名が変わるもの（ほかは「〇〇します」）
const CONFIRM_VERB: Record<string, string> = {
  差戻し: '差し戻します',
  取戻し: '取り戻します',
  取消し: '取り消します',
};

// 確認ダイアログの実行ボタンの色。押したフッターのボタン（globals.css の btn-action-*）と同じ色にする
// （緑＝申請・承認・検印・反映、赤＝差戻し・取消し・削除、白地青枠＝取戻し、青＝保存など）
const CONFIRM_BUTTON_CLASS = {
  green: 'bg-green-500 hover:bg-green-600 text-white',
  red: 'bg-red-500 hover:bg-red-600 text-white',
  outlineBlue:
    'bg-white text-blue-600 border-2 border-blue-600 hover:bg-blue-50',
  blue: 'bg-blue-500 hover:bg-blue-600 text-white',
} as const;
const CONFIRM_TONE_BY_LABEL: Record<string, keyof typeof CONFIRM_BUTTON_CLASS> =
  {
    申請: 'green',
    承認: 'green',
    検印: 'green',
    支払画面へ反映: 'green',
    差戻し: 'red',
    取消し: 'red',
    削除: 'red',
    取戻し: 'outlineBlue',
  };
export const confirmButtonClassOf = (label: string): string =>
  CONFIRM_BUTTON_CLASS[CONFIRM_TONE_BY_LABEL[label] ?? 'blue'];

// 1つの操作の動き（表の1行）
export interface FooterOperationFlow {
  // 押したときに確認ダイアログを出す
  confirm?: boolean;
  // 終わったら画面右上にトーストを出す
  toast?: boolean;
  // 終わったら一覧へ移る（前回の検索条件を保持した一覧。出さなければ画面に留まる）
  toList?: boolean;
}

interface RunFooterOperationOptions {
  flow: FooterOperationFlow;
  // 操作名（確認ダイアログの見出し・実行ボタン。例：差戻し）
  label: string;
  // 操作の対象（例：販売計画・支払・振替・請求）
  subject: string;
  // 完了のトーストの文言（例：支払を差し戻しました。）
  toastText: string;
  // 確認の文に足す説明（例：入力した内容はすべて消えます。）
  confirmNote?: string;
  // 確認で「実行」を押した後（確認が無ければすぐ）に行う処理
  perform: () => void;
  // 一覧へ移る（flow.toList のとき）
  toList?: () => void;
}

// 表のとおりに確認 → 処理 → トースト → 遷移を行う。確認でキャンセルしたら false
export async function runFooterOperation({
  flow,
  label,
  subject,
  toastText,
  confirmNote = '',
  perform,
  toList,
}: RunFooterOperationOptions): Promise<boolean> {
  if (flow.confirm) {
    const ok = await requestConfirm({
      title: `${label}の確認`,
      description: `${subject}を${CONFIRM_VERB[label] ?? `${label}します`}。${confirmNote}よろしいですか？`,
      confirmLabel: label,
      confirmClassName: confirmButtonClassOf(label),
    });
    if (!ok) return false;
  }
  perform();
  if (flow.toast) toast.success(toastText);
  if (flow.toList) toList?.();
  return true;
}

// 「一覧へ戻る」「計画詳細へ戻る」：入力があるときだけ画面移動の確認を出してから移る（表の「編集アリ→ダイアログ」）
export async function leaveWithDiscardConfirm(
  isDirty: boolean,
  go: () => void
): Promise<void> {
  if (isDirty && !(await requestConfirm(NAVIGATION_DISCARD_CONFIRM))) return;
  go();
}
