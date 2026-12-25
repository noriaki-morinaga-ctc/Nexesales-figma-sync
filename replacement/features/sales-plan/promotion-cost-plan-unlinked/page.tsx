// 販売計画表(商流紐づけなし)
// 販売計画(詳細)タブは廃止し、拡売費計画のみをカードで表示する。
// サブコンポーネント（検索・拡売費・参照）とモックデータは本画面専用
// （PromotionCostPlanUnlinked* / mockData）として保持し、
// 卸(NET固定)系モジュール（PlanDetailNetFixed* ／ src/mocks/sales-plan/plan-detail-net-fixed）には依存しない。
// ※拡売費グリッド本体は共通の NonProductExpensePane を利用する。
import { useState, useRef, useEffect } from 'react';
import { toast } from 'sonner';
import {
  Save,
  Send,
  Check,
  Undo2,
  CornerUpLeft,
  ArrowLeft,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { leaveWithDiscardConfirm } from '@/components/shared/common/footerOperation';
import { usePlanTargetMonthGuard } from '@/features/sales-plan/shared/plan-detail/usePlanTargetMonthGuard';
import { CURRENT_USER_NAME } from '@/mocks/common/planBasicInfo';
import { addMonths } from '@/utils/common/yearMonth';
import { SearchPane } from './components/SearchPane';
import {
  NonProductExpensePane,
  type NonProductExpenseData,
  type NonProductExpenseGridHandle,
} from './components/NonProductExpensePane';
import { RightPane } from '@/components/ui/right-pane';
import { CommentHistoryPane } from '@/components/shared/common/CommentHistoryPane';
import { usePlanCommentLog } from '@/features/sales-plan/shared/plan-detail/usePlanCommentLog';
import { Label } from '@/components/ui/label';
import { RequiredBadge } from '@/components/ui/required-badge';
import { ExpenseBlockFields } from '@/features/sales-plan/shared/common/ExpenseBlockFields';
import { OnlyNewProductToggle } from '@/features/sales-plan/shared/common/OnlyNewProductToggle';
import { BottomPane } from '@/components/ui/bottom-pane';
import { ReferenceTable } from './components/ReferenceTable';
import { SingleCombobox } from '@/components/ui/single-combobox';
import { COMMENT_HISTORY_DATA } from '@/mocks/sales-plan/promotion-cost-plan-unlinked';
import { EMPTY_EXPENSE_FORM } from '@/constants/nonProductExpenseForm';
import type { ExpenseFormValues } from '@/types/nonProductExpense';
import { DEFAULT_META_BRAND } from '@/constants/nonProductExpenseForm';
import {
  expenseMissingFields,
  toExpenseForm,
  fromExpenseForm,
} from '@/utils/common/nonProductExpenseForm';
import { hasSummaryProduct } from '@/utils/sales-plan/plan-detail/nonProductExpenseRow';
import { productCodeFromValue } from '@/utils/common/comboFieldOptions';
import { expenseSummaryProductOptionCode } from '@/utils/common/summaryProductSearch';
import {
  META_BRAND_MASTER,
  EXPENSE_SUMMARY_PRODUCT_OPTIONS,
} from '@/constants/productMasters';
import { ScreenTitle } from '@/components/ui/screen-title';
import {
  PlanReferencePeriodField,
  usePlanReferencePeriod,
} from '@/features/sales-plan/shared/plan-detail/PlanReferenceTable';
import { FooterCommentButton } from '@/components/shared/common/FooterCommentButton';
import { useBackToList } from '@/components/ui/use-list-search';

// 未入力の必須項目名を列挙してトースト文言にする。
const requiredMsg = (fields: string[]): string =>
  `${fields.join('・')}を入力してください。`;
// 拡売費フォームのヘルパー（expenseMissingFields・toExpenseForm・fromExpenseForm）は
// 共通モジュール utils/common/nonProductExpenseForm に集約（単一ソース）。

export default function PromotionCostPlanUnlinked() {
  // 画面の切り替え（→ ui/use-app-navigation）
  // 一覧へ戻る（一覧は前回の検索条件で開く → ui/use-list-search。UI/UX分科会 第4回 決定9）
  const backToList = useBackToList();
  // フッターのコメント入力（差戻し理由など）
  const [commentInput, setCommentInput] = useState('');
  // 今回入力したコメントは、フッターの操作で操作名とその後のステータスを付けて履歴に入れる（UX-238）
  // 押した後の確認・トースト・遷移は ASD「フッター動線の整理」の計画の表のとおり（申請・承認・差戻しの後は計画一覧へ。第4回 決定7）
  const { log: commentLog, runAction } = usePlanCommentLog({
    userName: CURRENT_USER_NAME,
    items: COMMENT_HISTORY_DATA,
    commentInput,
    setCommentInput,
    onToList: () => backToList('plan-list'),
  });
  const [isCommentHistoryPaneShown, setIsCommentHistoryPaneShown] =
    useState(false);
  // 拡売費グリッドへの行操作ハンドル（追加/コピー/編集/削除を反映）
  const expenseGridRef = useRef<NonProductExpenseGridHandle>(null);

  // 拡売費追加・編集・コピーフォーム
  const [addExpenseForm, setAddExpenseForm] =
    useState<ExpenseFormValues>(EMPTY_EXPENSE_FORM);
  const [isAddExpenseSubmitted, setIsAddExpenseSubmitted] = useState(false);
  // 拡売費 各ペインの「新商品のみ表示」絞り込み状態
  const [isAddExpenseOnlyNew, setIsAddExpenseOnlyNew] = useState(false);

  // 拡売費系右ペインの状態管理
  const [isAddExpensePaneShown, setIsAddExpensePaneShown] = useState(false);
  const [pendingCopyExpenseRow, setPendingCopyExpenseRow] =
    useState<NonProductExpenseData | null>(null);

  // 対象年月（基本情報の検索条件）。コピー元の下ペインの対象期間と共有する。
  // 切替は、何か入力していれば確認してから行う。入力の有無は activity（画面の本文を囲む要素で見張る）
  //（UI/UX分科会 第2回 決定5 → usePlanTargetMonthGuard）
  const { targetYearMonth, handleTargetYearMonthChange, activity } =
    usePlanTargetMonthGuard();
  // 計画引用の対象年月（下ペインの見出しの行で選ぶ）
  const [referencePeriod, setReferencePeriod] =
    usePlanReferencePeriod(targetYearMonth);

  // 拡売費「参照用」下ペインの状態管理
  const [isReferencePaneShown, setIsReferencePaneShown] = useState(false);
  // 参照表のコピーボタンで取り込む行（拡売費計画の最下行へ入れる）
  const [pendingReferenceCopyRows, setPendingReferenceCopyRows] = useState<
    NonProductExpenseData[] | null
  >(null);

  // コピー元ペインを展開したら、拡売費計画（コピー先）の表の見出しが画面内スクロール領域の
  // 先頭（ヘッダーメニュー直下）へ来るようスクロールする。scrollIntoView は main/ドキュメント
  // まで動かして sticky ヘッダーの表示を乱すため使わず、最も近いスクロール可能な祖先だけを動かす。
  useEffect(() => {
    if (!isReferencePaneShown) return;
    const id = window.setTimeout(() => {
      const el = document.querySelector<HTMLElement>('.expense-plan-grid');
      if (!el) return;
      let scroller: HTMLElement | null = el.parentElement;
      while (scroller) {
        const overflowY = window.getComputedStyle(scroller).overflowY;
        if (
          (overflowY === 'auto' || overflowY === 'scroll') &&
          scroller.scrollHeight > scroller.clientHeight
        ) {
          break;
        }
        scroller = scroller.parentElement;
      }
      if (!scroller) return;
      const delta =
        el.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      scroller.scrollBy({ top: delta, behavior: 'smooth' });
    }, 350);
    return () => window.clearTimeout(id);
  }, [isReferencePaneShown]);

  // すべての右ペインを閉じるヘルパー関数
  const closeAllRightPanes = () => {
    setIsCommentHistoryPaneShown(false);
    setIsAddExpensePaneShown(false);
    setIsReferencePaneShown(false);
  };

  // ペイン元のボタン/リンクを押下するたびに開閉を切り替えるヘルパー
  // 既に開いている場合は全ペインを閉じ、閉じている場合は対象ペインのみ開く
  const togglePane = (isOpen: boolean, openFn: () => void) => {
    closeAllRightPanes();
    if (!isOpen) openFn();
  };

  // 拡売費追加ペインを開く
  const handleOpenAddExpense = () => {
    const isOpen = isAddExpensePaneShown;
    closeAllRightPanes();
    if (isOpen) return;
    // メタブランドの初期値は空欄（課題0946：商流販売店に紐づかない計画は空欄）
    setAddExpenseForm({ ...EMPTY_EXPENSE_FORM });
    setIsAddExpenseSubmitted(false);
    setIsAddExpenseOnlyNew(false);
    setIsAddExpensePaneShown(true);
  };

  // 拡売費追加ペインの追加実行。
  // 追加後もペインは閉じず、フォームを初期化して続けて登録できる。不要になったら×で閉じる
  // （→ 9/24 第25回 共通 決定事項4：連続追加ボタンは廃止）。
  const handleAddExpenseSubmit = () => {
    setIsAddExpenseSubmitted(true);
    const missing = expenseMissingFields(addExpenseForm, {
      metaBrandRequired: true,
    });
    if (missing.length) {
      toast.error(requiredMsg(missing));
      return;
    }
    // 最下行に追加（→ 02 §8「行の追加位置」・UX-112）
    expenseGridRef.current?.addRow(
      fromExpenseForm(addExpenseForm, CURRENT_USER_NAME)
    );
    setAddExpenseForm({ ...EMPTY_EXPENSE_FORM });
    setIsAddExpenseSubmitted(false);
    toast.success('拡売費を追加しました。');
  };

  // 拡売費コピー：ペインを開かず、拡売費計画グリッドのコピー元の行のすぐ下へ直接行を複製する。
  // 前年実績は引き継がず（削除可）、作成者はログインユーザーになる（fromExpenseForm）。
  const handleCopyExpenseRow = (data: NonProductExpenseData) => {
    // コピー元の行（data.no）のすぐ下に入れる（→ 02 §8「行の追加位置」・UX-112）
    expenseGridRef.current?.addRow(
      {
        ...fromExpenseForm(toExpenseForm(data), CURRENT_USER_NAME),
        _copySource: 'detail',
      },
      data.no
    );
    toast.success('拡売費計画へコピーしました。');
  };

  // 拡売費を削除する（確認は出さず、削除したことをトーストで知らせる → 02 §5）
  const handleDeleteExpense = (data: NonProductExpenseData) => {
    if (data?.no != null) expenseGridRef.current?.deleteRow(data.no);
    toast.success('拡売費を削除しました。');
  };

  return (
    // 画面の本文（右ペイン・下ペイン・フッターを含む）での入力を見張る（入力があれば対象年月の切替で確認を出す）
    <div
      className="flex h-full w-full overflow-hidden"
      {...activity.captureHandlers}
    >
      {/* 左ペイン：メインコンテンツ */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* スクロール可能エリア */}
        <div className="flex-1 overflow-x-auto overflow-y-auto">
          <div className="min-w-300">
            <div className="px-3 pt-3 pb-2">
              {/* 画面名はヘッダー（システム名の右）に表示する */}
              <ScreenTitle title="拡売費計画(商流販売店に紐づき無し)" />

              {/* 販売計画条件エリア */}
              <section aria-labelledby="search-heading">
                <h2 id="search-heading" className="sr-only">
                  検索条件
                </h2>
                <SearchPane
                  targetYearMonth={targetYearMonth}
                  onChangeTargetYearMonth={handleTargetYearMonthChange}
                />
              </section>

              {/* 拡売費計画（タブ廃止・カード表示） */}
              <section aria-labelledby="expense-heading">
                <h2 id="expense-heading" className="sr-only">
                  拡売費計画
                </h2>
                <NonProductExpensePane
                  ref={expenseGridRef}
                  onOpenAddExpense={handleOpenAddExpense}
                  onDeleteExpense={handleDeleteExpense}
                  onOpenCopyExpense={handleCopyExpenseRow}
                  pendingCopyRow={pendingCopyExpenseRow}
                  onCopyComplete={() => setPendingCopyExpenseRow(null)}
                  onOpenReference={() =>
                    togglePane(isReferencePaneShown, () =>
                      setIsReferencePaneShown(true)
                    )
                  }
                  pendingReferenceRows={pendingReferenceCopyRows}
                  onReferenceConsumed={() => setPendingReferenceCopyRows(null)}
                />
              </section>
            </div>
          </div>
        </div>

        {/* 拡売費「参照」下ペイン：自計画（過去12か月）を表示し、コピーボタンで拡売費計画へ追加。
            プッシュ式：親画面に被さらず中身を押し上げるため、参照表と拡売費計画を同時に視認できる。
            開くのは拡売費計画の見出しの［計画引用］だけ。閉じているときの画面下のつまみ
            「過去の拡売費計画からコピー」は出さず、その分の高さを販売計画のカードに回す（Figma 計画詳細(NET) #72・UX-248）。 */}
        <BottomPane
          open={isReferencePaneShown}
          onClose={() => setIsReferencePaneShown(false)}
          title="計画引用"
          titleExtra={
            <PlanReferencePeriodField
              value={referencePeriod}
              onChange={setReferencePeriod}
            />
          }
        >
          <ReferenceTable
            period={referencePeriod}
            onCopyRow={(row) => {
              // 取り込んだ行は当計画の新規行。前年実績は持たず（削除可）、
              // 計上年月は基本情報の対象年月の翌月、作成者はログインユーザー。
              setPendingReferenceCopyRows([
                {
                  ...row,
                  isTotal: false,
                  exp1PriorYearActual: null,
                  exp1PostingMonth: addMonths(targetYearMonth, 1),
                  exp1Creator: CURRENT_USER_NAME,
                },
              ]);
              // 拡売費計画へ行を足すため入力ありにする（コピーボタン・ダブルクリックは入力のイベントが起きない）
              activity.markEdited();
              toast.success('参照表からコピーしました。');
            }}
          />
        </BottomPane>

        {/* アクションボタン。data-screen-footer は下ペインが上へドックする目印で、
            下ペイン表示中もこのバーは画面最下部に表示されたままになる。 */}
        <div
          data-screen-footer
          className="bg-white border-t border-gray-200 px-3 py-2 flex-shrink-0"
        >
          <div className="flex flex-wrap gap-3 justify-between">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="btn-action-base btn-action-outline"
                // 入力があるときだけ画面移動の確認を出してから計画一覧へ戻る（フッター動線の整理「編集アリ→ダイアログ」）
                onClick={() =>
                  void leaveWithDiscardConfirm(activity.isEdited(), () =>
                    backToList('plan-list')
                  )
                }
              >
                <ArrowLeft className="h-4 w-4" />
                一覧へ戻る
              </button>
              {/* コメント：入力欄と履歴の右ペインを開く（UI/UX UX-167） */}
              <FooterCommentButton
                hasDraft={commentInput.trim() !== ''}
                isOpen={isCommentHistoryPaneShown}
                onClick={() =>
                  togglePane(isCommentHistoryPaneShown, () =>
                    setIsCommentHistoryPaneShown(true)
                  )
                }
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                className="btn-action-base btn-action-red"
                onClick={() => void runAction('reject')}
              >
                <Undo2 className="h-4 w-4" />
                差戻し
              </button>
              <button
                type="button"
                className="btn-action-base btn-action-green"
                onClick={() => void runAction('approve')}
              >
                <Check className="h-4 w-4" />
                承認
              </button>
              <button
                type="button"
                className="btn-action-base btn-action-outline-blue"
                onClick={() => void runAction('withdraw')}
              >
                <CornerUpLeft className="h-4 w-4" />
                取戻し
              </button>
              <button
                type="button"
                className="btn-action-base btn-action-green"
                onClick={() => void runAction('apply')}
              >
                <Send className="h-4 w-4" />
                申請
              </button>
              <button
                type="button"
                className="btn-action-base btn-action-blue"
                onClick={() => {
                  // 保存したら拡売費計画の帯（コピー・追加由来）と編集セルの強調を消す
                  expenseGridRef.current?.clearSavedMarks?.();
                  // 保存したら入力ありを解除する（対象年月の切替で確認を出さない）
                  activity.reset();
                  void runAction('save');
                }}
              >
                <Save className="h-4 w-4" />
                保存
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 右ペイン：拡売費追加 */}
      <RightPane
        open={isAddExpensePaneShown}
        onClose={() => setIsAddExpensePaneShown(false)}
        title="拡売費追加"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              className="bg-blue-600 hover:bg-blue-700"
              onClick={handleAddExpenseSubmit}
            >
              確定
            </Button>
          </div>
        }
      >
        {(() => {
          const f = addExpenseForm;
          const setF = setAddExpenseForm;
          const sub = isAddExpenseSubmitted;
          const onlyNew = isAddExpenseOnlyNew;
          const setOnlyNew = setIsAddExpenseOnlyNew;
          return (
            <div className="space-y-3">
              {/* サマリ商品名。新商品のみ表示は項目名のすぐ右に置く（販売計画と位置をそろえる。UI/UX UX-216） */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-3 whitespace-nowrap">
                  <Label className="text-sm font-medium text-gray-700">
                    サマリ商品名
                  </Label>
                  <OnlyNewProductToggle
                    checked={onlyNew}
                    onChange={setOnlyNew}
                  />
                </div>
                <SingleCombobox
                  options={EXPENSE_SUMMARY_PRODUCT_OPTIONS.filter(
                    (o) => o.value === f.summaryProduct || !onlyNew || o.isNew
                  )
                    .filter(
                      (o) =>
                        o.value === f.summaryProduct ||
                        (o.value !== '-' &&
                          // ブランド横断(全商品)は絞り込まず全商品を出す。
                          (!f.metaBrand ||
                            f.metaBrand === DEFAULT_META_BRAND ||
                            o.metaBrand === f.metaBrand))
                    )
                    .map((o) => ({
                      value: o.value,
                      label: o.label ?? o.value,
                      // 明細追加ペインと同じく、サマリ商品コードでも検索できるよう2行目の先頭にコードを表示する
                      code: expenseSummaryProductOptionCode(
                        productCodeFromValue(o.value),
                        o.metaBrand,
                        o.containerCapacityG
                      ),
                      badge: o.isNew ? 'NEW' : undefined,
                    }))}
                  value={f.summaryProduct}
                  onChange={(v) => {
                    const opt = EXPENSE_SUMMARY_PRODUCT_OPTIONS.find(
                      (o) => o.value === v
                    );
                    setF((prev) => ({
                      ...prev,
                      summaryProduct: v,
                      metaBrand:
                        opt && v !== '-'
                          ? opt.metaBrand
                          : v === '-'
                            ? ''
                            : prev.metaBrand,
                    }));
                  }}
                  clearable
                />
              </div>

              {/* メタブランド（必須。初期値は空欄） */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  <RequiredBadge />
                  メタブランド
                </Label>
                <div
                  className={
                    sub && !f.metaBrand.trim()
                      ? 'rounded-md ring-1 ring-red-500'
                      : ''
                  }
                >
                  {/* サマリ商品名の選択中はサマリ商品名から決まるメタブランドを変更させない
                      （サマリ商品名をクリアすると再び選択できる） */}
                  <SingleCombobox
                    ariaRequired
                    options={META_BRAND_MASTER.map((b) => ({
                      value: b.value,
                      label: b.name,
                      code: b.code,
                    }))}
                    value={f.metaBrand}
                    onChange={(v) => setF((p) => ({ ...p, metaBrand: v }))}
                    clearable
                    disabled={hasSummaryProduct(f)}
                  />
                </div>
              </div>

              {/* 拡売費（計画金額～摘要1） */}
              <div className="border-t border-gray-200 pt-3">
                <ExpenseBlockFields
                  prefix="exp1"
                  form={f}
                  setForm={setF}
                  submitted={sub}
                  campaignRequired={false}
                  required
                />
              </div>
            </div>
          );
        })()}
      </RightPane>

      {/* 右ペイン：コメント履歴（共通部品。操作名とその後のステータスを分けて出す → 02 §6） */}
      <CommentHistoryPane
        open={isCommentHistoryPaneShown}
        onClose={() => setIsCommentHistoryPaneShown(false)}
        items={COMMENT_HISTORY_DATA}
        draft={{
          userName: CURRENT_USER_NAME,
          id: 'sales-plan-no-link-comment',
          value: commentInput,
          onChange: setCommentInput,
        }}
        log={commentLog}
      />
    </div>
  );
}
