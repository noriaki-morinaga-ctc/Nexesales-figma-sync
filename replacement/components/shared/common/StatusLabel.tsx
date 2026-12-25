// ステータスの表示（アイコン＋文字）と、ステータスごとのアイコン・色（→ 01「ステータスアイコンの色」）。
// 一覧のステータス列と、詳細画面（支払詳細の支払情報・計画詳細の基本情報）で同じアイコン・色にするため、
// 定義をここに1か所で持つ（Figma 支払詳細(追加口請求書有) #100・UI/UX UX-180）。
// 一覧の列は StatusIconCellRenderer（components/grid）に statusConfig として渡す。
import type { LucideIcon } from 'lucide-react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle,
  CheckCircle2,
  Clock,
  Undo2,
} from 'lucide-react';

export interface StatusIconConfig {
  icon: LucideIcon;
  className: string;
}

// 支払・振替のステータス（未申請／支払無し／承認待ち／承認差戻し／検印待ち／検印差戻し／検印済）。
// 支払一覧・支払詳細で使う
export const PAYMENT_STATUS_ICONS: Record<string, StatusIconConfig> = {
  // 未申請は全画面でオレンジの「！」に統一する（UI/UX UX-012）
  未申請: { icon: AlertCircle, className: 'text-orange-500' },
  支払無し: { icon: Ban, className: 'text-gray-500' },
  承認待ち: { icon: Clock, className: 'text-blue-500' },
  // 差戻しは全画面で赤（未申請と見分ける。UI/UX UX-011）
  承認差戻し: { icon: Undo2, className: 'text-red-600' },
  検印待ち: { icon: Clock, className: 'text-blue-500' },
  検印差戻し: { icon: Undo2, className: 'text-red-600' },
  検印済: { icon: CheckCircle, className: 'text-green-600' },
};

// 販売計画のステータス。計画一覧・計画詳細で使う
export const PLAN_STATUS_ICONS: Record<string, StatusIconConfig> = {
  未申請: { icon: AlertCircle, className: 'text-orange-500' },
  承認待ち: { icon: Clock, className: 'text-blue-500' },
  // 差戻しは未申請（オレンジ）と見分けるため赤にする（UI/UX UX-011）
  差戻し: { icon: Undo2, className: 'text-red-600' },
  承認済み: { icon: CheckCircle, className: 'text-green-600' },
  確定: { icon: CheckCircle2, className: 'text-green-600' },
  未承認確定: { icon: AlertTriangle, className: 'text-yellow-600' },
};

interface StatusLabelProps {
  // ステータスの文言
  status: string;
  // ステータスごとのアイコン・色（PAYMENT_STATUS_ICONS・PLAN_STATUS_ICONS など）
  config: Record<string, StatusIconConfig>;
}

// ステータス（アイコン＋文字）。一覧のステータス列と同じ大きさ（h-5 w-5）・色のアイコンを文字の左に出す。
// 設定に無いステータスは文字だけを出す。アイコンは文字があるため装飾扱い（→ 06）
export function StatusLabel({ status, config }: StatusLabelProps) {
  const setting = config[status];
  if (!setting) {
    return <span className="text-sm text-gray-900">{status}</span>;
  }
  const Icon = setting.icon;
  return (
    <span className="inline-flex items-center gap-1 text-sm whitespace-nowrap text-gray-900">
      <Icon
        className={`h-5 w-5 shrink-0 ${setting.className}`}
        aria-hidden="true"
      />
      {status}
    </span>
  );
}
