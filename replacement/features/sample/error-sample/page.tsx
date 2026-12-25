// エラー表示の見本。画面設計標準「エラーチェック」の表示を、場面のボタンで出して確かめる開発用の画面。
// 文言と動きはアーキ用リポジトリ（nextsales-frontend）の見本ページ /dev-sample/error に合わせる。
// メニューには出さない。見るときは src/app/App.tsx の currentPage の初期値を 'error-sample' に書き換える。
import { useRef, useState } from 'react';
import { Save } from 'lucide-react';
import { toast } from 'sonner';

import { GuideTooltip } from '@/components/shared/common/GuideTooltip';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input } from '@/components/ui/input';
import { NumericInput } from '@/components/ui/numeric-input';
import { ScreenTitle } from '@/components/ui/screen-title';
import {
  useAppNavigation,
  useRouteParams,
} from '@/components/ui/use-app-navigation';
import {
  COLLECTION_CONFLICT_MESSAGES,
  CONFLICT_GRID_ERRORS,
  CONFLICT_ROW_NAME,
  CONFLICT_ROW_NO,
  INITIAL_BUDGET,
  INITIAL_PLAN_NAME,
  INITIAL_ROWS,
  LATEST_ROW,
  LIST_GRID_ERRORS,
  LIST_MESSAGES,
  PANE_MESSAGES,
  TOAST_MESSAGES,
  TOO_LONG_BUDGET,
  TOP_GRID_ERRORS,
  TOP_MESSAGES,
} from '@/mocks/sample/error-sample';
import {
  BUTTON_STYLES,
  GRID_CARD_BODY_CLASS,
  TEXT_INPUT_CLASS,
} from '@/styles/commonStyles';
import {
  ErrorBanner,
  FetchError,
  FieldWithError,
  ForbiddenDialog,
  NotFoundPage,
} from './components/ErrorDisplays';
import { ErrorSampleGrid } from './components/ErrorSampleGrid';
import { ErrorSamplePane, type PaneMode } from './components/ErrorSamplePane';
import {
  budgetError,
  clearCellError,
  errorWhileTyping,
  hasEmptyQty,
  NO_GRID_ERRORS,
  planNameError,
  replaceRow,
  type ErrorSampleRow,
  type GridErrors,
} from './utils';

const PLAN_NAME_MAX = 50;
const PLAN_NAME_ID = 'error-sample-plan-name';
const BUDGET_ID = 'error-sample-budget';
const CARD_BODY_CLASS = 'px-4 py-3';

// エラーのトースト：成功（4 秒）より 1 秒長く出す
const ERROR_TOAST_MS = 5000;
const showErrorToast = (message: string) =>
  toast.error(message, { duration: ERROR_TOAST_MS });
// × を押すまで消えないトースト：入力を直しても解決しないエラー（システムエラー・操作のあとに分かった権限なし）
const showStickyErrorToast = (message: string) =>
  toast.error(message, { duration: Infinity, closeButton: true });

interface SceneButtonsProps {
  scenes: readonly { label: string; onClick: () => void }[];
}

// 場面を出すボタンの並び
function SceneButtons({ scenes }: SceneButtonsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {scenes.map((scene) => (
        <button
          key={scene.label}
          type="button"
          className="btn-toolbar-outline"
          onClick={scene.onClick}
        >
          {scene.label}
        </button>
      ))}
    </div>
  );
}

// 画面を開けないときの場面。遷移のパラメータで切り替え、ブラウザの「戻る」で見本へ戻れるようにする
function UnopenableScenes() {
  const navigate = useAppNavigation();
  return (
    <SceneButtons
      scenes={[
        {
          label: 'ページが無い（エラーページ）',
          onClick: () => navigate('error-sample', { view: 'not-found' }),
        },
        {
          label: '権限なし（エラーダイアログ）',
          onClick: () => navigate('error-sample', { view: 'forbidden' }),
        },
      ]}
    />
  );
}

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// 更新競合（シングル画面）のエラーダイアログ。保存は全体を中止し、競合した明細を示す
function ConflictDialog({ open, onOpenChange }: DialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      acknowledgeOnly
      title="保存できませんでした"
      description={
        <>
          ほかの利用者が先に更新した明細があるため、保存を中止しました。
          <span className="my-2 block">
            ・明細 No {CONFLICT_ROW_NO}（{CONFLICT_ROW_NAME}）
          </span>
          画面を再読込して、最新の内容を確認してください。
        </>
      }
      confirmLabel="閉じる"
      onConfirm={() => onOpenChange(false)}
    />
  );
}

// 確認ダイアログの中の失敗。実行に失敗したらダイアログを閉じず、中にエラーを出す
function DeleteFailureDialog({ open, onOpenChange }: DialogProps) {
  const [hasFailed, setHasFailed] = useState(false);
  // 実行ボタンを押すとダイアログは自分で閉じようとするため、失敗した直後の 1 回だけ閉じるのを止める
  const shouldKeepOpenRef = useRef(false);
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next && shouldKeepOpenRef.current) {
          shouldKeepOpenRef.current = false;
          return;
        }
        setHasFailed(false);
        onOpenChange(next);
      }}
      title="明細 No 3 を削除しますか？"
      description={
        <>
          削除した明細は、元に戻せません。
          {hasFailed && (
            <span role="alert" className="mt-2 block text-red-600">
              削除できませんでした。しばらくしてから、もう一度お試しください。
            </span>
          )}
        </>
      }
      confirmLabel="削除"
      confirmClassName={BUTTON_STYLES.delete}
      onConfirm={() => {
        shouldKeepOpenRef.current = true;
        setHasFailed(true);
      }}
    />
  );
}

function ErrorSampleScreen() {
  const [planName, setPlanName] = useState(INITIAL_PLAN_NAME);
  const [budget, setBudget] = useState(INITIAL_BUDGET);
  const [rows, setRows] = useState<readonly ErrorSampleRow[]>(INITIAL_ROWS);
  const [isDirty, setIsDirty] = useState(false);
  // 入力欄の下に出している入力チェックエラー。フォーカスを外したときと保存を押したときに調べる
  const [planNameMessage, setPlanNameMessage] = useState<string | null>(null);
  const [budgetMessage, setBudgetMessage] = useState<string | null>(null);
  // サーバーのエラー（画面上部・一覧の上部・右ペイン・一覧のセルと行）
  const [topMessages, setTopMessages] = useState<readonly string[]>([]);
  const [listMessages, setListMessages] = useState<readonly string[]>([]);
  const [paneMessages, setPaneMessages] = useState<readonly string[]>([]);
  const [gridErrors, setGridErrors] = useState<GridErrors>(NO_GRID_ERRORS);
  // 表の作り直しの番号。最初の状態に戻す・保存・最新の値への差し替えで増やし、変更したセルの黄色を消す
  const [gridVersion, setGridVersion] = useState(0);
  const [hasFetchFailed, setHasFetchFailed] = useState(false);
  const [paneMode, setPaneMode] = useState<PaneMode | null>(null);
  const [isConflictOpen, setIsConflictOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  // 保存は、変更があり、入力欄に入力チェックエラーが無いときだけ押せる。
  // 一覧の必須の空欄は、保存を押したときにトーストで知らせる
  const canSave = isDirty && planNameMessage === null && budgetMessage === null;

  const clearServerErrors = () => {
    setTopMessages([]);
    setListMessages([]);
    setPaneMessages([]);
    setGridErrors(NO_GRID_ERRORS);
  };

  const openPane = (mode: PaneMode, messages: readonly string[]) => {
    setPaneMode(mode);
    setPaneMessages(messages);
  };
  const handlePaneClose = () => {
    setPaneMode(null);
    setPaneMessages([]);
  };

  const handleReset = () => {
    setPlanName(INITIAL_PLAN_NAME);
    setBudget(INITIAL_BUDGET);
    setRows(INITIAL_ROWS);
    setGridVersion((version) => version + 1);
    setIsDirty(false);
    setPlanNameMessage(null);
    setBudgetMessage(null);
    clearServerErrors();
    setHasFetchFailed(false);
    handlePaneClose();
    toast.dismiss();
  };

  // 入力欄はエラーになる値を入れてフォーカスを外したあとの状態、一覧のセルは必須の空欄にする
  const handleInputErrorScene = () => {
    setPlanName('');
    setBudget(TOO_LONG_BUDGET);
    setPlanNameMessage(planNameError(''));
    setBudgetMessage(budgetError(TOO_LONG_BUDGET));
    setRows((prev) => replaceRow(prev, CONFLICT_ROW_NO, { qty: null }));
    setIsDirty(true);
  };

  const handleTopErrorScene = () => {
    setTopMessages(TOP_MESSAGES);
    setGridErrors(TOP_GRID_ERRORS);
    showErrorToast(TOAST_MESSAGES.saveFailed);
  };
  const handleListErrorScene = () => {
    setListMessages(LIST_MESSAGES);
    setGridErrors(LIST_GRID_ERRORS);
    showErrorToast(TOAST_MESSAGES.deleteFailed);
  };
  const handlePaneErrorScene = () => {
    openPane('server', PANE_MESSAGES);
    showErrorToast(TOAST_MESSAGES.saveFailed);
  };

  // 更新競合（コレクション画面）：保存せず、その行だけ最新の値に差し替える
  const handleCollectionConflictScene = () => {
    setRows((prev) => replaceRow(prev, CONFLICT_ROW_NO, LATEST_ROW));
    setGridVersion((version) => version + 1);
    setListMessages(COLLECTION_CONFLICT_MESSAGES);
    setGridErrors(CONFLICT_GRID_ERRORS);
    showErrorToast(TOAST_MESSAGES.saveFailed);
  };

  const handleQtyChange = (no: number, qty: number | null) => {
    setRows((prev) => replaceRow(prev, no, { qty }));
    setGridErrors((prev) => clearCellError(prev, no, 'qty'));
    setIsDirty(true);
  };

  const handleQtyReject = (message: string) => {
    showErrorToast(message);
  };

  const handleSave = () => {
    const planNameChecked = planNameError(planName);
    const budgetChecked = budgetError(budget);
    setPlanNameMessage(planNameChecked);
    setBudgetMessage(budgetChecked);
    if (planNameChecked !== null || budgetChecked !== null) return;
    if (hasEmptyQty(rows)) {
      showErrorToast(TOAST_MESSAGES.emptyQty);
      return;
    }
    // 前の保存で出たサーバーのエラーは、次に保存したときに消す
    clearServerErrors();
    setGridVersion((version) => version + 1);
    setIsDirty(false);
    toast.success('保存しました。（見本）');
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden">
      <ScreenTitle title="エラー表示の見本" />
      <div className="flex-1 overflow-auto">
        <div className="min-w-300 px-3 pt-3 pb-2">
          {topMessages.length > 0 && (
            <ErrorBanner
              messages={topMessages}
              onClose={() => setTopMessages([])}
            />
          )}

          <CollapsibleCard title="場面">
            <div className={`${CARD_BODY_CLASS} flex flex-col gap-2.5`}>
              <SceneButtons
                scenes={[
                  {
                    label: '入力チェックエラー',
                    onClick: handleInputErrorScene,
                  },
                  {
                    label: '入力チェックエラー（右ペイン）',
                    onClick: () => openPane('input', []),
                  },
                  {
                    label: 'サーバーのチェックエラー（画面上部）',
                    onClick: handleTopErrorScene,
                  },
                  {
                    label: 'サーバーのチェックエラー（一覧の上部）',
                    onClick: handleListErrorScene,
                  },
                  {
                    label: 'サーバーのチェックエラー（右ペイン）',
                    onClick: handlePaneErrorScene,
                  },
                ]}
              />
              <SceneButtons
                scenes={[
                  {
                    label: '更新競合（シングル画面）',
                    onClick: () => setIsConflictOpen(true),
                  },
                  {
                    label: '更新競合（コレクション画面）',
                    onClick: handleCollectionConflictScene,
                  },
                  {
                    label: '取得の失敗',
                    onClick: () => setHasFetchFailed(true),
                  },
                  {
                    label: '確認ダイアログの中の失敗',
                    onClick: () => setIsDeleteOpen(true),
                  },
                  {
                    label: 'エクスポートの失敗',
                    onClick: () => showErrorToast(TOAST_MESSAGES.exportFailed),
                  },
                  {
                    label: 'システムエラー',
                    onClick: () =>
                      showStickyErrorToast(TOAST_MESSAGES.systemError),
                  },
                  {
                    label: '権限なし',
                    onClick: () =>
                      showStickyErrorToast(TOAST_MESSAGES.forbidden),
                  },
                ]}
              />
              <UnopenableScenes />
            </div>
          </CollapsibleCard>

          <CollapsibleCard title="計画">
            <div
              className={`${CARD_BODY_CLASS} grid grid-cols-3 items-start gap-x-5 gap-y-2.5`}
            >
              <FieldWithError
                id={PLAN_NAME_ID}
                label="計画名"
                required
                error={planNameMessage}
              >
                <Input
                  id={PLAN_NAME_ID}
                  value={planName}
                  maxLength={PLAN_NAME_MAX}
                  onChange={(e) => {
                    const { value } = e.target;
                    setPlanName(value);
                    setPlanNameMessage((shown) =>
                      errorWhileTyping(shown, planNameError(value))
                    );
                    setIsDirty(true);
                  }}
                  onBlur={(e) =>
                    setPlanNameMessage(planNameError(e.target.value))
                  }
                  aria-required="true"
                  aria-invalid={planNameMessage !== null}
                  aria-describedby={
                    planNameMessage === null
                      ? undefined
                      : `${PLAN_NAME_ID}-error`
                  }
                  className={TEXT_INPUT_CLASS}
                />
              </FieldWithError>
              <FieldWithError
                id={BUDGET_ID}
                label="予算額"
                error={budgetMessage}
              >
                <NumericInput
                  id={BUDGET_ID}
                  value={budget}
                  onChange={(e) => {
                    const { value } = e.target;
                    setBudget(value);
                    setBudgetMessage((shown) =>
                      errorWhileTyping(shown, budgetError(value))
                    );
                    setIsDirty(true);
                  }}
                  onBlur={(e) => setBudgetMessage(budgetError(e.target.value))}
                  aria-invalid={budgetMessage !== null}
                  aria-describedby={
                    budgetMessage === null ? undefined : `${BUDGET_ID}-error`
                  }
                  className={`${TEXT_INPUT_CLASS} text-right`}
                />
              </FieldWithError>
            </div>
          </CollapsibleCard>

          <CollapsibleCard
            title="明細"
            titleActions={
              <GuideTooltip text="数量のセルに 0 や 1000、1.5 を入れて確定すると、元の値に戻してトーストを出します。空にして保存すると、未入力のトーストを出します。" />
            }
          >
            <div className={GRID_CARD_BODY_CLASS}>
              {listMessages.length > 0 && (
                <ErrorBanner
                  messages={listMessages}
                  onClose={() => setListMessages([])}
                />
              )}
              {hasFetchFailed ? (
                <FetchError onRetry={() => setHasFetchFailed(false)} />
              ) : (
                <ErrorSampleGrid
                  key={gridVersion}
                  rows={rows}
                  errors={gridErrors}
                  onQtyChange={handleQtyChange}
                  onQtyReject={handleQtyReject}
                />
              )}
            </div>
          </CollapsibleCard>
        </div>
      </div>

      <div
        data-screen-footer
        className="sticky bottom-0 z-10 min-w-300 border-t border-gray-200 bg-white px-3 py-2"
      >
        <div className="flex flex-wrap justify-between gap-3">
          <button
            type="button"
            className="btn-action-base btn-action-outline"
            onClick={handleReset}
          >
            最初の状態に戻す
          </button>
          <button
            type="button"
            className="btn-action-base btn-action-blue"
            disabled={!canSave}
            onClick={handleSave}
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            保存
          </button>
        </div>
      </div>

      <ConflictDialog open={isConflictOpen} onOpenChange={setIsConflictOpen} />
      <DeleteFailureDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen} />
      {paneMode !== null && (
        <ErrorSamplePane
          key={paneMode}
          mode={paneMode}
          messages={paneMessages}
          onMessagesClose={() => setPaneMessages([])}
          onClose={handlePaneClose}
        />
      )}
    </div>
  );
}

export default function ErrorSample() {
  const { view } = useRouteParams();
  if (view === 'not-found') return <NotFoundPage />;
  if (view === 'forbidden') return <ForbiddenDialog />;
  return <ErrorSampleScreen />;
}
