// 詳細画面の基本情報カード（支払詳細は支払回ごとの支払情報カードも）を閉じている間だけ、
// 見出しの行に出す主な項目の要約（計画・実績・支払・請求の詳細画面で共通。UI/UX UX-066・UX-270 → 02 §10.3）。
// 例：対象年月 2026/07　販売店 DLR001:イオンリテール　三次店 …　一次店 …
// 出す項目は画面ごとに決まっている（02 §10.3 の表）。三次店・一次店が複数あるときは、代表の1件
//（開いているときに出ている組）だけを出し、件数・「…」・マウスを乗せたときの全件は出さない。
// 開いている間は本文に同じ項目が出るため、呼び出し側で閉じているときだけ CollapsibleCard の headerActions に渡す。
import type { ReactNode } from 'react';
import { valueOrEmpty } from '@/components/ui/empty-value';

export interface BasicInfoSummaryItem {
  label: string;
  value: ReactNode;
}

interface BasicInfoCollapsedSummaryProps {
  items: BasicInfoSummaryItem[];
}

export function BasicInfoCollapsedSummary({
  items,
}: BasicInfoCollapsedSummaryProps) {
  return (
    <dl className="flex items-center gap-4 text-sm whitespace-nowrap text-gray-700">
      {items.map((item) => (
        <div key={item.label} className="flex gap-1">
          <dt className="text-gray-500">{item.label}</dt>
          {/* 値が無いときはグレーの「-」（→ 05 値が空の項目） */}
          <dd>{valueOrEmpty(item.value)}</dd>
        </div>
      ))}
    </dl>
  );
}
