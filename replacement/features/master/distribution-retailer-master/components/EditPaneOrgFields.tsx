// 商流販売店マスタ：登録・編集ペインの組織の項目（事業場・部署・末端組織・営業担当）。
// ・事業場 → 部署 → 末端組織は連動する（上を変えたら配下でなくなった下を消し、下を選んだら上を自動で入れる。連動は utils の applyDraftChange）
// ・保存するのは末端組織（第 6 階層）だけ。事業場・部署は絞り込みの入力（計画単位の判定には部署を使う）
// ・営業担当の候補は、選んだ部署（部署が未選択なら事業場）の配下の組織に所属する社員。末端組織では絞らない。
//   既存の計画単位に入る（移る）ときは、計画単位の営業担当を入れ、その旨を営業担当の下に出す

import { SingleCombobox } from '@/components/ui/single-combobox';
import { toComboOptions } from '@/features/master/shared';
import {
  OFFICE_OPTIONS,
  SALES_REP_OPTIONS,
  salesRepOptionsOf,
} from '@/features/master/distribution-retailer-master/masterOptions';
import {
  departmentOptionsOf,
  terminalOrgOptionsOf,
} from '@/features/master/distribution-retailer-master/utilsRetailerDraft';
import {
  CHOICE_PLACEHOLDER,
  type EditPaneSectionProps,
  PaneField,
  editPaneFieldId,
} from './EditPaneParts';

const OFFICE_COMBO_OPTIONS = toComboOptions(OFFICE_OPTIONS);

interface EditPaneOrgFieldsProps extends EditPaneSectionProps {
  /** 営業担当の下に出す、計画単位の営業担当を入れたことの知らせ（無ければ空） */
  salesRepNote: string;
}

export function EditPaneOrgFields({
  draft,
  onChange,
  salesRepNote,
}: EditPaneOrgFieldsProps) {
  // 営業担当の候補（部署・事業場で絞る）。いまの値が候補の外のとき（移行データで部署の外の社員が担当のとき）は候補に足して出す
  const salesRepOptions = salesRepOptionsOf(
    draft.officeCode,
    draft.departmentCode
  );
  const current = SALES_REP_OPTIONS.find((o) => o.code === draft.salesRepCode);
  const salesRepComboOptions = toComboOptions(
    current && !salesRepOptions.some((o) => o.code === current.code)
      ? [...salesRepOptions, current]
      : salesRepOptions
  );
  return (
    <>
      <PaneField id={editPaneFieldId('office')} label="事業場" isRequired>
        <SingleCombobox
          id={editPaneFieldId('office')}
          ariaRequired
          options={OFFICE_COMBO_OPTIONS}
          value={draft.officeCode}
          onChange={(v) => onChange({ officeCode: v })}
          placeholder={CHOICE_PLACEHOLDER}
        />
      </PaneField>

      <PaneField id={editPaneFieldId('department')} label="部署" isRequired>
        <SingleCombobox
          id={editPaneFieldId('department')}
          ariaRequired
          options={toComboOptions(departmentOptionsOf(draft.officeCode))}
          value={draft.departmentCode}
          onChange={(v) => onChange({ departmentCode: v })}
          placeholder={CHOICE_PLACEHOLDER}
        />
      </PaneField>

      <PaneField
        id={editPaneFieldId('terminal-org')}
        label="末端組織"
        isRequired
      >
        <SingleCombobox
          id={editPaneFieldId('terminal-org')}
          ariaRequired
          options={toComboOptions(terminalOrgOptionsOf(draft.departmentCode))}
          value={draft.terminalOrgCode}
          onChange={(v) => onChange({ terminalOrgCode: v })}
          placeholder={CHOICE_PLACEHOLDER}
        />
      </PaneField>

      <PaneField
        id={editPaneFieldId('sales-rep')}
        label="営業担当"
        isRequired
        note={salesRepNote || undefined}
      >
        <SingleCombobox
          id={editPaneFieldId('sales-rep')}
          ariaRequired
          options={salesRepComboOptions}
          value={draft.salesRepCode}
          onChange={(v) => onChange({ salesRepCode: v })}
          placeholder={CHOICE_PLACEHOLDER}
        />
      </PaneField>
    </>
  );
}
