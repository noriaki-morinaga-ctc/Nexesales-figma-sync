// コメント履歴の1件（型・カードの表示・「コメントを追加」で足す1件の作り方）。
// CommentHistoryPane（共通の右ペイン）と CommentDraftField（入力欄）の両方から使う
// （両者が互いを読み込まないよう、ここに分けている）。

// コメント履歴の1件。
export interface CommentHistoryItem {
  actionType: string; // 操作種別（保存・申請・承認 等。「コメントを追加」で足したものは「コメント」）
  status: string; // 操作の後のステータス（「コメントを追加」で足したものは空）
  datetime: string; // 操作日時（YYYY/MM/DD HH:mm:ss）
  userName: string; // 操作者
  comment: string; // コメント（空文字は本文を表示しない）
}

const pad2 = (v: number) => String(v).padStart(2, '0');

// 「コメントを追加」で履歴に足す1件（操作は「コメント」・日時は今・操作者はログインユーザー〔画面から受け取る〕）。
// TODO: API 連携時はサーバーへ登録し、返ってきた履歴で置き換える。
export function newCommentHistoryItem(
  comment: string,
  userName: string
): CommentHistoryItem {
  const d = new Date();
  return {
    actionType: 'コメント',
    status: '',
    datetime: `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`,
    userName,
    comment,
  };
}

interface CommentHistoryCardProps {
  item: CommentHistoryItem;
}

// 履歴の1件のカード（操作・日時・操作者・ステータス〔あるときだけ〕と、コメントの本文）。
export function CommentHistoryCard({ item }: CommentHistoryCardProps) {
  return (
    <div className="bg-gray-50 p-4 rounded-lg space-y-2 border border-gray-200">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-bold text-gray-900">{item.actionType}</span>
        <span className="text-sm text-gray-600">{item.datetime}</span>
        <span className="text-sm text-gray-900">{item.userName}</span>
        {/* 操作の後のステータス。承認・検印の流れが履歴で追えるようにする。 */}
        {item.status && (
          <span className="ml-auto rounded-full border border-gray-300 bg-white px-2 py-0.5 text-xs whitespace-nowrap text-gray-700">
            ステータス：{item.status}
          </span>
        )}
      </div>
      {item.comment && (
        <div className="text-sm text-gray-700 bg-white p-2 rounded border border-gray-200 whitespace-pre-wrap">
          {item.comment}
        </div>
      )}
    </div>
  );
}
