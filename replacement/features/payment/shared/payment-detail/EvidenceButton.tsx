import { FileText } from 'lucide-react';

interface EvidenceButtonProps {
  // 押したとき（支払根拠資料のペインを開く）
  onClick?: () => void;
  // 未着の請求書があるか。あるときだけボタンの中に「未着」のバッジを出す
  hasUnarrivedInvoice?: boolean;
  // 並びの間隔など、置き場所に合わせて足すクラス
  className?: string;
}

// 支払根拠資料を開くボタン（支払詳細の支払情報・振替詳細の振替明細の見出しに置く）。
// 文言は「根拠資料」。未着の請求書があるときだけ、ボタンの中にオレンジの「未着」のバッジを出し、
// 未着が無いときはバッジを出さない（「未着請求書有／無」の別の表示は置かない）。
// Figma 支払詳細(追加口請求書有) #103・UI/UX UX-227（→ 02 コンポーネント一覧 EvidenceButton）
export function EvidenceButton({
  onClick,
  hasUnarrivedInvoice = false,
  className = '',
}: EvidenceButtonProps) {
  return (
    <button
      type="button"
      className={`btn-toolbar-outline ${className}`}
      onClick={() => onClick?.()}
      aria-label={hasUnarrivedInvoice ? '根拠資料（未着あり）' : '根拠資料'}
    >
      <FileText className="h-4 w-4" aria-hidden="true" />
      根拠資料
      {hasUnarrivedInvoice && (
        // 未着のバッジ（支払根拠資料ペインの「未着」の印と同じ色）
        <span className="rounded-md bg-orange-100 px-1.5 text-xs font-bold text-orange-700">
          未着
        </span>
      )}
    </button>
  );
}
