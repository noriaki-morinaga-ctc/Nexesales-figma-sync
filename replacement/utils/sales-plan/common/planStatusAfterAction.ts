// 計画詳細・拡売費計画のフッターの操作と、その後のステータス（コメント履歴に付ける。
// UI/UX分科会 20261210 追加回 決定8、UX-238）。
// 計画のステータスは 未申請 → 承認待ち → 承認済み（差し戻すと 差戻し）。
// モックはステータスを変えないため、行き先をここで決める。
// TODO: API 連携時は、操作の登録で返ってきたステータスを使う。

import type { FooterOperationFlow } from '@/components/shared/common/footerOperation';

export type PlanFooterAction =
  | 'save'
  | 'apply'
  | 'withdraw'
  | 'approve'
  | 'reject';

// コメント履歴に出す操作名
export const PLAN_FOOTER_ACTION_LABEL: Record<PlanFooterAction, string> = {
  save: '保存',
  apply: '申請',
  withdraw: '取戻し',
  approve: '承認',
  reject: '差戻し',
};

// 操作の完了のトースト（計画詳細・拡売費計画(紐づき無し)のフッター。共通メッセージ一覧の形）
export const PLAN_FOOTER_ACTION_TOAST: Record<PlanFooterAction, string> = {
  save: '販売計画を保存しました。',
  apply: '販売計画を申請しました。',
  withdraw: '販売計画を取り戻しました。',
  approve: '販売計画を承認しました。',
  reject: '販売計画を差し戻しました。',
};

// 押したときの確認・トースト・遷移（ASD「フッター動線の整理」の計画の表。UI/UX分科会 第4回 決定7）。
// 保存・取戻しは画面に留まってトースト、申請・承認・差戻しは確認してから計画一覧へ移る（トーストは出さない）
export const PLAN_FOOTER_FLOW: Record<PlanFooterAction, FooterOperationFlow> = {
  save: { toast: true },
  apply: { confirm: true, toList: true },
  approve: { confirm: true, toList: true },
  reject: { confirm: true, toList: true },
  withdraw: { toast: true },
};

// 操作の後のステータス。保存は今のステータスのまま（無ければ未申請）
export const planStatusAfterAction = (
  action: PlanFooterAction,
  status: string
): string => {
  switch (action) {
    case 'save':
      return status || '未申請';
    case 'apply':
      return '承認待ち';
    case 'withdraw':
      return '未申請';
    case 'approve':
      return '承認済み';
    case 'reject':
      return '差戻し';
  }
};
