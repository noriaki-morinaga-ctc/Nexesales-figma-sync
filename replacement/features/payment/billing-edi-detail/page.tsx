// 請求EDI取込結果詳細 ─ 議事録2026/8/4 決定事項13
// 請求EDI取込一覧で選択した1行（卸会社×受信日時）の内訳を表示し、再取込を指示する画面。
// 商流販売店の割当・誤りの修正は請求詳細画面が担う（この画面では行わない）。
// 形式エラー（数値項目に数値以外の値 等）はこちらでは直せず、卸への照会・再送依頼になる。
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { RotateCcw, ArrowLeft } from 'lucide-react';

import { Checkbox } from '@/components/ui/checkbox';
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { Label } from '@/components/ui/label';
import { BasicInfo } from './components/BasicInfo';
import { ErrorList } from './components/ErrorList';
import { BillingDetailList } from './components/BillingDetailList';
import type { BillingEdiErrorSummary } from '@/types/billingEdi';
import {
  formatPayeeName,
  targetCountOf,
} from '@/utils/payment/billing/billingEdiImport';
import { BasicInfoCollapsedSummary } from '@/components/shared/common/BasicInfoCollapsedSummary';
import { ScreenTitle } from '@/components/ui/screen-title';
import { useRouteParams } from '@/components/ui/use-app-navigation';
import { useBillingEdi } from '@/features/payment/shared/billing-edi/BillingEdiProvider';
import { viewportGridHeight } from '@/components/grid';
import { BASIC_INFO_BODY_CLASS } from '@/styles/commonStyles';
import { useBackToList } from '@/components/ui/use-list-search';

// エラーサマリの表の高さの上限で画面の縦幅から引く分（rem。アプリのヘッダー・画面下部のボタンの列・
// カードの見出しと余白）。カードの見出しから表の横スクロールバーまでが画面にちょうど収まる値（UI/UX分科会 第4回 決定22。実測で決めた値）
const ERROR_SUMMARY_GRID_OFFSET_REM = 10.75;

export default function BillingEdiDetail() {
  // 一覧へ戻る（一覧は前回の検索条件で開く → ui/use-list-search。UI/UX分科会 第4回 決定9）
  const backToList = useBackToList();
  // 一覧で選択された行の ID（遷移のパラメータ）。メニューから直接開いた場合は未選択とし、既定行を表示する
  const selectedId = useRouteParams().id;
  // 一覧の行データと更新の処理（BillingEdiProvider が持ち、一覧にも反映する）。
  // 再取込は「再取込の実行（オンライン。押した時点で結果が確定する）」、変換後の値の登録、
  // 形式エラーの値の修正（原本は保持し差分として記録する）
  const { rows, reimportSummary, assignValue, correctDetail } = useBillingEdi();
  // 一覧へ戻る（戻った一覧では行データを初期状態へ戻さない）。変換後の値・値の修正は入力した時点で登録され、
  // 戻っても消えないため、画面移動の確認は出さない
  const handleBack = () =>
    backToList('billing-edi-list', { from: 'billing-edi-detail' });
  // 表示対象の行。選択IDがあればそれを rows から引き直す（再取込後も表示を最新に保つ）。
  // 選択が無い場合（メニューから直接開いた場合）はエラーを持つ最初の行、
  // 無ければ先頭行を既定表示とする。
  const source = useMemo(() => {
    const selected = selectedId
      ? rows.find((r) => r.id === selectedId)
      : undefined;
    return selected ?? rows.find((r) => r.errorSummaries.length > 0) ?? rows[0];
  }, [rows, selectedId]);

  // エラーサマリの内訳。区分ごとの件数と、解消すると直る明細の総数を出す。
  // 1明細に複数のエラーが付くことがあるため、エラー明細件数の合計は基本情報の
  // 「エラー事業所数」とは数える単位が違う。
  const errorSummaryTotals = useMemo(() => {
    const summaries = source.errorSummaries;
    return {
      conversion: summaries.filter((e) => e.category === '変換マスタ未登録')
        .length,
      format: summaries.filter((e) => e.category === 'データ不正').length,
      targetTotal: summaries.reduce(
        (sum, e) => sum + targetCountOf(source.details, e),
        0
      ),
    };
  }, [source.errorSummaries, source.details]);

  // 再取込の対象としてチェックしたエラーサマリ（決定18：複数選択してまとめて実行する）
  const [selectedForReimport, setSelectedForReimport] = useState<
    BillingEdiErrorSummary[]
  >([]);

  // エラーサマリで選択中の1件。選択すると請求EDI明細をその対象明細だけに絞り込む
  const [selectedSummary, setSelectedSummary] =
    useState<BillingEdiErrorSummary | null>(null);

  // 「未実施・未解消のみ表示」。対応が要るエラーに絞って見られるよう初期値はON。
  // 解消済みは履歴としてデータに残し、OFFにすれば表示する
  const [isResolvedHidden, setIsResolvedHidden] = useState(true);
  // 基本情報カードの開閉（既定は展開）
  const [isBasicInfoOpen, setIsBasicInfoOpen] = useState(true);

  // 絞り込み中のエラーが非表示になった場合（解消済みを隠したとき）は、
  // 見えない行で請求EDI明細が絞られたままにならないよう絞り込みを外して扱う
  const visibleSelectedSummary = useMemo(() => {
    if (!selectedSummary || !isResolvedHidden) return selectedSummary;
    const current = source.errorSummaries.find(
      (e) => e.id === selectedSummary.id
    );
    return current?.resolveState === '解消' ? null : selectedSummary;
  }, [selectedSummary, isResolvedHidden, source.errorSummaries]);

  // 形式エラーの値を画面で修正したときの処理。
  // 変換エラー（マスタ未登録）はマスタを直して再取込するため、この画面では修正しない（決定4）。
  const handleCorrectDetail = (
    detailId: string,
    field: string,
    corrected: string
  ) => {
    correctDetail(source.id, detailId, field, corrected);
    toast.success(
      `「${field}」を修正しました。原本の連携値は保持し、修正前後を差分として記録します。`
    );
  };

  // 再取込の実行。チェックしたエラーサマリをまとめて再取込する（決定18）。
  // 同一の変換エラーが多数の明細に及ぶため、1件ずつ実行するのは負担が大きい。
  // 取込はオンラインのため、押した時点で結果（解消／未解消）が確定する。
  // 確認ダイアログは出さず、画面に留まってトーストで知らせる（フッター動線の整理・UI/UX分科会 第4回 決定7）。
  const handleReimport = () => {
    if (selectedForReimport.length === 0) return;
    // TODO: 再取込APIを呼び出す
    selectedForReimport.forEach((summary) =>
      reimportSummary(source.id, summary.id)
    );
    toast.success(`${selectedForReimport.length} 件のエラーを再取込しました。`);
  };

  // 「変換後の値」をエラーサマリのセルで登録したときの処理
  const handleAssign = (summaryId: string, assignedValue: string) => {
    assignValue(source.id, summaryId, assignedValue);
  };

  return (
    // 画面の外枠を高さいっぱいにし、本文を flex-1 で伸ばす。中身が短くてもフッターを画面の下端に残す（UX-247 → 02 §13.2）
    <div className="min-w-300 min-h-full flex flex-col">
      <div className="px-3 pt-3 pb-3 flex-1">
        {/* 画面名はヘッダー（システム名の右）に表示する */}
        <ScreenTitle title="請求EDI取込結果詳細" />

        {/* 基本情報（振替詳細と同じ5列グリッド構成。カテゴリごとに横並び） */}
        {/* 閉じている間は、見出しの行に請求元企業を出す（UI/UX分科会 第4回 決定3。UX-270 → 02 §10.3） */}
        <CollapsibleCard
          title="基本情報"
          open={isBasicInfoOpen}
          onOpenChange={setIsBasicInfoOpen}
          headerActions={
            !isBasicInfoOpen && (
              <BasicInfoCollapsedSummary
                items={[
                  { label: '請求元企業', value: formatPayeeName(source) },
                ]}
              />
            )
          }
        >
          <div className={BASIC_INFO_BODY_CLASS}>
            <BasicInfo row={source} />
          </div>
        </CollapsibleCard>

        {/* エラーサマリ（同じ原因の明細をまとめた作業単位）。変換エラーと形式エラーを区分で分ける */}
        <CollapsibleCard
          title={
            <span className="flex items-baseline gap-3">
              <span>エラーサマリ</span>
              <span className="text-sm font-normal text-gray-500">
                変換マスタ未登録 {errorSummaryTotals.conversion} 件 / データ不正{' '}
                {errorSummaryTotals.format} 件 / エラー明細件数{' '}
                {errorSummaryTotals.targetTotal} 件
              </span>
            </span>
          }
          titleActions={
            // 状態が未実施・未解消の行だけに絞る（解消済みを隠す）表示切替。表示の切替のためタイトル行の左（→ 02 §6）
            <div className="flex items-center gap-2">
              <Checkbox
                id="error-summary-hide-resolved"
                checked={isResolvedHidden}
                onCheckedChange={(checked) =>
                  setIsResolvedHidden(checked === true)
                }
              />
              <Label
                htmlFor="error-summary-hide-resolved"
                className="cursor-pointer text-sm font-normal whitespace-nowrap"
              >
                未実施・未解消のみ表示
              </Label>
            </div>
          }
        >
          <div className="p-2">
            {/* 高さは行の数に合わせ、下端のつまみで変えられる（UI/UX分科会 第4回 決定20・22） */}
            <ErrorList
              rowData={source.errorSummaries}
              details={source.details}
              onSelectionChange={setSelectedForReimport}
              onAssign={handleAssign}
              onSelect={setSelectedSummary}
              selectedId={visibleSelectedSummary?.id ?? null}
              hideResolved={isResolvedHidden}
              maxHeight={viewportGridHeight(ERROR_SUMMARY_GRID_OFFSET_REM)}
            />
          </div>
        </CollapsibleCard>

        {/* 請求EDI明細（参照専用）。カードごと部品が持つ（タイトル行の表示の切替が表の状態を使うため） */}
        <BillingDetailList
          rowData={source.details}
          onCorrect={handleCorrectDetail}
          filterSummary={visibleSelectedSummary}
          onClearFilter={() => setSelectedSummary(null)}
        />
      </div>

      {/* フッター（他画面と同じ sticky。画面から抜ける操作と実行操作を置く） */}
      <div
        data-screen-footer
        className="bg-white border-t border-gray-200 px-3 py-2 sticky bottom-0 z-10 mt-4 min-w-300"
      >
        {/* 「一覧へ戻る」は左端、実行操作は右端（振替詳細のフッターと同じ配置）。
            再取込はエラーサマリ（変換後の値）と請求EDI明細（値の修正）の両方の修正を反映し、
            結果も両エリアと基本情報に出る画面全体の操作のため、特定のエリアではなくフッターに置く。 */}
        <div className="flex flex-wrap gap-3 justify-between">
          <div>
            <button
              className="btn-action-base btn-action-outline"
              onClick={handleBack}
              aria-label="一覧へ戻る"
            >
              <ArrowLeft className="h-4 w-4" />
              一覧へ戻る
            </button>
          </div>
          <div className="flex items-center gap-3">
            {/* 対象はエラーサマリでチェックした行（決定18）。1件も選んでいなければ非活性 */}
            <button
              type="button"
              onClick={handleReimport}
              disabled={selectedForReimport.length === 0}
              className="btn-action-base btn-action-blue"
              aria-label="選択したエラーを再取込"
            >
              <RotateCcw className="h-4 w-4" />
              選択したエラーを再取込
              {selectedForReimport.length > 0
                ? `（${selectedForReimport.length} 件）`
                : ''}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
