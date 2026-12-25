// 計画詳細（手売り）の画面の骨組み。NET固定・マージン率固定の画面（page.tsx）が、計算のパターンの定義
// （PlanDetailPattern → types/planDetailPattern）を渡して使う。パターンで違うものは定義から受け取り、
// 部品の中で「どちらのパターンか」を判定しない（→ 03 ファイルと関数の大きさ）。
import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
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
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { usePlanTargetMonthGuard } from '@/features/sales-plan/shared/plan-detail/usePlanTargetMonthGuard';
import { PlanSearchPane } from '@/features/sales-plan/shared/plan-detail/PlanSearchPane';
import { PlanAggregationPane } from '@/features/sales-plan/shared/plan-detail/PlanAggregationPane';
import { PLAN_DETAIL_SECTION_OPTIONS } from '@/features/sales-plan/shared/plan-detail/PlanDetailHeaderMenus';
import { PlanDetailCardMenus } from '@/features/sales-plan/shared/plan-detail/PlanDetailCardMenus';
import { CostAxisToggle } from '@/features/sales-plan/shared/plan-detail/CostAxisToggle';
import { PLAN_CARD_TITLE_CLASS } from '@/features/sales-plan/shared/plan-detail/PlanAggregationConditionBar';
import {
  canViewActualCost,
  resolveCostAxis,
  type CostAxis,
} from '@/utils/sales-plan/common/costUnitPrice';
import { countDetailItems } from '@/features/sales-plan/shared/common/countDetailItems';
import { SegmentToggle } from '@/components/shared/common/SegmentToggle';
import {
  PlanNonProductExpensePane,
  type NonProductExpenseGridHandle,
} from '@/features/sales-plan/shared/plan-detail/PlanNonProductExpensePane';
import { RightPane } from '@/components/ui/right-pane';
import { CenterFeeAnnualContractIncentiveRatePane } from '@/features/sales-plan/shared/plan-detail/CenterFeeAnnualContractIncentiveRatePane';
import { MarginNetRatePane } from '@/features/sales-plan/shared/plan-detail/MarginNetRatePane';
import { NumericInput } from '@/components/ui/numeric-input';
import {
  PLAN_DETAIL_DIGITS,
  formatPlanAmountText,
  formatPlanCountText,
  formatPlanRateText,
  roundPlanNumber,
} from '@/utils/sales-plan/common/planDetailNumberFormat';
import { Input } from '@/components/ui/input';
import {
  TEXT_INPUT_CLASS,
  PANE_FIELD_GRID_CLASS,
  GRID_CARD_BODY_CLASS,
} from '@/styles/commonStyles';
import { Label } from '@/components/ui/label';
import { ExpenseBlockFields } from '@/features/sales-plan/shared/common/ExpenseBlockFields';
import { OnlyNewProductToggle } from '@/features/sales-plan/shared/common/OnlyNewProductToggle';
import { RequiredBadge } from '@/components/ui/required-badge';
import { SingleCombobox } from '@/components/ui/single-combobox';
import { BottomPane } from '@/components/ui/bottom-pane';
import {
  PlanReferencePeriodField,
  PlanReferenceTable,
  usePlanReferencePeriod,
} from '@/features/sales-plan/shared/plan-detail/PlanReferenceTable';
import { CommentHistoryPane } from '@/components/shared/common/CommentHistoryPane';
import { usePlanCommentLog } from './usePlanCommentLog';
import { EMPTY_EXPENSE_FORM } from '@/constants/nonProductExpenseForm';
import { type ExpenseFormValues } from '@/types/nonProductExpense';
import type { DetailFormValues, ProductData } from '@/types/salesPlanWholesale';
import type {
  PlanDetailData,
  PlanDetailPattern,
  PlanDetailTableHandle,
} from '@/types/planDetailPattern';
import { toAggregationProducts } from '@/utils/sales-plan/plan-detail/planGridToAggregation';
import { toAggregationExpenses } from '@/utils/sales-plan/plan-detail/expenseGridToAggregation';
import { DEFAULT_META_BRAND } from '@/constants/nonProductExpenseForm';
import {
  expenseMissingFields,
  toExpenseForm,
  fromExpenseForm,
} from '@/utils/common/nonProductExpenseForm';
import {
  META_BRAND_MASTER,
  EXPENSE_SUMMARY_PRODUCT_OPTIONS,
} from '@/constants/productMasters';
import { periodFromProductValue } from '@/utils/common/productMasters';
import { DEFAULT_TARGET_MONTH_IDX0 } from '@/constants/defaultAggregationSource';
import { addMonths, monthIndex0Of } from '@/utils/common/yearMonth';
import { computeMonth } from '@/utils/sales-plan/common/aggregationCalc';
import {
  buildRateLinkedExpenseRows,
  defaultRateLinkedExpenseSetting,
  toRateLinkedExpenseSetting,
  type RateLinkedExpenseSetting,
} from '@/utils/sales-plan/plan-detail/rateLinkedExpenseRows';
import { DetailProductSelector } from '@/features/sales-plan/shared/common/DetailProductSelector';
import {
  promotionLabelsFor,
  promotionValueFor,
  promotionFixed,
} from '@/utils/sales-plan/common/promotionCategoryHelpers';
import { promotionComboOptions } from '@/constants/comboFieldOptions';
import { productCodeFromValue } from '@/utils/common/comboFieldOptions';
import { expenseSummaryProductOptionCode } from '@/utils/common/summaryProductSearch';
import { ScreenTitle } from '@/components/ui/screen-title';
import { useAppNavigation } from '@/components/ui/use-app-navigation';
import { leaveWithDiscardConfirm } from '@/components/shared/common/footerOperation';
import type { NonProductExpenseData } from '@/types/nonProductExpense';
import type { MarginRate } from '@/types/planDetail';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { FooterCommentButton } from '@/components/shared/common/FooterCommentButton';
import { useBackToList } from '@/components/ui/use-list-search';

// 未入力の必須項目名を列挙してトースト文言にする。
const requiredMsg = (fields: string[]): string =>
  `${fields.join('・')}を入力してください。`;
// 非活性項目の表示補完。空（undefined/null/空文字）は Grid と同様に「-」を表示する。
const dashIfEmpty = (v: any): string =>
  v === undefined || v === null || v === '' ? '-' : String(v);
// 拡売費フォームのヘルパー（expenseMissingFields・toExpenseForm・fromExpenseForm）は
// 共通モジュール utils/common/nonProductExpenseForm に集約（単一ソース）。

// 数値配列の平均を小数点以下2桁（四捨五入）の文字列で返す
const average2 = (values: number[]): string => {
  if (values.length === 0) return '0.00';
  return roundPlanNumber(
    values.reduce((s, v) => s + v, 0) / values.length,
    PLAN_DETAIL_DIGITS.marginRate
  );
};

interface PlanDetailScreenProps {
  // 計算のパターン（NET固定・マージン率固定）ごとの定義
  pattern: PlanDetailPattern;
  // 計画1件のデータ（今はモック。バックエンドをつないだら API から受け取る）
  planData: PlanDetailData;
}

export function PlanDetailScreen({ pattern, planData }: PlanDetailScreenProps) {
  const { DetailTable, addPane } = pattern;
  const emptyDetailForm = addPane.emptyForm;
  const { currentUserName } = planData;
  // 画面の切り替え（→ ui/use-app-navigation）
  const navigate = useAppNavigation();
  // 一覧へ戻る（一覧は前回の検索条件で開く → ui/use-list-search。UI/UX分科会 第4回 決定9）
  const backToList = useBackToList();
  const [activeTab, setActiveTab] = useState<string>('sales-detail');
  // 汎用確認ダイアログ（戻る・遷移・右ペイン更新で共通利用。対象年月変更は usePlanTargetMonthGuard）
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    // 実行ボタンのラベル（操作名。画面設計標準 3.8 2/2）
    confirmLabel: string;
    onConfirm: () => void;
  } | null>(null);
  // 画面遷移（戻る・年間計画／シミュレーション）の確認。入力中データの破棄を確認する
  const requestDiscardConfirm = (onOk: () => void) =>
    setConfirmState({
      title: '画面移動の確認',
      description: '入力中のデータが破棄されます。本当によろしいですか？',
      confirmLabel: '移動',
      onConfirm: onOk,
    });
  // フッターのコメント入力（差戻し理由など）
  const [commentInput, setCommentInput] = useState('');
  // 今回入力したコメントは、フッターの操作で操作名とその後のステータスを付けて履歴に入れる（UX-238）
  // 押した後の確認・トースト・遷移は ASD「フッター動線の整理」の表のとおり（申請・承認・差戻しの後は計画一覧へ。第4回 決定7）
  const { log: commentLog, runAction } = usePlanCommentLog({
    items: planData.commentHistory,
    commentInput,
    setCommentInput,
    userName: currentUserName,
    onToList: () => backToList('plan-list'),
  });
  const [isFixedMarginPaneShown, setIsFixedMarginPaneShown] = useState(false);
  const [isCommentHistoryPaneShown, setIsCommentHistoryPaneShown] =
    useState(false);

  // 明細系右ペインの状態管理
  const [isAddDetailPaneShown, setIsAddDetailPaneShown] = useState(false);
  const [detailSection, setDetailSection] = useState<string>('');

  // 販売計画(詳細)コピー用
  const detailTableRef = useRef<PlanDetailTableHandle>(null);
  // 函数反映の前年実績比（%）。入力欄はカードのタイトル行の一括操作（拡売費計画へ切り替えても残す）
  const [casePlanPercentage, setCasePlanPercentage] = useState('100');
  // 拡売費グリッドへの行操作ハンドル（追加/コピー/編集/削除を反映）
  const expenseGridRef = useRef<NonProductExpenseGridHandle>(null);

  // 明細追加・編集フォーム
  const [addForm, setAddForm] = useState<DetailFormValues>(emptyDetailForm);
  const [isAddSubmitted, setIsAddSubmitted] = useState(false);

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

  // 対象年月（販売計画エリアの検索条件）。集計エリアと共有し、集計値を動的に駆動する。
  // 切替は、何か入力していれば確認してから行う。入力の有無は activity（画面の本文を囲む要素で見張る）
  //（UI/UX分科会 第2回 決定5 → usePlanTargetMonthGuard）
  const { targetYearMonth, handleTargetYearMonthChange, activity } =
    usePlanTargetMonthGuard();
  // 計画引用の対象年月（下ペインの見出しの行で選ぶ）
  const [referencePeriod, setReferencePeriod] =
    usePlanReferencePeriod(targetYearMonth);

  // 販売計画(集計)の算出元。グリッドの現在値を受け取り、集計ソースへ変換して集計エリアへ渡す。
  //
  // 初期値はグリッドが初期化に使うモック定数そのものを使う（空配列にしない）。
  // 拡売費計画タブは初期表示ではマウントされず onRowsChange が発火しないため、
  // 空配列で初期化すると拡売費・直接固定費・管理利益が0のまま表示されてしまう。
  const [detailRows, setDetailRows] = useState<ProductData[]>(
    planData.initialDetailRows
  );
  const [expenseRows, setExpenseRows] = useState<NonProductExpenseData[]>(
    () => planData.initialExpenseRows
  );

  // グリッドからのコールバックは useEffect の依存に入るため useCallback で安定化する
  // （毎レンダリングで新しい関数を渡すと更新が止まらなくなる）。
  const handleDetailRowsChange = useCallback(
    (rows: ProductData[]) => setDetailRows(rows),
    []
  );
  const handleExpenseRowsChange = useCallback(
    (rows: NonProductExpenseData[]) => setExpenseRows(rows),
    []
  );

  // 対象年月の月インデックス（0始まり）。月別展開・拡売費の計上月ずらしの基準になる。
  // 月の解釈は utils/common/yearMonth の monthIndex0Of に集約する。PlanAggregationPane の
  // 「○月／累計」も同じヘルパーを使うため、独自解釈するとソースの基準月と
  // 表示期間がズレる（基本情報の対象年月＝集計の基準月、という不変条件を壊さない）。
  const targetMonthIdx0 =
    monthIndex0Of(targetYearMonth) ?? DEFAULT_TARGET_MONTH_IDX0;

  // 集計ソース（補足3-1 の計算式の算出元）。グリッドの編集・行追加・行削除に追従する。
  const aggregationSource = useMemo(
    () => ({
      products: toAggregationProducts(detailRows, {
        planPattern: pattern.planPattern,
        unitPriceKbn: planData.unitPriceKbn,
        targetMonthIdx0,
      }),
      expenses: toAggregationExpenses(expenseRows, { targetMonthIdx0 }),
    }),
    [
      detailRows,
      expenseRows,
      targetMonthIdx0,
      pattern.planPattern,
      planData.unitPriceKbn,
    ]
  );

  // 拡売費「参照用」下ペインの状態管理
  const [isReferencePaneShown, setIsReferencePaneShown] = useState(false);
  // コピー元ペインを開いた際、拡売費計画（コピー先）タブがヘッダーメニュー直下に
  // 来るようスクロールするための参照。
  const referenceScrollRef = useRef<HTMLDivElement>(null);

  // コピー元ペインを展開したら、拡売費計画（コピー先）タブへ切り替え、その表の見出しが
  // 画面内スクロール領域の先頭（ヘッダーメニュー直下）へ来るようスクロールする。
  // scrollIntoView は main/ドキュメントまで動かして sticky ヘッダーの表示を乱すため使わず、
  // 最も近いスクロール可能な祖先だけを動かす。
  useEffect(() => {
    if (!isReferencePaneShown) return;
    // 拡売費計画タブを開く（コピー先）
    setActiveTab('non-product-expense');
    // タブ切替後の描画確定を待ってからスクロール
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
  // 参照表のコピーボタンで取り込む行（拡売費計画の最下行へ入れる）
  const [pendingReferenceCopyRows, setPendingReferenceCopyRows] = useState<
    NonProductExpenseData[] | null
  >(null);

  // 年契基本分・取組強化マージン系右ペインの状態管理
  const [isAnnualContractPaneShown, setIsAnnualContractPaneShown] =
    useState(false);
  const [isCenterFeePaneShown, setIsCenterFeePaneShown] = useState(false);
  const [isWholesaleIncentivePaneShown, setIsWholesaleIncentivePaneShown] =
    useState(false);

  // 固定マージン率データ
  const [marginRates, setMarginRates] = useState<MarginRate[]>(
    planData.initialMarginRates
  );

  const handleMarginRatesChange = (rates: MarginRate[]) => {
    setMarginRates(rates);
  };

  // 固定マージン率：各行設定値の平均（率のみ）
  const fixedMarginAvg = `${average2(marginRates.map((r) => r.rate))}%`;

  // ボタン横の表示値は**単位を含んだ文字列**で保持する。
  // 率設定ペインは直接入力（金額）を選べるため、率なら「%」、金額なら「円」と単位が変わる。
  // 年契基本分・センターフィ率・取組強化マージン率：各ペインで設定した値（率 or 金額）
  const [annualContractAvg, setAnnualContractAvg] = useState('8.70%');
  const [centerFeeAvg, setCenterFeeAvg] = useState('8.70%');
  const [wholesaleIncentiveAvg, setWholesaleIncentiveAvg] = useState('8.70%');
  // 年契基本分・取組強化マージンの右ペインで設定した経費の反映先（管理区分・管理コード・施策・計上月）。
  // ペインを更新するまでは null とし、ペインの初期値（計上月は対象年月の翌月）で表示する。
  const [annualExpenseSetting, setAnnualExpenseSetting] =
    useState<RateLinkedExpenseSetting | null>(null);
  const [incentiveExpenseSetting, setIncentiveExpenseSetting] =
    useState<RateLinkedExpenseSetting | null>(null);
  // 拡売費計画の最上段に表示する年契基本分・取組強化マージンの行。
  // 金額は集計表と同じ計算（対象年月の算出額）とし、拡売費計画の合計を集計表の拡売費計画と一致させる。
  const rateLinkedExpenseRows = useMemo(() => {
    const amounts = computeMonth(aggregationSource, targetMonthIdx0 + 1);
    const initial = defaultRateLinkedExpenseSetting(targetYearMonth);
    return buildRateLinkedExpenseRows([
      {
        kind: 'annualContract',
        amount: amounts.annualContractAmount,
        setting: annualExpenseSetting ?? initial,
      },
      {
        kind: 'incentive',
        amount: amounts.incentiveAmount,
        setting: incentiveExpenseSetting ?? initial,
      },
    ]);
  }, [
    aggregationSource,
    targetMonthIdx0,
    targetYearMonth,
    annualExpenseSetting,
    incentiveExpenseSetting,
  ]);
  // 拡売費計画グリッドで年契基本分・取組強化マージンの行の計上月を変えたとき、右ペインの設定の計上月を差し替える。
  // ペイン未更新（null）の場合は初期値（計上月は対象年月の翌月）をもとにする。
  const handleRateLinkedPostingMonthChange = useCallback(
    (kind: 'annualContract' | 'incentive', postingMonth: string) => {
      const withPostingMonth = (
        prev: RateLinkedExpenseSetting | null
      ): RateLinkedExpenseSetting => ({
        ...(prev ?? defaultRateLinkedExpenseSetting(targetYearMonth)),
        postingMonth,
      });
      if (kind === 'annualContract') setAnnualExpenseSetting(withPostingMonth);
      else setIncentiveExpenseSetting(withPostingMonth);
    },
    [targetYearMonth]
  );

  // 販売計画(詳細)のコピー右ペインの表示種別
  // （null=閉／'plan'=計画コピー／'headquarters'=本部計画コピー）。
  // 他の右ペインと排他表示するため親で管理する。
  const [copyPaneMode, setCopyPaneMode] = useState<
    null | 'plan' | 'headquarters'
  >(null);

  // 販売計画(集計)の「集計対象設定」右ペイン。他の右ペインと排他表示するため親で管理する。
  // （集計単位①②・除外ペアの値は集計コンポーネント側で保持するため開閉しても失われない）
  const [isAggFilterPaneShown, setIsAggFilterPaneShown] = useState(false);
  // 原価軸（補足2-3）。販売計画(集計)と開閉カード「販売計画」のタイトル行の切替で連動させる（UI/UX分科会 第2回 決定7・決定9）
  const [costAxis, setCostAxis] = useState<CostAxis>('transfer');

  // 右ペインの折り畳み（付箋）状態。右ペインは常に1つのみ表示するため画面で1つ保持する。
  const [isPaneCollapsed, setIsPaneCollapsed] = useState(false);

  // すべての右ペインを閉じるヘルパー関数
  const closeAllRightPanes = () => {
    setIsAggFilterPaneShown(false);
    setIsFixedMarginPaneShown(false);
    setIsCommentHistoryPaneShown(false);
    setIsAddDetailPaneShown(false);
    setIsAddExpensePaneShown(false);
    setIsAnnualContractPaneShown(false);
    setIsCenterFeePaneShown(false);
    setIsWholesaleIncentivePaneShown(false);
    setIsReferencePaneShown(false);
    setCopyPaneMode(null);
    setIsPaneCollapsed(false);
  };

  // ペイン元のボタン/リンクを押下するたびに開閉を切り替えるヘルパー
  // 折り畳み（付箋）状態で再押下された場合は閉じずに展開して再表示する。
  // それ以外は、既に開いていれば全ペインを閉じ、閉じていれば対象ペインのみ開く。
  const togglePane = (isOpen: boolean, openFn: () => void) => {
    if (isOpen && isPaneCollapsed) {
      setIsPaneCollapsed(false);
      return;
    }
    closeAllRightPanes();
    if (!isOpen) openFn();
  };

  // 明細追加ペインの追加実行。
  // 追加後もペインは閉じず、フォームを初期化して続けて登録できる。不要になったら×で閉じる
  // （→ 9/24 第25回 共通 決定事項4：連続追加ボタンは廃止）。
  const handleAddDetailSubmit = () => {
    // 未入力の必須項目（サマリ商品名・販促区分）があれば追加をブロックする
    setIsAddSubmitted(true);
    const addMissing = addPane.missingFields(addForm);
    if (addMissing.length) {
      toast.error(requiredMsg(addMissing));
      return;
    }
    // 合計行の直下（先頭）に新規明細を追加する。
    // 計画函数は必須項目のため、この時点で必ず値が入っている。
    // 追加先セクションはフォームで選択中の商品区分から決める（どの＋から開いたかではない）。
    // ペインで商品区分を変更した場合も、選択どおりのセクションへ追加される。
    // 商品区分は必須。未選択のフォールバックも、ペインで選べる先頭の区分に合わせる。
    const section = addForm.category || addPane.fallbackCategory;
    const commonFields = {
      metaBrand: addForm.metaBrand,
      summaryProduct: addForm.summaryProduct,
      wholesaleMesh: addForm.wholesaleMesh,
      containerCapacityG: addForm.containerCapacityG,
      quantity: addForm.quantity,
      endSale: addForm.endSale,
      promotion: promotionValueFor(addForm),
      estimate: addForm.currentEstimate,
      actual: addForm.currentActual,
      prevYear: addForm.prevYearActual,
      net: addForm.net,
      planPrice: addForm.deliveryPrice,
      delivery: addForm.deliveryPrice,
      price: addForm.price,
      // マージン率は追加ペインで入力可のため、入力値をそのまま行へ引き渡す
      // （追加後に納価・NET 等を編集すると、パターンの計算で算出値へ戻る）
      margin: addForm.margin,
    };
    if (section === 'ギフト') {
      // ギフトは上旬/中旬/下旬の3行1セットで追加（各期間の箱数=計画）
      detailTableRef.current?.addGiftSet(
        { ...commonFields, section, productCategory: section },
        [addForm.boxEarly.trim(), addForm.boxMid.trim(), addForm.boxLate.trim()]
      );
    } else {
      detailTableRef.current?.addNewRow({
        section,
        productCategory: section,
        ...commonFields,
        plan: addForm.plan.trim(),
      });
    }
    setAddForm({ ...emptyDetailForm, category: addForm.category });
    setIsAddSubmitted(false);
    toast.success('明細を追加しました。');
  };

  // 明細追加ペインを開く
  const handleOpenAddDetail = (section: string) => {
    const isOpen = isAddDetailPaneShown && detailSection === section;
    closeAllRightPanes();
    if (isOpen) return;
    setDetailSection(section);
    setAddForm({
      ...emptyDetailForm,
      category: addPane.sectionToCategory(section),
    });
    setIsAddSubmitted(false);
    setIsAddDetailPaneShown(true);
  };

  // 明細を削除する（確認は出さず、削除したことをトーストで知らせる → 02 §5）
  const handleDeleteDetail = (data: any) => {
    if (data) detailTableRef.current?.deleteRow(data);
    toast.success('明細を削除しました。');
  };

  // 拡売費追加ペインを開く
  const handleOpenAddExpense = () => {
    const isOpen = isAddExpensePaneShown;
    closeAllRightPanes();
    if (isOpen) return;
    setAddExpenseForm({ ...EMPTY_EXPENSE_FORM, metaBrand: DEFAULT_META_BRAND });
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
      fromExpenseForm(addExpenseForm, currentUserName)
    );
    setAddExpenseForm({ ...EMPTY_EXPENSE_FORM, metaBrand: DEFAULT_META_BRAND });
    setIsAddExpenseSubmitted(false);
    toast.success('拡売費を追加しました。');
  };

  // 拡売費コピー：ペインを開かず、拡売費計画グリッドのコピー元の行のすぐ下へ直接行を複製する。
  // 前年実績は引き継がず（削除可）、作成者はログインユーザーになる（fromExpenseForm）。
  const handleCopyExpenseRow = (data: NonProductExpenseData) => {
    // コピー元の行（data.no）のすぐ下に入れる（→ 02 §8「行の追加位置」・UX-112）
    expenseGridRef.current?.addRow(
      {
        ...fromExpenseForm(toExpenseForm(data), currentUserName),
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

  // 年契基本分ペインを開く
  const handleOpenAnnualContract = () => {
    togglePane(isAnnualContractPaneShown, () =>
      setIsAnnualContractPaneShown(true)
    );
  };

  // センターフィペインを開く
  const handleOpenCenterFee = () => {
    togglePane(isCenterFeePaneShown, () => setIsCenterFeePaneShown(true));
  };

  // 取組強化マージンペインを開く
  const handleOpenWholesaleIncentive = () => {
    togglePane(isWholesaleIncentivePaneShown, () =>
      setIsWholesaleIncentivePaneShown(true)
    );
  };

  // 販売計画(詳細)／拡売費計画の切替（それぞれの見出しの行の先頭に置く。UX-106）。
  // 開く前に明細があるか分かるよう、それぞれの明細件数を名前の右に出す（ギフトは1セット1件 → 02 §6・UI/UX UX-118）
  const sectionCounts: Record<string, number> = {
    'sales-detail': countDetailItems(detailRows),
    'non-product-expense': expenseRows.filter((row) => !row.isTotal).length,
  };
  const sectionSwitch = (
    <SegmentToggle
      ariaLabel="販売計画の表示"
      options={PLAN_DETAIL_SECTION_OPTIONS.map((option) => ({
        ...option,
        count: sectionCounts[option.value],
      }))}
      value={activeTab}
      onChange={setActiveTab}
      // 画面でいちばん大事な切替のため大きい版（商品区分の切替より一回り大きく。Figma コメント #68・UI/UX UX-144）
      size="lg"
    />
  );

  // 前月計画コピー・本部計画コピーの右ペインを開く。ペインは販売計画(詳細)の表が持つため、
  // 拡売費計画を表示中に押したときは販売計画(詳細)へ切り替えてから開く
  const handleOpenCopyPane = (mode: 'plan' | 'headquarters') => {
    const isShown = copyPaneMode === mode && activeTab === 'sales-detail';
    setActiveTab('sales-detail');
    togglePane(isShown, () => setCopyPaneMode(mode));
  };

  // 開閉カード「販売計画」のタイトル行の右に置く一括操作・率設定・関連画面（UI/UX分科会 第2回 決定3・4）
  const cardMenus = (
    <PlanDetailCardMenus
      pattern={pattern}
      onOpenCopyPane={handleOpenCopyPane}
      casePlanPercentage={casePlanPercentage}
      onCasePlanPercentageChange={setCasePlanPercentage}
      onApplyCasePlan={() =>
        detailTableRef.current?.requestApplyCasePlan(casePlanPercentage)
      }
      isSalesDetailShown={activeTab === 'sales-detail'}
      rateValues={{
        fixedMargin: fixedMarginAvg,
        annualContract: annualContractAvg,
        centerFee: centerFeeAvg,
        incentive: wholesaleIncentiveAvg,
      }}
      onOpenRate={{
        fixedMargin: () =>
          togglePane(isFixedMarginPaneShown, () =>
            setIsFixedMarginPaneShown(true)
          ),
        annualContract: handleOpenAnnualContract,
        centerFee: handleOpenCenterFee,
        incentive: handleOpenWholesaleIncentive,
      }}
      isNavigationDisabled={planData.isAfterTradingSystemChange(
        targetYearMonth
      )}
      onNavigate={(menuId, params) =>
        requestDiscardConfirm(() => navigate(menuId, params))
      }
    />
  );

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
              <ScreenTitle title={pattern.screenTitle} />

              {/* 販売計画条件エリア */}
              <section aria-labelledby="search-heading">
                <h2 id="search-heading" className="sr-only">
                  検索条件
                </h2>
                <PlanSearchPane
                  basicInfo={planData.basicInfo}
                  targetYearMonth={targetYearMonth}
                  onChangeTargetYearMonth={handleTargetYearMonthChange}
                />
              </section>

              {/* 販売計画(集計)エリア。表示単位・集計対象設定などは表示の切替のため、入力として数えない */}
              <section
                aria-labelledby="aggregation-heading"
                {...activity.ignoreHandlers}
              >
                <h2 id="aggregation-heading" className="sr-only">
                  販売計画(集計)
                </h2>
                <PlanAggregationPane
                  targetYearMonth={targetYearMonth}
                  source={aggregationSource}
                  aggFilterPaneOpen={isAggFilterPaneShown}
                  onToggleAggFilterPane={() =>
                    togglePane(isAggFilterPaneShown, () =>
                      setIsAggFilterPaneShown(true)
                    )
                  }
                  onCloseAggFilterPane={() => setIsAggFilterPaneShown(false)}
                  // 詳細タブのドリルダウン開閉状態を画面ごとに保存する
                  expandStateKey={pattern.aggExpandStateKey}
                  // 年間集計・拡売費集計タブも基本情報の対象年月を基準月にする
                  linkTotalTabsToTargetMonth
                  costAxis={costAxis}
                  onCostAxisChange={setCostAxis}
                />
              </section>

              {/* タブ切り替え: 販売計画(詳細) / 拡売費計画 */}
              <section ref={referenceScrollRef}>
                {/* 販売計画(詳細)／拡売費計画のタブと中身を1枚の影付きの開閉カードに入れる（→ 05「白カード」・UX-065）。
                    一括操作・率設定・関連画面はタイトル行の右に出す（どちらを表示していても同じ。UI/UX分科会 第2回 決定3・4）。
                    原価軸の切替はタイトルのすぐ右に置き、販売計画(集計)のタイトル行の原価軸と縦にそろえて連動させる
                    （タイトルの幅を PLAN_CARD_TITLE_CLASS でそろえる。決定7・決定9・UX-134） */}
                <CollapsibleCard
                  title="販売計画"
                  titleClassName={PLAN_CARD_TITLE_CLASS}
                  titleActions={
                    canViewActualCost() ? (
                      <CostAxisToggle value={costAxis} onChange={setCostAxis} />
                    ) : undefined
                  }
                  headerActions={cardMenus}
                >
                  <div className={GRID_CARD_BODY_CLASS}>
                    {/* 販売計画(詳細)／拡売費計画の切替は、横いっぱいのタブにせず、それぞれの見出しの行の先頭に
                        SegmentToggle で置く（UI/UX UX-106 → 02 §10.4 PlanDetailHeaderMenus） */}
                    {activeTab === 'sales-detail' && (
                      <DetailTable
                        ref={detailTableRef}
                        sectionSwitch={sectionSwitch}
                        onOpenAddDetail={handleOpenAddDetail}
                        onDeleteDetail={handleDeleteDetail}
                        copyPaneMode={copyPaneMode}
                        onCloseCopyPane={() => setCopyPaneMode(null)}
                        onRowsChange={handleDetailRowsChange}
                        costAxis={resolveCostAxis(costAxis)}
                      />
                    )}

                    {activeTab === 'non-product-expense' && (
                      <PlanNonProductExpensePane
                        sectionSwitch={sectionSwitch}
                        initialRows={planData.initialExpenseRows}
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
                        onReferenceConsumed={() =>
                          setPendingReferenceCopyRows(null)
                        }
                        onRowsChange={handleExpenseRowsChange}
                        rateLinkedRows={rateLinkedExpenseRows}
                        onRateLinkedPostingMonthChange={
                          handleRateLinkedPostingMonthChange
                        }
                      />
                    )}
                  </div>
                </CollapsibleCard>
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
              targetMonth={targetYearMonth}
            />
          }
        >
          <PlanReferenceTable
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
                  exp1Creator: currentUserName,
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
                // 入力があるときだけ画面移動の確認を出す（フッター動線の整理「編集アリ→ダイアログ」）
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
                  // パターンごとの保存の処理（マージン率固定：未突合の実販EDIを明細に追加する）
                  const saveNotice =
                    detailTableRef.current && pattern.onSave
                      ? pattern.onSave(detailTableRef.current)
                      : undefined;
                  // 保存したら明細コピー・明細追加の帯と編集セルの強調を消す
                  detailTableRef.current?.clearSavedMarks();
                  expenseGridRef.current?.clearSavedMarks?.();
                  // 保存したら入力ありを解除する（対象年月の切替で確認を出さない）
                  activity.reset();
                  void runAction('save');
                  if (saveNotice) toast.warning(saveNotice);
                }}
              >
                <Save className="h-4 w-4" />
                保存
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 右ペイン：固定マージン率設定（更新確認・トーストは MarginNetRatePane 内で実装） */}
      <MarginNetRatePane
        open={isFixedMarginPaneShown}
        onClose={() => setIsFixedMarginPaneShown(false)}
        variant="margin"
        rates={marginRates}
        onRatesChange={handleMarginRatesChange}
        collapsed={isPaneCollapsed}
        onCollapsedChange={setIsPaneCollapsed}
      />

      {/* 汎用確認ダイアログ（戻る・対象年月変更・右ペイン更新で共通利用） */}
      <ConfirmDialog
        open={!!confirmState}
        title={confirmState?.title ?? '確認'}
        confirmLabel={confirmState?.confirmLabel ?? ''}
        description={confirmState?.description ?? ''}
        onConfirm={() => {
          const fn = confirmState?.onConfirm;
          setConfirmState(null);
          fn?.();
        }}
        onCancel={() => setConfirmState(null)}
      />

      {/* 右ペイン：明細追加 */}
      <RightPane
        open={isAddDetailPaneShown}
        onClose={() => setIsAddDetailPaneShown(false)}
        title="明細追加"
        footer={
          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              className="bg-blue-600 hover:bg-blue-700"
              onClick={handleAddDetailSubmit}
            >
              確定
            </Button>
          </div>
        }
      >
        <div className="flex flex-col h-full">
          {/* 検索エリア */}
          <div className="bg-white p-4 border-b border-gray-300">
            <div className="space-y-3">
              <DetailProductSelector
                showCategorySelect={true}
                useWholesaleMesh={addPane.useWholesaleMesh}
                categoryOptions={addPane.categoryOptions}
                category={addForm.category}
                onCategoryChange={(v) =>
                  setAddForm({
                    ...emptyDetailForm,
                    category: v,
                  })
                }
                summaryProduct={addForm.summaryProduct}
                wholesaleMesh={addForm.wholesaleMesh}
                metaBrand={addForm.metaBrand}
                containerCapacityG={addForm.containerCapacityG}
                onSelectSummaryProduct={(p) =>
                  setAddForm((prev) => ({
                    ...prev,
                    summaryProduct: p.value,
                    metaBrand: p.metaBrand,
                    containerCapacityG: p.containerCapacityG,
                    wholesaleMesh: p.wholesaleMesh,
                    quantity: p.quantity,
                    promotion: p.promotion,
                    currentEstimate: p.currentEstimate,
                    currentActual: p.currentActual,
                    prevYearActual: p.prevYearActual,
                    net: p.net,
                    deliveryPrice: p.deliveryPrice,
                    price: p.price,
                    margin: p.margin,
                    costOfSales: p.costOfSales,
                    seihan: p.seihan,
                    profitRate: p.profitRate,
                    discountRate: p.discountRate,
                    endSale: p.endSale,
                    period: periodFromProductValue(p.value),
                  }))
                }
                onSelectWholesaleMesh={(m) =>
                  setAddForm((prev) => addPane.applyWholesaleMesh(prev, m))
                }
                onChangeMetaBrand={(v) =>
                  setAddForm((prev) => ({ ...prev, metaBrand: v }))
                }
                onChangeContainerCapacity={(v) =>
                  setAddForm((prev) => ({
                    ...prev,
                    containerCapacityG: v,
                  }))
                }
                onClearPrimary={() =>
                  setAddForm((prev) => ({
                    ...prev,
                    summaryProduct: '',
                    wholesaleMesh: '',
                    metaBrand: '',
                    containerCapacityG: '',
                  }))
                }
                submitted={isAddSubmitted}
                newProductBaseMonth={targetYearMonth}
                // 商品区分が新商品のときは「新商品のみ表示」を初期でチェックする
                onlyNewByDefaultForNewCategory
              />
            </div>
          </div>

          {/* 入力フォームエリア（コンテナ幅に応じて 1→2→3 列に変動） */}
          <div className="flex-1 overflow-y-auto bg-white p-4">
            <div className={PANE_FIELD_GRID_CLASS}>
              {/* 一般卸メッシュ（表示専用）。サマリ商品名から決まるため入力させず、サマリ商品名の選択時に
                  自動表示する（終売区分と同じ表示専用の項目）。出すかはパターンの決まり（NET固定の定番商品以外）。 */}
              {addPane.showWholesaleMeshField(addForm.category) && (
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-gray-700">
                    一般卸メッシュ
                  </Label>
                  <Input
                    value={dashIfEmpty(addForm.wholesaleMesh)}
                    readOnly
                    title="サマリ商品名を選択すると自動で表示されます"
                    className={`${TEXT_INPUT_CLASS} w-full bg-gray-100 text-gray-600 cursor-default`}
                  />
                </div>
              )}

              {/* 販促区分 */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  <RequiredBadge />
                  販促区分
                </Label>
                {/* 商品区分によらず販促区分は活性・必須 */}
                <div
                  className={
                    isAddSubmitted && !promotionValueFor(addForm).trim()
                      ? 'rounded-md ring-1 ring-red-500'
                      : ''
                  }
                >
                  <SingleCombobox
                    ariaRequired
                    options={promotionComboOptions(
                      promotionLabelsFor(addForm.category)
                    )}
                    value={promotionValueFor(addForm)}
                    disabled={promotionFixed(addForm.category)}
                    onChange={(v) =>
                      setAddForm((p) => ({
                        ...p,
                        promotion: v,
                      }))
                    }
                    clearable
                  />
                </div>
              </div>

              {/* 終売区分：サマリ商品名の選択に紐づいて自動表示されるため非活性 */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  終売区分
                </Label>
                <Input
                  value={dashIfEmpty(addForm.endSale)}
                  readOnly
                  className={`${TEXT_INPUT_CLASS} w-full bg-gray-100 text-gray-600 cursor-default`}
                />
              </div>

              {/* 計画函数（ギフトは上旬/中旬/下旬ごとの箱数を入力） */}
              {addForm.category === 'ギフト' ? (
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-gray-700">
                    <RequiredBadge />
                    計画函数：上旬／中旬／下旬
                  </Label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['上旬', 'boxEarly'],
                        ['中旬', 'boxMid'],
                        ['下旬', 'boxLate'],
                      ] as const
                    ).map(([label, key]) => (
                      <div key={key} className="space-y-1">
                        <span className="block text-xs text-gray-500">
                          {label}
                        </span>
                        <NumericInput
                          aria-required="true"
                          value={addForm[key]}
                          /* 計画函数は整数のみ入力可 */
                          maxFractionDigits={0}
                          onChange={(e) =>
                            setAddForm((p) => ({
                              ...p,
                              [key]: e.target.value,
                            }))
                          }
                          className={
                            isAddSubmitted && !String(addForm[key] ?? '').trim()
                              ? 'w-full bg-white border-gray-400 shadow-sm ring-1 ring-red-500 focus:ring-2 focus:ring-blue-500'
                              : 'w-full bg-white border-gray-400 shadow-sm focus:ring-2 focus:ring-blue-500'
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <Label className="text-sm font-medium text-gray-700">
                    <RequiredBadge />
                    計画函数
                  </Label>
                  <NumericInput
                    aria-required="true"
                    value={addForm.plan}
                    /* 計画函数は整数のみ入力可 */
                    maxFractionDigits={0}
                    onChange={(e) =>
                      setAddForm((p) => ({
                        ...p,
                        plan: e.target.value,
                      }))
                    }
                    className={
                      isAddSubmitted && !String(addForm.plan ?? '').trim()
                        ? 'w-full bg-white border-gray-400 shadow-sm ring-1 ring-red-500 focus:ring-2 focus:ring-blue-500'
                        : 'w-full bg-white border-gray-400 shadow-sm focus:ring-2 focus:ring-blue-500'
                    }
                  />
                </div>
              )}

              {/* NET */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">NET</Label>
                {/* NET を入力できるかはパターンの決まり（NET固定のギフト・特殊商品だけ入力） */}
                {addPane.isNetEditable(addForm.category) ? (
                  <NumericInput
                    value={addForm.net}
                    maxFractionDigits={PLAN_DETAIL_DIGITS.price}
                    onChange={(e) =>
                      setAddForm((p) => ({
                        ...p,
                        net: e.target.value,
                      }))
                    }
                    className="w-full bg-white border-gray-400 shadow-sm focus:ring-2 focus:ring-blue-500"
                  />
                ) : (
                  <Input
                    value={formatPlanAmountText(
                      addForm.net,
                      PLAN_DETAIL_DIGITS.price
                    )}
                    readOnly
                    className={`${TEXT_INPUT_CLASS} w-full bg-gray-100 text-gray-600 cursor-default`}
                  />
                )}
              </div>

              {/* 納価（商品区分によらず入力可。商品選択時はマスタ値を自動表示し、手入力で上書きできる） */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  納価
                </Label>
                <NumericInput
                  value={addForm.deliveryPrice}
                  maxFractionDigits={PLAN_DETAIL_DIGITS.price}
                  onChange={(e) =>
                    setAddForm((p) => ({
                      ...p,
                      deliveryPrice: e.target.value,
                    }))
                  }
                  className="w-full bg-white border-gray-400 shadow-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* マージン率（商品区分によらず入力可。商品選択時は算出値を自動表示し、手入力で上書きできる） */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  マージン率
                </Label>
                <NumericInput
                  value={addForm.margin}
                  maxFractionDigits={PLAN_DETAIL_DIGITS.marginRate}
                  onChange={(e) =>
                    setAddForm((p) => ({
                      ...p,
                      margin: e.target.value,
                    }))
                  }
                  className="w-full bg-white border-gray-400 shadow-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* 売価 */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  売価
                </Label>
                <NumericInput
                  value={addForm.price}
                  maxFractionDigits={PLAN_DETAIL_DIGITS.amount}
                  onChange={(e) =>
                    setAddForm((p) => ({
                      ...p,
                      price: e.target.value,
                    }))
                  }
                  className="w-full bg-white border-gray-400 shadow-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* 売上原価（非活性） */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  売上原価
                </Label>
                <Input
                  value={formatPlanAmountText(
                    addForm.costOfSales,
                    PLAN_DETAIL_DIGITS.amount
                  )}
                  readOnly
                  className={`${TEXT_INPUT_CLASS} w-full bg-gray-100 text-gray-600 cursor-default`}
                />
              </div>

              {/* 社外売上高（非活性） */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  社外売上高
                </Label>
                <Input
                  value={formatPlanAmountText(
                    addForm.seihan,
                    PLAN_DETAIL_DIGITS.amount
                  )}
                  readOnly
                  className={`${TEXT_INPUT_CLASS} w-full bg-gray-100 text-gray-600 cursor-default`}
                />
              </div>

              {/* 入数（非活性） */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  入数
                </Label>
                <Input
                  value={formatPlanCountText(addForm.quantity)}
                  readOnly
                  className={`${TEXT_INPUT_CLASS} w-full bg-gray-100 text-gray-600 cursor-default`}
                />
              </div>

              {/* 売買差益率（非活性） */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  売買差益率
                </Label>
                <Input
                  value={formatPlanRateText(
                    addForm.profitRate,
                    PLAN_DETAIL_DIGITS.rate
                  )}
                  readOnly
                  className={`${TEXT_INPUT_CLASS} w-full bg-gray-100 text-gray-600 cursor-default`}
                />
              </div>

              {/* 値入率（非活性） */}
              <div className="space-y-1.5">
                <Label className="text-sm font-medium text-gray-700">
                  値入率
                </Label>
                <Input
                  value={formatPlanRateText(
                    addForm.discountRate,
                    PLAN_DETAIL_DIGITS.rate
                  )}
                  readOnly
                  className={`${TEXT_INPUT_CLASS} w-full bg-gray-100 text-gray-600 cursor-default`}
                />
              </div>
            </div>
          </div>
        </div>
      </RightPane>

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

              {/* メタブランド（必須。既定はブランド横断(全商品)） */}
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
                    disabled={!!f.summaryProduct && f.summaryProduct !== '-'}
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
                  postingMonthAlign="start"
                />
              </div>
            </div>
          );
        })()}
      </RightPane>

      {/* 右ペイン：コメント履歴（共通コンポーネント。操作と操作後のステータスを表示） */}
      <CommentHistoryPane
        open={isCommentHistoryPaneShown}
        onClose={() => setIsCommentHistoryPaneShown(false)}
        items={planData.commentHistory}
        draft={{
          userName: currentUserName,
          id: pattern.commentFieldId,
          value: commentInput,
          onChange: setCommentInput,
        }}
        log={commentLog}
      />

      {/* 右ペイン：年契基本分・センターフィ率・取組強化マージン率（共通コンポーネント）
          メタブランド別は年契基本分・センターフィ率で選択可（取組強化マージン率は非活性） */}
      <CenterFeeAnnualContractIncentiveRatePane
        open={isAnnualContractPaneShown}
        onClose={() => setIsAnnualContractPaneShown(false)}
        title="年契基本分設定"
        idPrefix="annual"
        marginRates={marginRates}
        enableBrandMode
        showWater2L
        // 施策区分・施策コードを表示する（必須）。管理区分・管理コードは担当者が選択
        showCampaign
        defaultPostingMonth={addMonths(targetYearMonth, 1)}
        // 拡売費計画グリッドで変えた計上月をペインにも反映する
        postingMonth={annualExpenseSetting?.postingMonth}
        onSubmit={(r) => {
          setAnnualContractAvg(r.averageDisplay);
          setAnnualExpenseSetting(toRateLinkedExpenseSetting(r));
        }}
        collapsed={isPaneCollapsed}
        onCollapsedChange={setIsPaneCollapsed}
      />
      <CenterFeeAnnualContractIncentiveRatePane
        open={isCenterFeePaneShown}
        onClose={() => setIsCenterFeePaneShown(false)}
        title="センターフィ設定"
        idPrefix="centerfee"
        marginRates={marginRates}
        enablePB
        enableBrandMode
        // 管理区分・管理コードはセンターフィの値を初期表示し、担当者が上書きできる
        centerFeeManagement
        // 計上月の初期値は対象年月の翌月
        defaultPostingMonth={addMonths(targetYearMonth, 1)}
        onSubmit={(r) => setCenterFeeAvg(r.averageDisplay)}
        collapsed={isPaneCollapsed}
        onCollapsedChange={setIsPaneCollapsed}
      />
      <CenterFeeAnnualContractIncentiveRatePane
        open={isWholesaleIncentivePaneShown}
        onClose={() => setIsWholesaleIncentivePaneShown(false)}
        title="取組強化マージン設定"
        idPrefix="incentive"
        marginRates={marginRates}
        // 取組強化マージン率には社外売単価の指数が無いため非活性にする
        enableIndex={false}
        // 施策区分・施策コードを表示する（必須）。管理区分・管理コードは担当者が選択
        showCampaign
        defaultPostingMonth={addMonths(targetYearMonth, 1)}
        // 拡売費計画グリッドで変えた計上月をペインにも反映する
        postingMonth={incentiveExpenseSetting?.postingMonth}
        onSubmit={(r) => {
          setWholesaleIncentiveAvg(r.averageDisplay);
          setIncentiveExpenseSetting(toRateLinkedExpenseSetting(r));
        }}
        collapsed={isPaneCollapsed}
        onCollapsedChange={setIsPaneCollapsed}
      />
    </div>
  );
}
