// Todo：朴：C追加口・拡売費支払モック修正中
import React, { useState, useRef } from 'react';
import {
  Save,
  Send,
  Check,
  Undo2,
  X,
  CornerUpLeft,
  Stamp,
  ArrowLeft,
} from 'lucide-react';
import {
  TransferDetailSearch,
  type TransferDetailBasicInfoValues,
} from './components/TransferInfo';
import {
  NonProductExpensePane,
  type NonProductExpensePaneHandle,
  type ExpenseRow,
} from './components/NonProductExpensePane';
import { STORE_NONE } from '@/constants/storeHierarchy';
import {
  ReferenceTable,
  INITIAL_REFERENCE_ROWS,
  TRANSFER_TERMINAL_ORG_OPTIONS,
  type ReferenceRow,
} from './components/ReferenceTable';
import { ScreenTitle } from '@/components/ui/screen-title';
import { FooterCommentButton } from '@/components/shared/common/FooterCommentButton';
import { CommentHistoryPane } from '@/components/shared/common/CommentHistoryPane';
import type { CommentHistoryItem } from '@/components/shared/common/CommentHistoryCard';
import { useInputActivity } from '@/components/ui/use-input-activity';
import {
  leaveWithDiscardConfirm,
  runFooterOperation,
} from '@/components/shared/common/footerOperation';
import { usePaymentCommentLog } from '@/features/payment/shared/payment-detail/usePaymentCommentLog';
import { CURRENT_USER_NAME } from '@/mocks/common/planBasicInfo';
import { useBackToList } from '@/components/ui/use-list-search';
import { NextSlipButton } from '@/features/payment/shared/payment-detail/NextSlipButton';
import { useNextSlip } from '@/features/payment/shared/payment-detail/nextSlip';

// ── モックデータ ────────────────────────────────────────────

// コメント履歴のモックデータ（古い順。ステータスは持たない。共通の CommentHistoryPane で新しい順に出す）
const COMMENT_HISTORY_DATA: CommentHistoryItem[] = [
  {
    actionType: '保存',
    status: '',
    datetime: '2025/02/20 15:54:45',
    userName: '河〇　雅◇',
    comment: '検印済み明細より振替処理を実施。',
  },
  {
    actionType: '振替申請',
    status: '',
    datetime: '2025/02/20 16:14:25',
    userName: '河〇　雅◇',
    comment: '検印済み明細より振替処理を実施。',
  },
  {
    actionType: '振替差戻し',
    status: '',
    datetime: '2025/02/20 18:47:05',
    userName: '◇山　〇郎',
    comment: '振替先部署が誤っているため修正すること。',
  },
  {
    actionType: '保存',
    status: '',
    datetime: '2025/02/21 9:20:45',
    userName: '河〇　雅◇',
    comment: '振替先部署を首都圏営業第二部へ修正。',
  },
  {
    actionType: '振替申請承認',
    status: '',
    datetime: '2025/02/21 9:30:45',
    userName: '河〇　雅◇',
    comment: '振替先部署を首都圏営業第二部へ修正。',
  },
  {
    actionType: '承認',
    status: '',
    datetime: '2025/02/21 12:47:05',
    userName: '◇山　〇郎',
    comment: '',
  },
];

export default function TransferDetail() {
  // 画面の切り替え（→ ui/use-app-navigation）
  // 一覧へ戻る（一覧は前回の検索条件で開く → ui/use-list-search。UI/UX分科会 第4回 決定9）
  const backToList = useBackToList();
  // 入力の有無（「一覧へ戻る」で、入力があるときだけ画面移動の確認を出す。保存・申請・取消しで解除）
  const activity = useInputActivity();
  // 次の伝票（支払一覧に見えていた順。振替も対象 → shared/payment-detail/nextSlip.ts。UI/UX分科会 第4回 決定10〜12）
  const nextSlip = useNextSlip();
  // フッターのコメント入力（差戻し理由など。支払詳細(その他)と同様）
  const [commentInput, setCommentInput] = useState('');
  // 今回入力したコメントは、フッターの操作で操作名とその後のステータスを付けて履歴に入れる（UX-238）
  // 押したときの確認・トーストは ASD「フッター動線の整理」の振替の表のとおり（画面に留まる。第4回 決定7）
  const { log: commentLog, runAction } = usePaymentCommentLog({
    userName: CURRENT_USER_NAME,
    commentInput,
    setCommentInput,
    items: COMMENT_HISTORY_DATA,
    subject: '振替',
  });
  // 取消し：入力していた内容がすべて消えるため、確認してからトーストを出す（画面に留まる。第4回 決定14）
  const handleCancelTransfer = () =>
    void runFooterOperation({
      flow: { confirm: true, toast: true },
      label: '取消し',
      subject: '振替',
      confirmNote: '入力した内容はすべて消えます。',
      toastText: '振替を取り消しました。',
      // TODO: 振替の取消し（API連携・未実装）
      perform: activity.reset,
    });
  // コメント履歴（右ペイン）。基本情報のステータス横のボタンから開く。
  const [isCommentHistoryPaneShown, setIsCommentHistoryPaneShown] =
    useState(false);
  // 基本情報（TransferDetailSearch）の現在値。検印済み明細の絞り込みと、
  // 振替明細の枝番行（振替先行）の活性・初期値に使う。
  const [basicInfo, setBasicInfo] = useState<
    TransferDetailBasicInfoValues | undefined
  >(undefined);

  // 振替明細一覧（検印済み明細からの行追加）操作用
  const expenseTableRef = useRef<NonProductExpensePaneHandle>(null);

  // 検印済み明細（振替元）の行。「振替処理」で振替明細へ移動し、
  // 振替明細の「削除」で戻ってくるため、両グリッドを跨ぐ state として当画面が保持する。
  const [referenceRows, setReferenceRows] = useState<ReferenceRow[]>(
    INITIAL_REFERENCE_ROWS
  );

  // 振替明細に枝番行（振替先行）があるか。基本情報の固定指定を切り替えると
  // 枝番行の商流・組織が上書きされるため、確認ダイアログの要否判定に使う。
  const [hasBranchRows, setHasBranchRows] = useState(false);

  // 基本情報の販売店・担当末端組織がともに未選択か。未選択のときの止め方は固定する側で変える。
  // 販売店を選ばない支払（④末端組織のみに紐づく）は、担当末端組織の選択で明細を特定する。
  //   振替元を固定する … 振替元の商流販売店を1つに固定する必要があるため
  //                      （20260721_第21回_共通 決定事項1）、明細そのものを出さない。
  //   振替先を固定する … 振替元は自由に探せてよい（N対1）ため明細は出し、
  //                      振替処理の操作だけを止める。商流未選択のまま振替処理すると
  //                      枝番行の振替先が空欄かつ編集不可になるため。
  const basicStoreUnselected =
    (!basicInfo?.store || basicInfo.store === STORE_NONE) &&
    !basicInfo?.terminalOrg;
  const isSourceFixed = basicInfo?.executor === 'source';
  const hideRowsUntilStore = basicStoreUnselected && isSourceFixed;

  // 検印済み明細の現在値。振替処理はボタン押下と行のダブルクリックの双方から
  // 呼ばれ、ボタン上でダブルクリックすると短時間に複数回発火しうる。
  // state の反映を待たずに移動済みか判定できるよう ref でも保持する。
  const referenceRowsRef = useRef(referenceRows);
  referenceRowsRef.current = referenceRows;

  // 「振替処理」押下（またはダブルクリック）：当該行を検印済み明細（振替元）から
  // 取り除き、振替明細一覧の最終行として追加する。
  const handleTransferProcess = (row: ReferenceRow) => {
    // 既に移動済みの明細は無視する（同一明細の二重追加を防ぐ）。
    if (!referenceRowsRef.current.some((r) => r.no === row.no)) return;
    referenceRowsRef.current = referenceRowsRef.current.filter(
      (r) => r.no !== row.no
    );
    setReferenceRows(referenceRowsRef.current);
    expenseTableRef.current?.addTransferredRow({
      paymentNo: row.paymentNo,
      paymentCount: row.paymentCount,
      detailNo: row.detailNo,
      metaBrand: row.metaBrand,
      product: row.product,
      payAmount: row.payAmount,
      mgmtClass: row.mgmtClass,
      mgmtClassName: row.mgmtClassName,
      mgmtCode: row.mgmtCode,
      mgmtCodeName: row.mgmtCodeName,
      measureClass: row.measureClass,
      measureCode: row.measureCode,
      dept: row.dept,
      store: row.store,
      tertiaryStore: row.tertiaryStore,
      primaryStore: row.primaryStore,
      summary1: row.summary1,
      summary2: row.summary2,
      // 画面には表示しないが行データとして保持している項目。
      postingMonth: row.postingMonth,
      targetMonth: row.targetMonth,
      office: row.office,
      terminalOrg: row.terminalOrg,
      staff: row.staff,
      payee: row.payee,
    });
  };

  // 振替明細の「振替元へ戻す」押下：取り除かれた行を検印済み明細（振替元）の最終行へ戻す。
  // no は行識別用のため、既存の最大値＋1 を採番する。
  // ただし枝番行（振替先行）は振替元の明細ではないため、検印済み明細へは戻さない。
  const handleMoveRowToReference = (row: ExpenseRow) => {
    const lineNo = String(row.lineNo);
    // 枝番行（分割列＝分割先、または No. が「X-N」形式）は移動対象外。
    const isBranchRow = row.costSplit === '分割先' || /^\d+-\d+$/.test(lineNo);
    if (isBranchRow) return;
    const toNumOrZero = (v: number | string): number => {
      const n = typeof v === 'number' ? v : Number(String(v).replace(/,/g, ''));
      return Number.isFinite(n) ? n : 0;
    };
    setReferenceRows((prev) => {
      const nextNo = prev.reduce((max, r) => Math.max(max, r.no), 0) + 1;
      const moved: ReferenceRow = {
        no: nextNo,
        paymentNo: row.paymentNo,
        paymentCount: toNumOrZero(row.paymentCount),
        detailNo: toNumOrZero(row.detailNo),
        metaBrand: row.metaBrand,
        product: row.product,
        payAmount: toNumOrZero(row.payAmount),
        mgmtClass: row.mgmtClass,
        mgmtClassName: row.mgmtClassName,
        mgmtCode: row.mgmtCode,
        mgmtCodeName: row.mgmtCodeName,
        measureClass: row.measureClass,
        measureCode: row.measureCode,
        dept: row.dept,
        store: row.store,
        tertiaryStore: row.tertiaryStore,
        primaryStore: row.primaryStore,
        summary1: row.summary1,
        summary2: row.summary2,
        // 画面には表示しないが行データとして保持している項目。
        postingMonth: row.postingMonth,
        targetMonth: row.targetMonth,
        office: row.office,
        terminalOrg: row.terminalOrg,
        staff: row.staff,
        payee: row.payee,
      };
      return [...prev, moved];
    });
  };

  return (
    <div
      className="flex h-full w-full overflow-hidden"
      {...activity.captureHandlers}
    >
      {/* 左ペイン：メインコンテンツ */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* スクロール可能エリア */}
        {/* 「次の伝票へ」で開いたときは本文を薄い状態から出し直し、伝票が変わったことを見せる（第4回 決定11） */}
        <div
          className={`flex-1 overflow-x-auto overflow-y-auto ${nextSlip.slipBodyClassName}`}
        >
          <div className="min-w-300">
            <div className="px-3 pt-3 pb-2">
              {/* 画面名はヘッダー（システム名の右）に表示する */}
              <ScreenTitle title="振替詳細" />

              {/* 販売計画条件エリア */}
              <section aria-labelledby="search-heading">
                <h2 id="search-heading" className="sr-only">
                  検索条件
                </h2>
                {/* 基本情報の現在値（固定指定・商流・年月）を受け取り、
                    検印済み明細の絞り込みと、振替明細の枝番行の活性・初期値に使う。 */}
                <TransferDetailSearch
                  onChange={setBasicInfo}
                  hasBranchRows={hasBranchRows}
                  terminalOrgOptions={TRANSFER_TERMINAL_ORG_OPTIONS}
                />
              </section>

              {/* 検印済み明細（振替元）・振替明細（本体・常時表示）。 */}
              <div className="w-full mt-2 space-y-0">
                {/* 検印済み明細（振替元）：基本情報と振替明細の間に 1 枚のカードとして表示する。
                    「振替処理」ボタン：押下行を当グリッドから取り除き、振替明細の最終行へ移動する。
                    「振替元を固定する」のときは、基本情報の値を検索条件の初期値として反映する。 */}
                <section aria-labelledby="reference-heading">
                  <h2 id="reference-heading" className="sr-only">
                    検印済み明細（振替元）
                  </h2>
                  <ReferenceTable
                    rows={referenceRows}
                    // 対象年月は固定指定にかかわらず基本情報の選択値を表示する。
                    targetMonth={basicInfo?.targetMonth}
                    basicInfo={
                      basicInfo?.executor === 'source' ? basicInfo : undefined
                    }
                    // 「振替元を固定する」では基本情報の値で絞り込むため、検索条件は非活性にする。
                    searchDisabled={basicInfo?.executor === 'source'}
                    hideRowsUntilStore={hideRowsUntilStore}
                    transferDisabled={basicStoreUnselected}
                    transferDisabledReason={
                      isSourceFixed
                        ? '基本情報で振替元の販売店または担当末端組織を選択してください'
                        : '基本情報で振替先の販売店または担当末端組織を選択してください'
                    }
                    onTransferProcess={handleTransferProcess}
                  />
                </section>

                {/* 振替明細一覧（独立カード） */}
                <section aria-labelledby="expense-heading">
                  <h2 id="expense-heading" className="sr-only">
                    振替明細
                  </h2>
                  <NonProductExpensePane
                    ref={expenseTableRef}
                    onMoveRowToReference={handleMoveRowToReference}
                    // 枝番行（振替先行）の商流・組織列の活性判定と、
                    // 「振替処理」で追加する枝番行の初期値に使う。
                    basicInfo={basicInfo}
                    onBranchRowsChange={setHasBranchRows}
                  />
                </section>
              </div>
            </div>
          </div>
        </div>

        {/* フッターエリア（固定） */}
        <div
          data-screen-footer
          className="bg-white border-t border-gray-200 px-3 py-2 sticky bottom-0 z-10 mt-4 min-w-300"
        >
          <div className="flex flex-wrap gap-3 justify-between">
            <div className="flex flex-wrap gap-3">
              <button
                className="btn-action-base btn-action-outline"
                aria-label="一覧へ戻る"
                onClick={() =>
                  void leaveWithDiscardConfirm(activity.isEdited(), () =>
                    backToList('payment-list')
                  )
                }
              >
                <ArrowLeft className="h-4 w-4" />
                一覧へ戻る
              </button>
              {/* 次の伝票へ：支払一覧に見えていた順で次の伝票へ移る。最後の伝票・支払一覧以外から開いたときは非活性。
                  入力があれば画面移動の確認を出す（UI/UX分科会 第4回 決定10〜12） */}
              <NextSlipButton
                onClick={() =>
                  void leaveWithDiscardConfirm(
                    activity.isEdited(),
                    nextSlip.goNextSlip
                  )
                }
                disabled={!nextSlip.hasNextSlip}
              />
              {/* コメント：入力欄と履歴の右ペインを開く（UI/UX UX-167） */}
              <FooterCommentButton
                hasDraft={commentInput.trim() !== ''}
                isOpen={isCommentHistoryPaneShown}
                onClick={() =>
                  // 開くボタン再押下で閉じる（トグル）
                  setIsCommentHistoryPaneShown((prev) => !prev)
                }
              />
            </div>

            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-3">
              <button
                className="btn-action-base btn-action-red"
                aria-label="取消し"
                onClick={handleCancelTransfer}
              >
                <X className="h-4 w-4" />
                取消し
              </button>
              <button
                className="btn-action-base btn-action-red"
                aria-label="差戻し"
                onClick={() => void runAction('reject')}
              >
                <Undo2 className="h-4 w-4" />
                差戻し
              </button>
              <button
                className="btn-action-base btn-action-green"
                aria-label="承認"
                onClick={() => void runAction('approve')}
              >
                <Check className="h-4 w-4" />
                承認
              </button>
              {/* 検印（支払詳細(追加口請求書有)のフッターと同一の体裁・配置） */}
              <button
                className="btn-action-base btn-action-green"
                aria-label="検印"
                onClick={() => void runAction('seal')}
              >
                <Stamp className="h-4 w-4" />
                検印
              </button>
              <button
                className="btn-action-base btn-action-outline-blue"
                aria-label="取戻し"
                onClick={() => void runAction('withdraw')}
              >
                <CornerUpLeft className="h-4 w-4" />
                取戻し
              </button>
              <button
                className="btn-action-base btn-action-green"
                aria-label="申請"
                onClick={() => void runAction('apply', activity.reset)}
              >
                <Send className="h-4 w-4" />
                申請
              </button>
              <button
                className="btn-action-base btn-action-blue"
                aria-label="保存"
                onClick={() => void runAction('save', activity.reset)}
              >
                <Save className="h-4 w-4" />
                保存
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 右ペイン：コメント履歴（基本情報のステータス横のボタン・フッターの「コメント」から開く。支払詳細と共通） */}
      <CommentHistoryPane
        open={isCommentHistoryPaneShown}
        onClose={() => setIsCommentHistoryPaneShown(false)}
        items={COMMENT_HISTORY_DATA}
        draft={{
          userName: CURRENT_USER_NAME,
          id: 'payment-c-comment',
          value: commentInput,
          onChange: setCommentInput,
        }}
        log={commentLog}
      />
    </div>
  );
}
