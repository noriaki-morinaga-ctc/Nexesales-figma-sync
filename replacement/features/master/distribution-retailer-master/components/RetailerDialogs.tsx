// 商流販売店関連マスタ：画面の確認ダイアログ（削除・削除できない・影響のある保存・未保存の商品分類の破棄）。
// page.tsx の行数を上限に収めるため、2026-11-29（範囲 A）に page.tsx から移した（削除・削除できない・保存の確認の文は変えていない）。
// 確認の文の組み立て（saveConfirmLines・削除の計算）は範囲 B の持ち分で、ここは受け取って出すだけ

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { BUTTON_STYLES } from '@/styles/commonStyles';
import type { DistributionRetailer } from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import {
  ENTITY_LABEL,
  SCREEN_MESSAGES,
  inUseMessage,
} from '@/features/master/distribution-retailer-master/constants';
import { retailerKeyLabel } from '@/features/master/distribution-retailer-master/utils';

interface DeleteConfirmDialogProps {
  open: boolean;
  title: string;
  /** 本文の行（確認の文と、起きることの行） */
  lines: string[];
  onClose: () => void;
  onConfirm: () => void;
}

/** 削除の確認（業務キー＝一次店・三次店・販売店を出す）。実行ボタンは操作名 */
export function DeleteConfirmDialog({
  open,
  title,
  lines,
  onClose,
  onConfirm,
}: DeleteConfirmDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      title={title}
      description={
        <span className="whitespace-pre-line">{lines.join('\n')}</span>
      }
      confirmLabel="削除"
      confirmClassName={BUTTON_STYLES.delete}
      onConfirm={onConfirm}
    />
  );
}

interface InUseDialogProps {
  /** 削除しようとした、使われている商流販売店（無ければ閉じる） */
  target: DistributionRetailer | undefined;
  onClose: () => void;
}

/** 使われている商流販売店は削除できない（実行する操作の無い知らせ） */
export function InUseDialog({ target, onClose }: InUseDialogProps) {
  return (
    <ConfirmDialog
      open={target !== undefined}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      title={SCREEN_MESSAGES.inUseTitle}
      description={
        <span className="whitespace-pre-line">
          {target
            ? `${inUseMessage(`${ENTITY_LABEL}「${retailerKeyLabel(target)}」`)}\n${SCREEN_MESSAGES.inUseGuide}`
            : ''}
        </span>
      }
      confirmLabel="閉じる"
      acknowledgeOnly
      onConfirm={onClose}
    />
  );
}

interface SaveConfirmDialogProps {
  open: boolean;
  /** 操作名（登録／更新） */
  actionLabel: string;
  /** 起きることの要点（1 行ずつ） */
  lines: string[];
  onClose: () => void;
  onConfirm: () => void;
}

/** 計画単位の移動・取引制度区分の短縮・未設定になる期間などを伴う保存の確認（要点だけ。詳しい内容はペインの下部） */
export function SaveConfirmDialog({
  open,
  actionLabel,
  lines,
  onClose,
  onConfirm,
}: SaveConfirmDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      title={`${actionLabel}の確認`}
      description={
        <span className="whitespace-pre-line">
          {`${lines.join('\n')}\n${actionLabel}してよろしいですか？`}
        </span>
      }
      confirmLabel={actionLabel}
      onConfirm={onConfirm}
    />
  );
}

interface DiscardConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/**
 * 保存していない商品分類の変更の破棄の確認（計画単位ビューから「商流販売店一覧」へ切り替えるとき）。
 * 文言は右ペインの共通の破棄の確認と同じ
 */
export function DiscardConfirmDialog({
  open,
  onClose,
  onConfirm,
}: DiscardConfirmDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      title={SCREEN_MESSAGES.discardTitle}
      description={SCREEN_MESSAGES.discardDescription}
      confirmLabel="破棄"
      confirmClassName={BUTTON_STYLES.delete}
      onConfirm={onConfirm}
    />
  );
}
