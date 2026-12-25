// 計画詳細(管理対象商品)：画面下部のフッター（一覧へ戻る｜登録）。
// ボタンはネイティブ button ＋ btn-action-base btn-action-*（→ 02 §6）。
// data-screen-footer は画面下部のアクションバーの目印（プルダウンの一覧をこの上端までに収める → 02 §13.2）。
// 押した後の動きはフッター動線の整理のとおり（UI/UX分科会 第4回 決定7）。
import { ArrowLeft, Save } from 'lucide-react';

interface ManagedPlanDetailFooterProps {
  // 「一覧へ戻る」（入力があるときだけ画面移動の確認を出してから計画一覧(管理対象商品)へ）
  onBack: () => void;
  // 「登録」（画面に留まり、トーストで知らせる）
  onRegister: () => void;
}

export function ManagedPlanDetailFooter({
  onBack,
  onRegister,
}: ManagedPlanDetailFooterProps) {
  return (
    <div
      data-screen-footer
      className="bg-white border-t border-gray-200 px-3 py-2 shrink-0"
    >
      <div className="flex justify-between items-center">
        <button
          type="button"
          className="btn-action-base btn-action-outline"
          onClick={onBack}
        >
          <ArrowLeft className="h-4 w-4" />
          一覧へ戻る
        </button>
        <button
          type="button"
          className="btn-action-base btn-action-blue"
          onClick={onRegister}
        >
          <Save className="h-4 w-4" />
          登録
        </button>
      </div>
    </div>
  );
}
