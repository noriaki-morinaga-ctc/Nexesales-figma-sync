// フッターの「コメント」ボタン（UI/UX UX-167 → 02 §6「フッターのコメント」）
// ・押すと右ペイン「コメント履歴」を開く（もう一度押すと閉じる）。コメントの入力欄はペインの上
//   （CommentDraftField）にあり、申請・承認・差戻しなどの操作と一緒に送る
// ・名前は「コメント」。アイコンは付けない（時計のアイコンはやめた）
// ・置き場所はフッターの左のまとまり（一覧へ戻る・次の伝票への右）
// ・入力中のコメントがあるときは、名前の右に青い点を出して気づけるようにする
interface FooterCommentButtonProps {
  // コメント履歴（右ペイン）を開く・閉じる
  onClick: () => void;
  // 入力中のコメントがあるか（空白だけは無し扱い）
  hasDraft?: boolean;
  // ペインを開いているか（aria-expanded に使う）
  isOpen?: boolean;
}

export function FooterCommentButton({
  onClick,
  hasDraft = false,
  isOpen = false,
}: FooterCommentButtonProps) {
  return (
    <button
      type="button"
      className="btn-action-base btn-action-outline-blue"
      onClick={onClick}
      aria-expanded={isOpen}
      aria-label={hasDraft ? 'コメント（入力あり）' : 'コメント'}
      title="コメントの入力と履歴"
    >
      コメント
      {hasDraft && (
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-blue-600" />
      )}
    </button>
  );
}
