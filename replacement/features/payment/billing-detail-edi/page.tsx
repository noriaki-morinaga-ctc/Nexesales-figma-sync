// 請求詳細(請求EDI) ─ 課題891/893
// 請求EDIで受信した請求書1件分の内容を確認する画面。
// データ種別ごとに画面を分け、AICが入力した入力単位は請求詳細(AIC入力)で扱う。
// 請求EDIで取り込んだ明細は本画面では修正できず、誤りがあった場合は支払詳細画面で
// 修正する（→ 20260821_第31回 決定事項13）。そのため明細はすべて参照表示になる。
// 構成は支払詳細(追加口請求書有)（PaymentDetailWithInvoice）に準拠し、基本情報 → 確定（検印）後金額 → 請求明細 → フッターの縦積み。
// 明細の列構成は「シングル画面案.xlsx ⑤-１請求・支払反映画面」に準拠する（→ DetailTable）。
import { useEffect, useMemo, useState } from 'react';
import { Save, Check, Trash2, ArrowLeft } from 'lucide-react';
import { useInputActivity } from '@/components/ui/use-input-activity';
import {
  leaveWithDiscardConfirm,
  runFooterOperation,
} from '@/components/shared/common/footerOperation';
import { BillingBasicInfoPane } from '@/features/payment/shared/billing/BillingBasicInfoPane';
import { DetailTable } from './components/DetailTable';
import {
  BILLING_DETAIL_BY_DATA_SOURCE,
  BILLING_LIST,
} from '@/mocks/common/billing';
import { isBillingDetailStatusLocked } from '@/utils/payment/billing/billing';
import type { BillingDetailRow, BillingRow } from '@/types/billing';
import { ScreenTitle } from '@/components/ui/screen-title';
import { useRouteParams } from '@/components/ui/use-app-navigation';
import { useBackToList } from '@/components/ui/use-list-search';

// メニューから直接開いた場合の既定表示（請求EDI取込の入力単位）
const DEFAULT_ENTRY =
  BILLING_LIST.find((row) => row.dataSource === 'EDI') ?? BILLING_LIST[0];

// 明細の初期表示。請求EDI取込のモック明細を、直接書き換えないよう複製して読み込む
// （モックは入力単位ごとではなくデータ種別ごとに1組だけ持つ）。
// 請求EDI取込分は夜間バッチで自動作成されるため、本画面に新規作成は無い。
const loadDetailRows = (): BillingDetailRow[] =>
  BILLING_DETAIL_BY_DATA_SOURCE['EDI'].map((row) => ({
    ...row,
  }));

export default function BillingDetailEdi() {
  // 一覧へ戻る（一覧は前回の検索条件で開く → ui/use-list-search。UI/UX分科会 第4回 決定9）
  const backToList = useBackToList();
  const params = useRouteParams();
  // 請求一覧で選択された入力単位（請求EDI取込分）は ID で受け取る。
  // メニューから直接開いた場合は既定の入力単位を表示する
  const targetEntry = useMemo(
    () => BILLING_LIST.find((row) => row.id === params.id) ?? DEFAULT_ENTRY,
    [params]
  );
  // 基本情報は請求EDIの受信内容がそのまま入るため、すべて参照表示にする
  const [entryDraft, setEntryDraft] = useState<BillingRow>(targetEntry);
  // 明細行。参照専用だが、グリッドの内部状態を入力画面と揃えるため state で保持する
  const [rows, setRows] = useState<BillingDetailRow[]>(() => loadDetailRows());
  // セル編集による値変更の通知カウンタ（合計サマリーバーの再計算トリガー）。
  // 値そのものは参照せず、再レンダーを起こすためだけに保持する。
  const [, setValueVersion] = useState(0);
  // 入力の有無（「一覧へ戻る」で、入力があるときだけ画面移動の確認を出す。保存で解除）
  const activity = useInputActivity();

  // 表示対象の入力単位が変わったら基本情報と明細を読み直す
  useEffect(() => {
    setEntryDraft(targetEntry);
    setRows(loadDetailRows());
    setValueVersion(0);
  }, [targetEntry]);

  // 入力状況＝反映済（支払画面へ反映済の請求書）は参照専用。
  const readOnly = entryDraft.status === '反映済';

  // 明細が全て支払処理まで進んでいる（支払画面反映済／支払処理申請中／支払処理検印済）入力単位は、
  // 請求側で操作できることが無くなるためフッターの操作ボタン（支払画面へ反映・保存）を
  // 非活性にする。「一覧へ戻る」は画面から抜ける手段のため常に活性のままとする。
  // ステータスは支払側で更新される参照専用の値のため、画面の編集では変わらない。
  const isAllReflected =
    rows.length > 0 &&
    rows.every((row) => isBillingDetailStatusLocked(row.status));

  // 一覧へ戻る：入力があるときだけ画面移動の確認を出してから請求一覧へ（フッター動線の整理「編集アリ→ダイアログ」）
  const handleBack = () =>
    void leaveWithDiscardConfirm(activity.isEdited(), () =>
      backToList('billing-list')
    );

  // 支払画面へ反映：確認してから反映する（トーストは出さない。フッター動線の整理・UI/UX分科会 第4回 決定7）
  const handleReflect = () =>
    void runFooterOperation({
      flow: { confirm: true },
      label: '支払画面へ反映',
      subject: '請求',
      toastText: '',
      // TODO: 支払画面への反映（API連携・未実装）
      perform: activity.reset,
    });

  // 保存：画面に留まり、トーストで知らせる
  const handleSave = () =>
    void runFooterOperation({
      flow: { toast: true },
      label: '保存',
      subject: '請求',
      toastText: '請求を保存しました。',
      // TODO: 請求の保存（API連携・未実装）
      perform: activity.reset,
    });

  return (
    <div
      className="min-w-300 h-full flex flex-col"
      {...activity.captureHandlers}
    >
      <div className="px-3 pt-3 pb-3 flex-1 min-h-0 flex flex-col">
        {/* 画面名はヘッダー（システム名の右）に表示する（データ種別は基本情報で示すため、画面名には付けない。
            ヘッダーメニューのみ「請求詳細(請求EDI)」と区別して表記する） */}
        <ScreenTitle title="請求詳細" />

        {/* 基本情報（請求EDIの受信内容のため参照表示のみ） */}
        <BillingBasicInfoPane entry={entryDraft} />

        {/* 確定（検印）後金額は独立したエリアを設けず、請求明細の合計サマリーバーへまとめる
            （→ 20260821_第31回 決定事項20）。 */}

        {/* 請求明細 */}
        <DetailTable
          rows={rows}
          onRowsChange={setRows}
          onValueChange={() => setValueVersion((prev) => prev + 1)}
          readOnly={readOnly}
        />
      </div>

      {/* フッターエリア（固定） */}
      <div
        data-screen-footer
        className="bg-white border-t border-gray-200 px-3 py-2 sticky bottom-0 z-10 mt-4 min-w-300"
      >
        <div className="flex flex-wrap gap-3 justify-between">
          <div className="flex flex-wrap gap-3">
            <button
              onClick={handleBack}
              className="btn-action-base btn-action-outline"
              aria-label="一覧へ戻る"
            >
              <ArrowLeft className="h-4 w-4" />
              一覧へ戻る
            </button>
            {/* 削除：請求EDIで連携された入力単位は削除できない（決定25）。
                画面内の操作ボタンは表示したまま非活性にする全画面共通の整理（5/22 第5回）に
                合わせ、請求詳細(AIC入力)と同じ位置に常に非活性で置き、理由を表示する。 */}
            <button
              disabled
              className="btn-action-base btn-action-red"
              aria-label="削除"
              title="請求EDIで連携されたデータは削除できません"
            >
              <Trash2 className="h-4 w-4" />
              削除
            </button>
          </div>

          <div className="flex flex-wrap gap-3">
            {/* PPT 業務フロー To-Be ①②：入力内容を対象商流販売店の支払画面へ反映する */}
            <button
              onClick={handleReflect}
              disabled={readOnly || isAllReflected}
              className="btn-action-base btn-action-green"
              aria-label="支払画面へ反映"
            >
              <Check className="h-4 w-4" />
              支払画面へ反映
            </button>
            <button
              onClick={handleSave}
              disabled={readOnly || isAllReflected}
              className="btn-action-base btn-action-blue"
              aria-label="保存"
            >
              <Save className="h-4 w-4" />
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
