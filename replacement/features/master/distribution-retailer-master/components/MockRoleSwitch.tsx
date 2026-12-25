// 商流販売店関連マスタ：モック確認用の権限切替（実装では画面操作権限マスタで判定する）。本文の 1 行目の右端に置く。
// page.tsx の行数を上限に収めるため、2026-11-29（範囲 A）に page.tsx から移した（見た目・動きは変えていない）

import { SingleCombobox } from '@/components/ui/single-combobox';
import { FORM_LABEL_CLASS } from '@/styles/commonStyles';

// 権限（モック）：参照＝全ユーザー、更新＝マスタ管理者。参照のみは更新系を非活性で表示する
export const MOCK_ROLES = ['maintainer', 'viewer'] as const;
export type MockRole = (typeof MOCK_ROLES)[number];
const ROLE_OPTIONS: { value: MockRole; label: string }[] = [
  { value: 'maintainer', label: 'マスタ管理者（更新可）' },
  { value: 'viewer', label: '参照のみ' },
];
/** 権限切替の入力欄の ID */
const ROLE_FIELD_ID = 'distribution-retailer-master-role';

interface MockRoleSwitchProps {
  role: MockRole;
  onChange: (role: MockRole) => void;
}

export function MockRoleSwitch({ role, onChange }: MockRoleSwitchProps) {
  return (
    <div className="flex shrink-0 items-center justify-end gap-2">
      <label
        htmlFor={ROLE_FIELD_ID}
        className={`${FORM_LABEL_CLASS} whitespace-nowrap`}
      >
        表示権限（モック）
      </label>
      <SingleCombobox
        id={ROLE_FIELD_ID}
        className="w-52"
        options={ROLE_OPTIONS}
        value={role}
        onChange={(v) => onChange(v as MockRole)}
        searchable={false}
      />
    </div>
  );
}
