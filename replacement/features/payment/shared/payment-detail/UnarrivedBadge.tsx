// 未着の請求書がある支払回に出すオレンジの「未着」のバッジ（支払詳細の各画面で共通）。
// 未着が無いときは出さない（「未着請求書有／無」の別の表示は置かない）。
// 置き場所は、支払情報の見出しの「根拠資料」ボタンの中（EvidenceButton）と、支払回数のタブのステータスの右（PaymentRoundBar）と、
// 支払根拠資料ペインの見出しの横（EvidenceUploadPane。UX-240）。
// 色はオレンジ（警告の色。→ UI/UX分科会 20261210 追加回 決定事項1・2、
// Figma 支払詳細(追加口請求書有) #103・UI/UX UX-227・UX-233・UX-240）
export function UnarrivedBadge() {
  return (
    <span className="rounded-md bg-orange-100 px-1.5 text-xs font-bold whitespace-nowrap text-orange-700">
      未着
    </span>
  );
}
