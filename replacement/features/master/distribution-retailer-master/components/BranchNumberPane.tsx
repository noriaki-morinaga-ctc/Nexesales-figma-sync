// 商流販売店マスタ：枝番の登録・変更ペイン（右ペイン。一覧の「枝番」ボタンから開く）。
// ・登録済みの枝番を、枝番コード・枝番（名称）・使っている商流販売店の件数で一覧にする
// ・「枝番を追加」：枝番コードはシステムが採番し（001〜999 の 3 桁）、名称を入力する（初期値は次の記号。①〜㊿ の順で、
//   ㊿ まですべて使っているときは空）。名称は必須・重複不可・全角 20 文字まで。登録済みの枝番が 999 件のときは押せない
// ・名称は変えられる。コードは変えられない（計画単位のキーは枝番コードのため、名称を変えても計画単位は変わらない）
// ・削除は無い。参照だけの利用者も開けるが、追加・変更は非活性にする

import { useEffect, useState } from 'react';
import { Plus, SquarePen } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { RequiredBadge } from '@/components/ui/required-badge';
import { RightPane } from '@/components/ui/right-pane';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { FORM_LABEL_CLASS, TEXT_INPUT_CLASS } from '@/styles/commonStyles';
import type {
  BranchNumber,
  DistributionRetailer,
} from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import {
  BRANCH_NUMBER_MAX_COUNT,
  BRANCH_NUMBER_NAME_MAX_LENGTH,
} from '@/features/master/distribution-retailer-master/constants';
import {
  branchNumberUseCount,
  nextBranchNumberName,
  validateBranchNumberName,
} from '@/features/master/distribution-retailer-master/utils';

/** 入力欄の ID の頭 */
const PANE_ID_PREFIX = 'distribution-retailer-branch-number';
// 行の編集アイコン（活性＝青、非活性＝グレー）
const ROW_BUTTON_CLASS =
  'inline-flex items-center justify-center rounded p-1 text-brand-blue transition-colors hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:text-gray-400 disabled:hover:bg-transparent';

/** 入力中の枝番（code が空なら追加、あれば名称の変更） */
interface BranchNumberEdit {
  code: string;
  name: string;
  /** 入力を始めたときの名称（未保存の入力の判定に使う） */
  initialName: string;
}

interface BranchNumberPaneProps {
  open: boolean;
  branchNumbers: BranchNumber[];
  retailers: DistributionRetailer[];
  canEdit: boolean;
  onAdd: (name: string) => void;
  onRename: (code: string, name: string) => void;
  onClose: () => void;
}

export function BranchNumberPane({
  open,
  branchNumbers,
  retailers,
  canEdit,
  onAdd,
  onRename,
  onClose,
}: BranchNumberPaneProps) {
  const [edit, setEdit] = useState<BranchNumberEdit | null>(null);
  const [error, setError] = useState('');

  // 開き直したとき・参照のみの権限に切り替えたときは、入力中の内容を消す
  useEffect(() => {
    if (open || !canEdit) {
      setEdit(null);
      setError('');
    }
  }, [open, canEdit]);

  const handleAddStart = () => {
    const name = nextBranchNumberName(branchNumbers);
    setEdit({ code: '', name, initialName: name });
    setError('');
  };
  const handleRenameStart = (branch: BranchNumber) => {
    setEdit({ code: branch.code, name: branch.name, initialName: branch.name });
    setError('');
  };
  const handleCancel = () => {
    setEdit(null);
    setError('');
  };
  const handleSubmit = () => {
    if (!edit) return;
    const message = validateBranchNumberName(
      edit.name,
      branchNumbers,
      edit.code
    );
    if (message) {
      setError(message);
      return;
    }
    if (edit.code) onRename(edit.code, edit.name.trim());
    else onAdd(edit.name.trim());
    setEdit(null);
    setError('');
  };

  // 名称の入力欄（追加・変更で同じ。Enter で確定する）
  const renderNameInput = (id: string, ariaLabel?: string) => (
    <Input
      id={id}
      aria-label={ariaLabel}
      aria-required
      aria-invalid={error !== '' || undefined}
      value={edit?.name ?? ''}
      onChange={(e) => edit && setEdit({ ...edit, name: e.target.value })}
      onKeyDown={(e) => {
        if (e.key === 'Enter') handleSubmit();
      }}
      maxLength={BRANCH_NUMBER_NAME_MAX_LENGTH}
      placeholder={`全角${BRANCH_NUMBER_NAME_MAX_LENGTH}文字以内`}
      className={TEXT_INPUT_CLASS}
    />
  );

  // 確定・取り消しのボタン（〔キャンセル〕〔操作名〕の順）
  const renderEditButtons = (actionLabel: string) => (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        className="btn-action-base btn-action-outline"
        onClick={handleCancel}
      >
        キャンセル
      </button>
      <button
        type="button"
        className="btn-action-base btn-action-blue"
        onClick={handleSubmit}
      >
        {actionLabel}
      </button>
    </div>
  );

  const isAdding = edit !== null && edit.code === '';
  // 登録済みの枝番が上限（999 件）に達しているか
  const isAtMaxCount = branchNumbers.length >= BRANCH_NUMBER_MAX_COUNT;

  return (
    <RightPane
      open={open}
      onClose={onClose}
      title="枝番 登録・変更"
      initialWidth={36}
      dirty={edit !== null && edit.name !== edit.initialName}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <div>
            <button
              type="button"
              className="btn-toolbar-outline"
              disabled={!canEdit || edit !== null || isAtMaxCount}
              onClick={handleAddStart}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              枝番を追加
            </button>
          </div>
          {isAtMaxCount && (
            <p className="text-xs text-gray-500">
              枝番の件数が上限（{BRANCH_NUMBER_MAX_COUNT}
              件）に達しているため、枝番を追加できません。
            </p>
          )}
        </div>

        {isAdding && (
          <div
            className="flex flex-col gap-2 rounded-md border border-blue-200 bg-blue-50 p-3"
            data-branch-number-add
          >
            <div className="grid grid-cols-[max-content_minmax(0,1fr)] items-center gap-x-2 gap-y-2">
              <span className={`${FORM_LABEL_CLASS} whitespace-nowrap`}>
                枝番コード
              </span>
              <span className="text-sm text-gray-700">登録時に自動採番</span>
              <label
                htmlFor={`${PANE_ID_PREFIX}-new-name`}
                className={`${FORM_LABEL_CLASS} whitespace-nowrap`}
              >
                <RequiredBadge />
                枝番
              </label>
              {renderNameInput(`${PANE_ID_PREFIX}-new-name`)}
            </div>
            {error && (
              <p role="alert" className="text-xs text-red-600">
                {error}
              </p>
            )}
            {renderEditButtons('登録')}
          </div>
        )}

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>枝番コード</TableHead>
              <TableHead>枝番</TableHead>
              <TableHead className="text-right">
                使っている商流販売店の件数
              </TableHead>
              <TableHead>
                <span className="sr-only">操作</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {branchNumbers.map((branch) => {
              const isRenaming = edit !== null && edit.code === branch.code;
              return (
                <TableRow key={branch.code} data-branch-number={branch.code}>
                  <TableCell>{branch.code}</TableCell>
                  {/* 名称は全角 20 文字まで入るため、折り返して表の幅をペインに収める（件数・編集アイコンを隠さない） */}
                  <TableCell className="break-all whitespace-normal">
                    {isRenaming ? (
                      <div className="flex flex-col gap-1">
                        {renderNameInput(
                          `${PANE_ID_PREFIX}-name-${branch.code}`,
                          `枝番コード ${branch.code} の名称`
                        )}
                        {error && (
                          <p
                            role="alert"
                            className="text-xs whitespace-normal text-red-600"
                          >
                            {error}
                          </p>
                        )}
                      </div>
                    ) : (
                      branch.name
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    {branchNumberUseCount(retailers, branch.code)}件
                  </TableCell>
                  <TableCell>
                    {isRenaming ? (
                      renderEditButtons('更新')
                    ) : (
                      <div className="flex justify-end">
                        <button
                          type="button"
                          className={ROW_BUTTON_CLASS}
                          aria-label={`枝番 ${branch.name} の名称を変更`}
                          title="名称を変更"
                          disabled={!canEdit || edit !== null}
                          onClick={() => handleRenameStart(branch)}
                        >
                          <SquarePen className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </RightPane>
  );
}
