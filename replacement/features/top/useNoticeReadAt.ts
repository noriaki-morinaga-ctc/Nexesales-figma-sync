// TOP 画面のお知らせの既読・未読（お知らせ既読トランの代わり）。
// タブの未読件数（page.tsx）とお知らせのカード（components/NoticePanel.tsx）の両方で使うため、ここに集約する。
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import type { NoticeItem } from '@/features/master/notice-admin/useNotices';
import { NOTICE_CONTENT_UPDATED_AT, NOTICE_READ_AT_SEED } from '@/mocks/top';

// ログインユーザーの既読日時（お知らせ ID → "YYYY/MM/DD HH:mm"）。
// TOP 画面を開き直しても既読が残るよう、モジュールで保持する
let readAtStore: Record<number, string> = { ...NOTICE_READ_AT_SEED };

// 既読日時の書式（"YYYY/MM/DD HH:mm"。内容更新日時と文字列で比べられる形）
const formatDateTime = (d: Date) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

// 既読・未読の判定（EV-04 ④）：既読の行が無い、または既読日時が内容更新日時より前のときは未読
export const isNoticeRead = (
  notice: NoticeItem,
  readAt: Record<number, string>
) => {
  const read = readAt[notice.id];
  const contentUpdatedAt =
    NOTICE_CONTENT_UPDATED_AT[notice.id] ?? notice.updatedAt;
  return read !== undefined && read >= contentUpdatedAt;
};

// 既読日時と、［既読にする］・［未読に戻す］の処理を返す
export function useNoticeReadAt() {
  const [readAt, setReadAt] = useState<Record<number, string>>(readAtStore);

  // 「既読にする」（EV-13）：既読日時を押下した日時にする
  const markRead = useCallback((id: number) => {
    readAtStore = { ...readAtStore, [id]: formatDateTime(new Date()) };
    setReadAt(readAtStore);
    toast.success('お知らせを既読にしました。');
  }, []);

  // 「未読に戻す」：既読日時を消して未読にする
  const markUnread = useCallback((id: number) => {
    const next = { ...readAtStore };
    delete next[id];
    readAtStore = next;
    setReadAt(readAtStore);
    toast.success('お知らせを未読に戻しました。');
  }, []);

  return { readAt, markRead, markUnread };
}
