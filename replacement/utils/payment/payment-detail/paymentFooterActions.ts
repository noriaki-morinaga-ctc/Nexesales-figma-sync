// 支払詳細(追加口請求書有／追加口請求書無／商流販売店紐づけなし／自販機)のフッターのボタンの活性（→ 業務機能要件 55 4.レイアウト
// AF23〜AH78、52 4.レイアウト AF23〜AF77。10/03 版）。
// ボタンは常に表示し、活性はステータスと権限で決める。モックは利用者の権限を持たないため、
// 操作する人がそのボタンの権限（担当者・申請者・承認者・APM）を持つものとして、ステータスだけで判定する。
//   支払無し … 申請前（未申請・EDI登録済み・AIC登録済み）・支払無し（押すと未申請⇔支払無しを切り替える）
//   差戻し   … 承認待ち・検印待ち
//   承認     … 承認待ち（要件の「ステータスが「承認」」は承認待ちの誤記として扱う）
//   検印     … 検印待ち
//   取戻し   … 承認待ち・検印待ち
//   申請・保存 … 申請前（未申請・EDI登録済み・AIC登録済み）・差戻し（承認差戻し・検印差戻し）
// 自販機のステータス「EDI登録済み」「AIC登録済み」は未申請と、「差戻し」は承認差戻しと同じに扱う（UI/UX UX-072）。
//   コメント … 申請・取戻し・承認・差戻しのいずれかを押せるとき
// 「一覧へ戻る」は活性の条件を持たない（常に押せる）。
import type { FooterOperationFlow } from '@/components/shared/common/footerOperation';

export interface PaymentFooterActionState {
  noPayment: boolean; // 支払無し
  comment: boolean; // コメント
  sendBack: boolean; // 差戻し
  approve: boolean; // 承認
  seal: boolean; // 検印
  retrieve: boolean; // 取戻し
  apply: boolean; // 申請
  save: boolean; // 保存
}

// 申請前のステータス（自販機の EDI登録済み・AIC登録済みを含む）。
const PRE_APPLY_STATUSES = ['未申請', 'EDI登録済み', 'AIC登録済み'];
// 申請・保存できるステータス（申請前と差戻し。自販機の「差戻し」を含む）。
const EDITABLE_STATUSES = [
  ...PRE_APPLY_STATUSES,
  '承認差戻し',
  '差戻し',
  '検印差戻し',
];
// 申請中のステータス（承認・検印の前）。
const APPLIED_STATUSES = ['承認待ち', '検印待ち'];

// ステータスからフッターのボタンの活性を求める。
export const paymentFooterActionStateOf = (
  status: string
): PaymentFooterActionState => {
  const editable = EDITABLE_STATUSES.includes(status);
  const applied = APPLIED_STATUSES.includes(status);
  const approve = status === '承認待ち';
  return {
    noPayment: PRE_APPLY_STATUSES.includes(status) || status === '支払無し',
    comment: editable || applied,
    sendBack: applied,
    approve,
    seal: status === '検印待ち',
    retrieve: applied,
    apply: editable,
    save: editable,
  };
};

// 「支払無し」ボタンの説明（マウスを乗せるとすぐ出る吹き出し。NoPaymentButton が出す）。
// 理由の入力先はフッターの「コメント」と案内する（手売り・自販機共通。→ UI/UX分科会 20261210 追加回 決定事項7）。
export const NO_PAYMENT_GUIDE =
  '当月は支払が発生しない伝票にします。理由はコメントへ入力してください。';

// フッターの操作（コメント履歴の操作名を付けるもの。UI/UX分科会 20261210 追加回 決定8、UX-238）
export type PaymentFooterAction =
  | 'save'
  | 'apply'
  | 'withdraw'
  | 'approve'
  | 'reject'
  | 'seal'
  | 'noPayment';

// コメント履歴に出す操作名
export const PAYMENT_FOOTER_ACTION_LABEL: Record<PaymentFooterAction, string> =
  {
    save: '保存',
    apply: '申請',
    withdraw: '取戻し',
    approve: '承認',
    reject: '差戻し',
    seal: '検印',
    noPayment: '支払無し',
  };

// 押したときの確認・トースト（ASD「フッター動線の整理」の支払・振替の表。UI/UX分科会 第4回 決定7・13）。
// どれも画面に留まり、差戻し・検印だけ確認を出してからトースト、ほかは確認なしでトーストだけ
export const PAYMENT_FOOTER_FLOW: Record<
  PaymentFooterAction,
  FooterOperationFlow
> = {
  save: { toast: true },
  apply: { toast: true },
  withdraw: { toast: true },
  approve: { toast: true },
  reject: { confirm: true, toast: true },
  seal: { confirm: true, toast: true },
  noPayment: { toast: true },
};

// 完了のトーストの文言（共通メッセージ一覧の形。{0} は操作の対象＝支払・振替）。
// 支払無しは、押す前が支払無しなら解除、そうでなければ支払無しにする
export const paymentFooterToastText = (
  action: PaymentFooterAction,
  subject: string,
  status: string
): string => {
  switch (action) {
    case 'save':
      return `${subject}を保存しました。`;
    case 'apply':
      return `${subject}を申請しました。`;
    case 'withdraw':
      return `${subject}を取り戻しました。`;
    case 'approve':
      return `${subject}を承認しました。`;
    case 'reject':
      return `${subject}を差し戻しました。`;
    case 'seal':
      return `${subject}を検印しました。`;
    case 'noPayment':
      return status === '支払無し'
        ? '支払無しを解除しました。'
        : '支払無しにしました。';
  }
};

// 操作の後のステータス（コメント履歴に付ける。モックはステータスを変えないため、行き先をここで決める）。
//   保存 … 変わらない／申請 … 承認待ち（検印差戻しからは検印待ち）／取戻し … 未申請／承認 … 検印待ち
//   差戻し … 承認差戻し（検印待ちからは検印差戻し）／検印 … 検印済／支払無し … 支払無し⇔未申請
// TODO: API 連携時は、操作の登録で返ってきたステータスを使う。
export const paymentStatusAfterAction = (
  action: PaymentFooterAction,
  status: string
): string => {
  switch (action) {
    case 'save':
      return status;
    case 'apply':
      return status === '検印差戻し' ? '検印待ち' : '承認待ち';
    case 'withdraw':
      return '未申請';
    case 'approve':
      return '検印待ち';
    case 'reject':
      return status === '検印待ち' ? '検印差戻し' : '承認差戻し';
    case 'seal':
      return '検印済';
    case 'noPayment':
      return status === '支払無し' ? '未申請' : '支払無し';
  }
};
