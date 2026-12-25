// 計画詳細(自販機)：固定フッター（一覧へ戻る・コメント｜差戻し／承認／取戻し／申請／保存）
// コメントは左のまとまりのボタンで、入力欄と履歴は右ペイン（UI/UX UX-167）
// 主要アクションは shadcn Button ではなくネイティブ button ＋ globals.css の
// 共通クラス（btn-action-base ＋ 配色クラス）で組む。高さ・角丸・フォーカス
// リング・アイコンとの余白（gap）はクラス側が持つため直書きしない
// （→ 02 §6・§6「共通スタイルクラスを優先使用」）。
// 配色は 取消/差戻し=赤・承認/取戻し/申請=緑・保存=青・戻る=アウトライン
// （支払詳細(自販機)のフッターと同一）。
import {
  Save,
  Send,
  Check,
  Undo2,
  CornerUpLeft,
  ArrowLeft,
} from 'lucide-react';
import { FooterCommentButton } from '@/components/shared/common/FooterCommentButton';
import type { PlanFooterAction } from '@/utils/sales-plan/common/planStatusAfterAction';

interface PlanDetailFooterProps {
  // 承認・差戻し等のコメント（入力は右ペインの上。入力があればボタンに印を出す）
  commentInput: string;
  // コメント（入力欄と履歴の右ペイン）の開閉（UI/UX UX-167）
  onOpenHistory: () => void;
  // コメントの右ペインを開いているか
  isHistoryOpen: boolean;
  // 「一覧へ戻る」（入力があるときだけ画面移動の確認を出してから計画一覧へ）
  onBack: () => void;
  // 差戻し・承認・取戻し・申請・保存（確認・トースト・遷移は計画の表 PLAN_FOOTER_FLOW のとおり。今回入力したコメントに
  // 操作とその後のステータスを付けて履歴に入れる。UX-238）
  onAction: (action: PlanFooterAction) => void;
}

export function PlanDetailFooter({
  commentInput,
  onOpenHistory,
  isHistoryOpen,
  onBack,
  onAction,
}: PlanDetailFooterProps) {
  return (
    <div
      // data-screen-footer：画面下部のアクションバーの目印（プルダウンの一覧をこの上端までに収める。UI/UX UX-219）
      data-screen-footer
      className="bg-white border-t border-gray-200 px-3 py-2 sticky bottom-0 z-10"
    >
      <div className="flex flex-wrap gap-3 justify-between">
        <div className="flex flex-wrap gap-3">
          <button
            className="btn-action-base btn-action-outline"
            onClick={onBack}
            aria-label="一覧へ戻る"
          >
            <ArrowLeft className="h-4 w-4" />
            一覧へ戻る
          </button>
          {/* コメント：入力欄と履歴の右ペインを開く（UI/UX UX-167） */}
          <FooterCommentButton
            hasDraft={commentInput.trim() !== ''}
            isOpen={isHistoryOpen}
            onClick={onOpenHistory}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-3">
          <button
            className="btn-action-base btn-action-red"
            aria-label="差戻し"
            onClick={() => onAction('reject')}
          >
            <Undo2 className="h-4 w-4" />
            差戻し
          </button>
          <button
            className="btn-action-base btn-action-green"
            aria-label="承認"
            onClick={() => onAction('approve')}
          >
            <Check className="h-4 w-4" />
            承認
          </button>
          <button
            className="btn-action-base btn-action-outline-blue"
            aria-label="取戻し"
            onClick={() => onAction('withdraw')}
          >
            <CornerUpLeft className="h-4 w-4" />
            取戻し
          </button>
          <button
            className="btn-action-base btn-action-green"
            aria-label="申請"
            onClick={() => onAction('apply')}
          >
            <Send className="h-4 w-4" />
            申請
          </button>
          <button
            className="btn-action-base btn-action-blue"
            aria-label="保存"
            onClick={() => onAction('save')}
          >
            <Save className="h-4 w-4" />
            保存
          </button>
        </div>
      </div>
    </div>
  );
}
