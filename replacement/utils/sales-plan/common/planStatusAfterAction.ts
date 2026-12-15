// 計画詳細・拡売費計画のフッターの操作と、その後のステータス（コメント履歴に付ける。
// UI/UX分科会 20261210 追加回 決定8、UX-238）。
// 計画のステータスは 未申請 → 承認待ち → 承認済み（差し戻すと 差戻し）。
// モックはステータスを変えないため、行き先をここで決める。
// TODO: API 連携時は、操作の登録で返ってきたステータスを使う。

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

// 操作の完了のトースト（計画詳細〔手売り〕・拡売費計画(紐づき無し)のフッター）
export const PLAN_FOOTER_ACTION_TOAST: Record<PlanFooterAction, string> = {
  save: '販売計画を保存しました。',
  apply: '計画承認申請を送信しました。',
  withdraw: '計画を取り戻しました。',
  approve: '承認しました。',
  reject: '差し戻しました。',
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
