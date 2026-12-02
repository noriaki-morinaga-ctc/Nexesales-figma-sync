// 商流販売店マスタ：商流販売店の登録・編集ペイン（右ペイン。登録と編集は同じ部品を種類で切り替える）。
// 項目は区切りごとに部品へ分けた（EditPaneKeyFields・EditPaneOrgFields・EditPaneTermFields・EditPanePlanUnitFields）。
// ・業務キー（販売店・三次店・一次店）と二次店は、編集では変更不可。計画開始月は、編集では未来開始の商流販売店だけ変えられる
// ・チャネルはプライベートコード変換マスタで販売店ごとに持つ。手売り／自販機は入力させず、チャネルから判定して表示する
// ・入力できない項目は、入力欄を非活性にせず、値を出す表示欄にする（ReadOnlyValue）
// ・三次店企業・計画単位は入力から自動で決まる（表示だけ）
// ・取引制度区分は、既存の計画単位に入るときはその計画単位の値を表示するだけ。新しい計画単位になるときだけ選ぶ
// ・商品分類の入力は無い（登録・更新の後に計画単位ビューで設定する。「登録して計画単位ビューへ」「更新して計画単位ビューへ」で続けて設定できる）
// ・ペインの下部に「登録したときに起きること」（編集は「更新したときに起きること」）を、入力に応じてその場で出す
// ・画面の使い方を説明する固定の文（説明文）は置かない。出すのは、登録後に続けて登録できる旨の案内（型1 と同じ）、
//   自動で設定した値の知らせ、操作できない理由の案内（MSG-I-006 の言い方）だけ
// ・エラーはペインの上部にまとめて出す。未保存の入力の破棄の確認は RightPane（dirty）に任せる

import { ArrowRight, Save } from 'lucide-react';
import { MASTER_MESSAGES } from '@/constants/masterMessages';
import { RightPane } from '@/components/ui/right-pane';
import type {
  BranchNumber,
  DistributionRetailer,
  PrivateCodeChannels,
  RetailerDraft,
  RetailerPaneMode,
  SaveImpact,
} from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import { ENTITY_LABEL } from '@/features/master/distribution-retailer-master/constants';
import {
  isVendingDraft,
  privateCodeChannelOf,
} from '@/features/master/distribution-retailer-master/utilsRetailerDraft';
import { EditPaneKeyFields } from './EditPaneKeyFields';
import { EditPaneOrgFields } from './EditPaneOrgFields';
import { PANE_FORM_CLASS, PANE_NOTE_CLASS } from './EditPaneParts';
import {
  EditPaneImpact,
  EditPanePlanUnitFields,
} from './EditPanePlanUnitFields';
import { EditPaneTermFields } from './EditPaneTermFields';

interface EditPaneProps {
  open: boolean;
  mode: RetailerPaneMode;
  draft: RetailerDraft;
  /** 未保存の入力があるか（RightPane の破棄の確認に渡す） */
  dirty: boolean;
  errors: string[];
  /** 編集の対象（登録は undefined） */
  original?: DistributionRetailer;
  /** プライベートコード変換マスタのチャネル（販売店コード → チャネルコード） */
  privateCodeChannels: PrivateCodeChannels;
  branchNumbers: BranchNumber[];
  /** 保存したときに起きること（計画単位を判定できるだけの入力がそろうまでは null） */
  impact: SaveImpact | null;
  onChange: (patch: Partial<RetailerDraft>) => void;
  /** 登録・更新。isPlanUnitOpenedAfter：登録・更新した後に計画単位ビューを開く */
  onSubmit: (isPlanUnitOpenedAfter: boolean) => void;
  onClose: () => void;
}

export function EditPane({
  open,
  mode,
  draft,
  dirty,
  errors,
  original,
  privateCodeChannels,
  branchNumbers,
  impact,
  onChange,
  onSubmit,
  onClose,
}: EditPaneProps) {
  const isUpdate = mode === 'update';
  const actionLabel = isUpdate ? '更新' : '登録';
  const isVending = isVendingDraft(draft);
  // 登録で、販売店がプライベートコード変換マスタにあるときは、そのチャネルを自動で設定して入力不可にする
  const isChannelFromPrivateCode =
    !isUpdate &&
    draft.retailerCode !== '' &&
    privateCodeChannelOf({ privateCodeChannels }, draft.retailerCode) !== '';
  // 既存の計画単位に入る（移る）ときに、営業担当にその計画単位の営業担当を入れたことの知らせ
  const salesRepNote =
    impact?.hasPlanUnit &&
    !impact.isNewPlanUnit &&
    (!isUpdate || impact.isMoved) &&
    impact.planUnitSalesRepCode !== '' &&
    draft.salesRepCode === impact.planUnitSalesRepCode
      ? `計画単位 ${impact.targetPlanUnitCode} の営業担当を設定しました。`
      : '';
  const section = { isUpdate, draft, onChange };

  return (
    <RightPane
      open={open}
      onClose={onClose}
      title={`${ENTITY_LABEL} ${actionLabel}`}
      description={`${ENTITY_LABEL}マスタの${actionLabel}を行います`}
      initialWidth={40}
      dirty={dirty}
      footer={
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => onSubmit(true)}
            className="btn-action-base btn-action-outline-blue"
            // 自販機は計画単位を持たないため、計画単位ビューへは進めない
            disabled={isVending}
          >
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            {actionLabel}して計画単位ビューへ
          </button>
          <button
            type="button"
            onClick={() => onSubmit(false)}
            className="btn-action-base btn-action-blue"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {actionLabel}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {errors.length > 0 && (
          <div
            role="alert"
            className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700"
          >
            <p className="font-bold">{MASTER_MESSAGES['MSG-E-007']}</p>
            <ul className="mt-1 list-disc pl-5">
              {errors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </div>
        )}
        {!isUpdate && (
          <p className={PANE_NOTE_CLASS}>
            登録後は入力内容をクリアし、続けて登録できます。終了するときは右上の×で閉じてください。
          </p>
        )}

        <div className={PANE_FORM_CLASS}>
          <EditPaneKeyFields
            {...section}
            isChannelFromPrivateCode={isChannelFromPrivateCode}
          />
          <EditPaneOrgFields {...section} salesRepNote={salesRepNote} />
          <EditPaneTermFields
            {...section}
            original={original}
            branchNumbers={branchNumbers}
          />
          <EditPanePlanUnitFields {...section} impact={impact} />
        </div>

        <EditPaneImpact isUpdate={isUpdate} impact={impact} />

        {isUpdate && original && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-gray-200 pt-3 text-xs text-gray-600">
            <dt>作成者</dt>
            <dd>
              {original.createdBy} / {original.createdAt}
            </dd>
            <dt>最終更新者</dt>
            <dd>
              {original.updatedBy} / {original.updatedAt}
            </dd>
          </dl>
        )}
      </div>
    </RightPane>
  );
}
