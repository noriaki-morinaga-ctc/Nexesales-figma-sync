// 商流販売店マスタ：登録・編集ペインの項目の部品（ラベルと入力欄の 1 行、表示だけの値、選択肢）。
// 項目の並び（EditPaneKeyFields・EditPaneOrgFields・EditPaneTermFields・EditPanePlanUnitFields）から使う

import type { ReactNode } from 'react';
import { RequiredBadge } from '@/components/ui/required-badge';
import type { SingleComboboxOption } from '@/components/ui/single-combobox';
import { FORM_LABEL_CLASS } from '@/styles/commonStyles';
import type { RetailerDraft } from '@/features/master/distribution-retailer-master/distributionRetailer.types';

/** 入力欄の ID の頭 */
const PANE_ID_PREFIX = 'distribution-retailer-form';
/** 入力欄の ID（項目のキーから作る） */
export const editPaneFieldId = (key: string): string =>
  `${PANE_ID_PREFIX}-${key}`;

// 項目の並び：ラベル列＝そのペインの最長ラベルの幅、値列＝残り（→ 05 右ペインのフォーム）
export const PANE_FORM_CLASS =
  'grid grid-cols-[max-content_minmax(0,1fr)] items-start gap-x-2 gap-y-3';
// ラベル（右寄せ・折り返さない・入力欄と同じ高さ）
const PANE_LABEL_CLASS = `${FORM_LABEL_CLASS} flex h-9.5 items-center justify-end whitespace-nowrap`;
// 入力欄の下の案内（自動で設定した値の知らせ・操作できない理由）
export const PANE_NOTE_CLASS = 'text-xs text-gray-500';

// 区分（2 つの値のどちらか）の選択肢。値は on／off で持つ
export const FLAG_ON = 'on';
export const FLAG_OFF = 'off';
export const flagOptions = (labels: {
  on: string;
  off: string;
}): SingleComboboxOption[] => [
  { value: FLAG_OFF, label: labels.off },
  { value: FLAG_ON, label: labels.on },
];

/** 項目の並びの部品が受け取る共通の値 */
export interface EditPaneSectionProps {
  isUpdate: boolean;
  draft: RetailerDraft;
  onChange: (patch: Partial<RetailerDraft>) => void;
}

interface PaneFieldProps {
  id: string;
  label: string;
  /** 必須の印を付ける */
  isRequired?: boolean;
  /** 表示だけの項目（入力欄が無いため label ではなく span で名前を付ける） */
  isDisplayOnly?: boolean;
  /** 入力欄の下の案内（自動で設定した値の知らせ・操作できない理由） */
  note?: ReactNode;
  children: ReactNode;
}

/** 項目の 1 行（ラベルと入力欄、入力欄の下の案内） */
export function PaneField({
  id,
  label,
  isRequired,
  isDisplayOnly,
  note,
  children,
}: PaneFieldProps) {
  return (
    <>
      {isDisplayOnly ? (
        <span id={`${id}-label`} className={PANE_LABEL_CLASS}>
          {label}
        </span>
      ) : (
        <label htmlFor={id} className={PANE_LABEL_CLASS}>
          {isRequired && <RequiredBadge />}
          {label}
        </label>
      )}
      <div className="flex min-w-0 flex-col gap-1">
        {children}
        {note && <p className={PANE_NOTE_CLASS}>{note}</p>}
      </div>
    </>
  );
}
