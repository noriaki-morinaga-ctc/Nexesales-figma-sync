// 支払根拠資料ペイン（根拠資料登録 ＋ 根拠資料表示 の統合ペイン）
// 支払詳細(自販機)の支払情報カードの「根拠資料」ボタンから開く右ペイン。
// タブ「根拠資料表示」（EvidenceViewerContent）と「根拠資料登録」（本ファイル）を切り替える。
//
// ※ ペインの外枠は共通 RightPane を使わず自前で持つ（Figma Make 版の挙動を維持するため）。
//   RightPane（Radix Sheet）は Esc でペイン自体を閉じるため、ペイン内の拡大表示・
//   インラインプレビューを Esc で閉じる操作と衝突する。また本ペインはヘッダー下からの表示・
//   縦書き付箋での折り畳み・画面幅いっぱいまでの拡張を持つ。
//   画面で1つだけ展開する排他（→ 02 §13.1）は共通フック useExclusivePane で担保する。
import {
  forwardRef,
  useState,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  type Dispatch,
  type SetStateAction,
  type SyntheticEvent,
  type MouseEvent as ReactMouseEvent,
  type DragEvent as ReactDragEvent,
} from 'react';
import {
  X,
  Plus,
  Save,
  Upload,
  FileText,
  FileSpreadsheet,
  FileQuestion,
  MoveHorizontal,
  AlertCircle,
  ZoomIn,
  ZoomOut,
  Download,
  Loader2,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Check,
  CornerUpLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import { ExpandArea } from '@/components/shared/common/ExpandArea';

import { Checkbox } from '@/components/ui/checkbox';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useExclusivePane } from '@/components/ui/use-exclusive-pane';
import { CARD_TITLE_CLASS, SCREEN_TITLE_CLASS } from '@/styles/commonStyles';
import { PdfPreview } from './PdfPreview';
import { DateMonthYearPicker } from '@/components/ui/date-month-year-picker';
import {
  canPreviewEvidence,
  convertToPdf,
  downloadOriginal,
  getMockPreviewForReference,
  initialConvertStatus,
  isImageFileName,
  isPdfFileName,
  type ConvertStatus,
  type ConvertToPdfResult,
} from '@/features/payment/payment-detail-vending/utils';
import {
  EvidenceViewerContent,
  RECEIPT_FORMATS,
  type PaymentStatus,
  type EvidenceUserRole,
  type EvidenceFile,
  type ReceiptFormat,
} from './EvidenceViewerPane';
import {
  allowedEvidenceOperations,
  canChangeUnarrivedState,
  evidencePartialNotice,
  evidenceResolveBlockedReason,
  evidenceUnarrivedResolvedReason,
  initialEvidenceTabOf,
  uploadTabBlockedReason,
  type EvidenceOperationType,
} from '@/features/payment/payment-detail-vending/evidencePermissions';
import {
  isCollectionDateBeforeToday,
  isUnarrivedInvoice,
  roundUnarrivedStateOf,
} from '@/features/payment/payment-detail-vending/evidenceUnarrived';
import {
  canStepReferenceRound,
  checkedInReferenceRounds,
  clearSlotAt,
  isLockedByResolved,
} from '@/features/payment/payment-detail-vending/evidencePaneRules';
import { UnarrivedBadge } from '@/features/payment/shared/payment-detail/UnarrivedBadge';

// 文字の上下の位置の補正（2026-11-13 の Figma コメント B-2「文字が微妙に上に寄っている」）。
// メイリオは文字が字面の枠の上に寄って見えるため、画素で測って上下の余白がそろうように下げる。
//  バッジ・小さいボタン … 上の余白を 0.03125rem 増やし、下を同じだけ減らす（高さは変えない）
//  高さが決まったボタン（btn-action-base）… 補正しない（100〜150% の表示で上下の余白が同じと測れたため。
//    0.03125rem 下げると 100% の表示で 1px 下に寄る）
//  小さい青枠のボタン（btn-toolbar-outline）… 文字だけを 0.0625rem 下げる。
//    btn-toolbar-outline の余白は共通の CSS（globals.css）で決まり、className の余白では変わらないため
const BADGE_PAD_Y_CLASS = 'pt-[0.15625rem] pb-[0.09375rem]';
const TOOLBAR_BUTTON_LABEL_NUDGE_CLASS = 'translate-y-[0.0625rem]';

// 流用のエリアの手順の見出し「① 流用元の支払回数を選択」「② 流用する資料を選択」。
// 大きさ・太さは項目名（FORM_LABEL_CLASS：14px・太字）と同じにし、色は黒（ペインのほかの黒字の見出しと同じ text-gray-900）にする
const STEP_LABEL_CLASS = 'text-sm font-bold text-gray-900';

// 流用元の支払回数のカルーセルの左右のボタン（ご提示いただいた HTML の案：白地・灰色の枠）
const CAROUSEL_BUTTON_CLASS =
  'flex h-7 w-6 shrink-0 items-center justify-center rounded border border-gray-300 bg-white text-gray-600 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white';

// 流用対象根拠資料の［すべて選択］／［すべて解除］は、画面設計標準の小さい青枠のボタン（btn-toolbar-outline）を使う

// 全角スペース（テンプレートリテラル内の全角スペースは no-irregular-whitespace の対象になるため定数で埋め込む）
const FW_SPACE = '\u3000';

// 1枠ぶんの状態
export interface EvidenceSlot {
  fileName: string;
  updatedAt: string;
  uploaded: boolean;
  size?: number;
  // D1: プレビュー（PDF）とダウンロード（原本）を分ける
  //  slotId         … 非同期の変換結果を書き戻すための識別子
  //  originalUrl    … 原本（アップロードされたままのファイル）。DLはこれを渡す
  //  pdfPreviewUrl  … 変換後PDF（プレビュー専用）
  //  convertStatus  … 変換の状態
  slotId?: string;
  originalUrl?: string;
  pdfPreviewUrl?: string;
  convertStatus?: ConvertStatus;
  memo?: string;
  // 行ごとの属性（2026-09-08 修正指示1：全請求書共通 → 請求書ごと）
  //  notReceived    … 未着（請求書）。ONのとき選択したファイルは代替証憑
  //  collectionDate … 回収予定日（未着のときのみ意味を持つ）
  //  receiptFormat  … 受領形態（請求書のみ）
  //  issueDate      … 発行日（請求書のみ）
  notReceived?: boolean;
  collectionDate?: string;
  receiptFormat?: ReceiptFormat;
  issueDate?: string;
  // 流用元の資料のキー（前月支払の根拠資料の ID）。流用で入れた欄だけが持つ。
  // 同じ支払回数で同じ資料を 2 回流用しないよう、流用済みの判定に使う（2026-11-20 共通セッション 決定 No.11・12）
  reuseSourceId?: string;
}

// 各セクション（請求書・覚書・契約書・見積書・稟議書）の枠一覧の setState
type SlotSetter = Dispatch<SetStateAction<EvidenceSlot[]>>;

const emptySlot = (): EvidenceSlot => ({
  fileName: '',
  updatedAt: '',
  uploaded: false,
  memo: '',
  notReceived: false,
  collectionDate: '',
  issueDate: '',
});

// 1ファイルのサイズの上限（システム設定 SYS-015。基本設計の仮の値）。
// 上限を超えるファイルは選択時に受け付けない（表示と判定を同じ値にする）。
// 2026-11-20 共通セッションの決定 No.9（上限超過時もアップロード可能）とは違う形で、
// 2026-11-26 の判断で残した（お客さまへの説明が要る）
const MAX_FILE_MB = 30;
const MAX_FILE_BYTES = MAX_FILE_MB * 1024 * 1024;

const formatSize = (bytes?: number) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

// 上限を超えるファイルを除き、超えたものは文言にする（ドロップの欄で使う）
const filterBySize = (files: File[]): { ok: File[]; rejected: string[] } => {
  const ok: File[] = [];
  const rejected: string[] = [];
  for (const f of files) {
    if (f.size > MAX_FILE_BYTES) {
      rejected.push(
        `${f.name}：${formatSize(f.size)} は上限（${MAX_FILE_MB}MB）を超えています`
      );
    } else {
      ok.push(f);
    }
  }
  return { ok, rejected };
};
// 登録の擬似待ち時間（モック専用）。実装版では登録 API の応答に置き換わる
const MOCK_REGISTER_DELAY_MS = 1500;

// D3: プレビュー可否は拡張子ではなく canPreviewEvidence()（変換後PDF or PDF・画像原本）で判定する。
// 旧 canPreview（Office拡張子を可としていた判定）は実挙動と合わないため廃止した。

// D1: スロットが持つ blob URL を解放する。
// pdfPreviewUrl はモックではバンドル同梱のサンプルPDF（blob URLではない）ため解放しない。
// 実装版でサーバー生成のURLに変わった場合も、解放要否の判断はここに集約する。
const revokeSlotUrls = (slot: EvidenceSlot) => {
  if (slot.originalUrl) URL.revokeObjectURL(slot.originalUrl);
};

const iconForFile = (fileName: string) => {
  if (/\.(xlsx?|xls)$/i.test(fileName)) return FileSpreadsheet;
  if (/\.pdf$/i.test(fileName)) return FileText;
  if (/\.(jpe?g|png|svg|gif|webp)$/i.test(fileName)) return FileText;
  return FileQuestion;
};

// その他根拠資料の欄の数は上限を設けない（基本設計の決定）
// その他根拠資料の区分は固定（修正指示4）。表示タブの EVIDENCE_KINDS と同じ文言。
const OTHER_DOC_KIND = 'その他の資料';

export interface RegisteredEvidence {
  kind: string;
  fileName: string;
  memo?: string;
  // D1: 表示タブ（EvidenceFile）へ原本・変換後PDF・変換状態を引き継ぐ
  originalUrl?: string;
  pdfPreviewUrl?: string;
  convertStatus?: ConvertStatus;
  receiptFormat?: ReceiptFormat;
  issueDate?: string;
  // 未着（代替証憑）とその回収予定日。請求書のみ
  notReceived?: boolean;
  collectionDate?: string;
  // 流用元の資料のキー（流用で入れた資料だけ。決定 No.11・12）
  reuseSourceId?: string;
}

// ペインの入力を確定するときの中身（2026-11-20 共通セッション 決定 No.6・7）。
//  ・通常時（検印済でない支払）… 親画面（支払詳細）の［保存］で確定する（commitForSave）
//  ・検印後（検印済の支払）   … 例外として、ペイン内の［登録］で確定する（onCommit）
//  added      … 足す資料
//  deletedIds … 消す資料（表示タブで削除した資料）
//  resolved   … 正式証憑格納済にする（true）／未着に戻す（false）。変えないときは undefined（検印後だけ）
export interface EvidenceCommit {
  added: RegisteredEvidence[];
  deletedIds: string[];
  resolved?: boolean;
}

// 親画面から呼ぶ操作（親画面の［保存］で、ペインの入力を確定する）
export interface EvidenceUploadPaneHandle {
  // 入力を確かめ、確定する中身を返してペインの入力を空にする。
  // 入力に誤りがあればエラーをペインに出して null を返す（親画面は保存しない）
  commitForSave: () => EvidenceCommit | null;
}

// ─── SlotPreviewOverlay ────────────────────────────────────────────────────────
// アップロードタブのインラインプレビュー。PDF=embed スクロール、画像=drag ズーム、その他=DL案内
interface SlotPreviewOverlayProps {
  slot: EvidenceSlot;
  onClose: () => void;
}

function SlotPreviewOverlay({ slot, onClose }: SlotPreviewOverlayProps) {
  const [zoomScale, setZoomScale] = useState(1);
  const [fitScale, setFitScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
  } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // D4: 変換後PDF → PDF原本 → 画像原本 の順で表示する
  const pdfUrl =
    slot.pdfPreviewUrl ??
    (slot.originalUrl && isPdfFileName(slot.fileName)
      ? slot.originalUrl
      : undefined);
  const imageUrl =
    slot.originalUrl && isImageFileName(slot.fileName)
      ? slot.originalUrl
      : undefined;
  const fileIsImage = !!imageUrl;
  const fileIsPreviewable = !!pdfUrl || fileIsImage;
  const isConverting = slot.convertStatus === 'converting';
  // 変換後PDFを表示しているときだけ注記を出す（PDF原本・画像には当たらない）
  const showsConvertedPdf = !!slot.pdfPreviewUrl;

  const FileIcon = iconForFile(slot.fileName);

  // ESC で閉じる
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  // Ctrl+ホイールでズーム（画像のみ）
  useEffect(() => {
    if (!fileIsImage) return;
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoomScale((z) =>
        Math.min(5, Math.max(fitScale, z + (e.deltaY < 0 ? 0.2 : -0.2)))
      );
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [fileIsImage, fitScale]);

  // パン
  useEffect(() => {
    if (!isPanning) return;
    const onMove = (e: MouseEvent) => {
      const st = panStartRef.current;
      if (!st) return;
      setPanOffset({
        x: st.ox + (e.clientX - st.x),
        y: st.oy + (e.clientY - st.y),
      });
    };
    const onUp = () => {
      panStartRef.current = null;
      setIsPanning(false);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isPanning]);

  useEffect(() => {
    if (zoomScale <= fitScale) setPanOffset({ x: 0, y: 0 });
  }, [zoomScale, fitScale]);

  const handleImageLoad = useCallback((e: SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const c = containerRef.current;
    if (!c) return;
    const scale = Math.min(
      c.clientWidth / img.naturalWidth,
      c.clientHeight / img.naturalHeight,
      1
    );
    setFitScale(scale);
    setZoomScale(scale);
    setPanOffset({ x: 0, y: 0 });
  }, []);

  return (
    <div className="absolute inset-0 z-20 flex flex-col bg-black/90">
      {/* コントロールバー */}
      <div className="flex items-center gap-2 shrink-0 bg-gray-900 px-3 py-2">
        <FileIcon
          className="h-4 w-4 text-blue-400 shrink-0"
          aria-hidden="true"
        />
        <span
          className="min-w-0 flex-1 truncate text-sm font-bold text-white"
          title={slot.fileName}
        >
          {slot.fileName}
        </span>
        {fileIsImage && (
          <>
            <button
              type="button"
              onClick={() => setZoomScale((z) => Math.max(fitScale, z - 0.25))}
              disabled={zoomScale <= fitScale}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-gray-800 hover:bg-white disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="縮小"
              title="縮小"
            >
              <ZoomOut className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setZoomScale((z) => Math.min(5, z + 0.25))}
              disabled={zoomScale >= 5}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-gray-800 hover:bg-white disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="拡大"
              title="拡大"
            >
              <ZoomIn className="h-4 w-4" aria-hidden="true" />
            </button>
          </>
        )}
        {/* D5: プレビューがPDFでも、DLは常に原本を渡す */}
        {slot.originalUrl && (
          <button
            type="button"
            onClick={() => downloadOriginal(slot.originalUrl!, slot.fileName)}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-gray-800 hover:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="原本をダウンロード"
            title="原本をダウンロード"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-gray-800 hover:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          aria-label="閉じる（ESC）"
          title="閉じる（ESC）"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* プレビュー本体 */}
      <div
        ref={containerRef}
        className={`relative flex-1 overflow-hidden bg-gray-800 ${
          fileIsImage && isPanning
            ? 'cursor-grabbing'
            : fileIsImage
              ? 'cursor-grab'
              : ''
        }`}
        // ×ボタン・ESC に加え、背景クリックでも閉じる（プレビュー表示中は操作と区別するため対象外）
        onClick={fileIsPreviewable ? undefined : onClose}
      >
        {pdfUrl ? (
          <PdfPreview src={pdfUrl} fileName={slot.fileName} />
        ) : imageUrl ? (
          // 画像：left-top アライン、drag でパン、Ctrl+ホイールでズーム
          // 規約例外（可変サイズの画像）：大きさが画像ごとに違うため width／height は付けず、枠の大きさを CSS で決める
          <img
            loading="lazy"
            src={imageUrl}
            alt={`${slot.fileName} のプレビュー`}
            className="absolute max-h-none max-w-none origin-top-left select-none bg-white shadow-md"
            // 位置・倍率はパン／ズーム操作から JS で算出する（inline style 例外：JS動的計算値）
            style={{
              top: panOffset.y,
              left: panOffset.x,
              transform: `scale(${zoomScale})`,
            }}
            draggable={false}
            onLoad={handleImageLoad}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => {
              e.preventDefault();
              panStartRef.current = {
                x: e.clientX,
                y: e.clientY,
                ox: panOffset.x,
                oy: panOffset.y,
              };
              setIsPanning(true);
            }}
          />
        ) : isConverting ? (
          // D4: 変換中
          <div
            className="flex h-full flex-col items-center justify-center gap-3 text-gray-300"
            onClick={onClose}
          >
            <Loader2
              className="h-8 w-8 animate-spin text-blue-400"
              aria-hidden="true"
            />
            <p className="text-sm">PDF変換中…</p>
          </div>
        ) : (
          // D4: 変換不可（プレビュー非対応）。D5: DLは原本を渡す
          <div
            className="flex h-full flex-col items-center justify-center gap-3 text-gray-400"
            onClick={onClose}
          >
            <FileQuestion className="h-8 w-8" aria-hidden="true" />
            <p className="text-sm text-center">プレビュー非対応</p>
            {slot.originalUrl && (
              <a
                href={slot.originalUrl}
                download={slot.fileName}
                className="flex items-center gap-1.5 rounded-lg border border-gray-500 px-3 py-1.5 text-xs text-gray-300 hover:border-gray-400 hover:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                onClick={(e) => e.stopPropagation()}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                原本をダウンロード
              </a>
            )}
          </div>
        )}
      </div>
      <p className="shrink-0 bg-gray-900 px-3 py-1 text-center text-xs text-gray-400">
        {/* D6: 変換PDFを見せているときは体裁が原本と異なりうることを明示する */}
        {showsConvertedPdf &&
          'プレビューはPDF変換後の内容です。原本と体裁が異なる場合があります。　'}
        ESC で閉じる
        {fileIsImage &&
          zoomScale > fitScale &&
          `${FW_SPACE}（${Math.round(zoomScale * 100)}%）`}
      </p>
    </div>
  );
}

// 登録処理中の支払回数の入力（登録ボタン押下時の内容）
interface RegisteringInput {
  invoiceSlots: EvidenceSlot[];
  contractSlots: EvidenceSlot[];
  quotationSlots: EvidenceSlot[];
  approvalSlots: EvidenceSlot[];
  otherSlots: EvidenceSlot[];
}

// ─── 資料区分のファイルの欄（ご提示いただいた HTML の案の形。Figma コメント A-1 の ASD の結論「ご提示いただいた HTML の案の仕様を踏襲」） ───
// 選んだファイルを上に並べ、その下に「ドラッグ＆ドロップの欄＋［追加］」を 1 本だけ置く。
// ドロップは資料区分の欄のどこでも受け付け、追加バーを強調する（ご提示いただいた HTML の案のとおり）。
// ファイル名の行の右には、ご提示いただいた HTML の案のとおりダウンロード・選択取消を並べる。
// 備考は常に出す（ASD の結論：常時表示）。ご提示いただいた HTML の案の吹き出しのアイコンでの開閉は、
// 画面設計標準 3.9 のアイコンの一覧に吹き出しが無いため置かない。
// 未着・受領形態・発行日（請求書）は、ファイルを選んだ後だけ、ファイル名の下にまとめて出す（ご提示いただいた HTML の案）。
//  未着 ON のときは受領形態・発行日を出さず、回収予定日を出す（2026-10-18 決定。ご提示いただいた HTML の案には回収予定日が無いため足す）。
//  項目名・入力欄の大きさは画面設計標準（3.7 の文字の大きさ、TEXT_INPUT_CLASS と同じ高さの年月日の入力）のままにし、
//  ペインの幅で 1 行に入りきらないときは折り返す
export type SlotFields = 'invoice';
export type SlotFieldPatch = Partial<
  Pick<
    EvidenceSlot,
    'notReceived' | 'collectionDate' | 'receiptFormat' | 'issueDate'
  >
>;

const MEMO_MAX_LENGTH = 200;

// ファイルの行の小さいボタン（ダウンロード・選択取消。行内の操作ボタンはアイコンのみ：画面設計標準 3.9）
const FILE_ICON_BUTTON_CLASS =
  'shrink-0 rounded p-1 text-gray-500 hover:bg-gray-200 hover:text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-40';

// 未着・受領形態・発行日のまとまりの項目（ご提示いただいた HTML の案の縦線の区切り）
const META_ITEM_CLASS =
  'flex shrink-0 items-center gap-2 border-l border-gray-300 px-3 first:border-l-0 first:pl-0';
// 項目名・値の文字は、同じペインの表示タブ（EvidenceViewerPane.tsx の情報行の「受領形態:」「発行日:」と値）に合わせる
// （項目名は 12px・text-muted-foreground、値・選択肢は 12px・text-gray-800）
const META_LABEL_CLASS = 'text-xs whitespace-nowrap text-muted-foreground';
const META_VALUE_CLASS = 'text-xs whitespace-nowrap text-gray-800';

interface InvoiceMetaRowProps {
  slot: EvidenceSlot;
  disabled: boolean;
  isNotReceivedLocked: boolean;
  onFieldChange: (patch: SlotFieldPatch) => void;
}

function InvoiceMetaRow({
  slot,
  disabled,
  isNotReceivedLocked,
  onFieldChange,
}: InvoiceMetaRowProps) {
  const uid = useId();
  const notReceived = !!slot.notReceived;
  const notReceivedId = `${uid}-not-received`;
  const collectionDateId = `${uid}-collection-date`;
  const issueDateId = `${uid}-issue-date`;
  const receiptFormatLabelId = `${uid}-receipt-format`;
  return (
    // ペインのいつもの幅でも 1 行に入りきらないため、1 行目＝未着｜受領形態（未着のときは未着｜回収予定日）、
    // 2 行目＝発行日の 2 行に分ける（折り返しで発行日の開始位置がずれないよう、行を分けて左端をそろえる）。
    // 左の開始位置は、ファイル名の行（枠の内側 0.25rem＋0.375rem）・備考とそろえる
    <div className="mt-1 flex flex-col gap-1.5 rounded bg-gray-50 px-1.5 py-1.5">
      <div className="flex items-center">
        <div className={META_ITEM_CLASS}>
          <Checkbox
            id={notReceivedId}
            checked={notReceived}
            onCheckedChange={(checked) =>
              onFieldChange(
                checked === true
                  ? {
                      notReceived: true,
                      receiptFormat: undefined,
                      issueDate: '',
                    }
                  : { notReceived: false, collectionDate: '' }
              )
            }
            disabled={disabled || isNotReceivedLocked}
            className="border-gray-400"
          />
          <label
            htmlFor={notReceivedId}
            className={`${META_VALUE_CLASS} ${disabled || isNotReceivedLocked ? '' : 'cursor-pointer'}`}
          >
            未着
          </label>
        </div>
        {notReceived ? (
          <div className={META_ITEM_CLASS}>
            <label htmlFor={collectionDateId} className={META_LABEL_CLASS}>
              回収予定日
            </label>
            <DateMonthYearPicker
              id={collectionDateId}
              ariaLabel="回収予定日"
              value={slot.collectionDate ?? ''}
              onChange={(v) => onFieldChange({ collectionDate: v })}
              disabled={disabled}
              clearable
            />
          </div>
        ) : (
          <>
            <div className={META_ITEM_CLASS}>
              <span id={receiptFormatLabelId} className={META_LABEL_CLASS}>
                受領形態
              </span>
              {/* 受領形態はラジオボタンで選ぶ（ご提示いただいた HTML の案のつながった切り替えボタンは採らない） */}
              <div
                role="radiogroup"
                aria-labelledby={receiptFormatLabelId}
                className="flex items-center gap-3"
              >
                {RECEIPT_FORMATS.map((f) => (
                  <label
                    key={f}
                    className={`flex items-center gap-1.5 ${META_VALUE_CLASS} ${
                      disabled ? '' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`${uid}-receipt-format-radio`}
                      value={f}
                      checked={slot.receiptFormat === f}
                      onChange={() => onFieldChange({ receiptFormat: f })}
                      disabled={disabled}
                      className="h-4 w-4 accent-brand-blue"
                    />
                    {f}
                  </label>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
      {!notReceived && (
        <div className="flex items-center gap-2">
          <label htmlFor={issueDateId} className={META_LABEL_CLASS}>
            発行日
          </label>
          <DateMonthYearPicker
            id={issueDateId}
            ariaLabel="発行日"
            value={slot.issueDate ?? ''}
            onChange={(v) => onFieldChange({ issueDate: v })}
            disabled={disabled}
            clearable
          />
        </div>
      )}
    </div>
  );
}

interface EvidenceFileBoxProps {
  slot: EvidenceSlot;
  disabled: boolean;
  onClear: () => void;
  onMemoChange: (val: string) => void;
  onPreview: (slot: EvidenceSlot) => void;
  fields?: SlotFields;
  onFieldChange?: (patch: SlotFieldPatch) => void;
  // 未着ON時にファイル名の前へ出す印（「代替証憑」）
  altLabel?: string;
  isNotReceivedLocked?: boolean;
}

// 選んだ 1 ファイル（ご提示いただいた HTML の案の枠：ファイル名の行 ＋ 未着・受領形態・発行日（請求書）＋ 備考）
function EvidenceFileBox({
  slot,
  disabled,
  onClear,
  onMemoChange,
  onPreview,
  fields,
  onFieldChange,
  altLabel,
  isNotReceivedLocked = false,
}: EvidenceFileBoxProps) {
  const memoId = useId();
  // D3: プレビュー可否は「変換後PDFがある」または「PDF・画像の原本がある」で判定する
  const previewable = canPreviewEvidence(slot);
  const FileIcon = iconForFile(slot.fileName);
  const isConverting = slot.convertStatus === 'converting';
  const previewTitle = previewable
    ? `${slot.fileName}（クリックしてプレビュー）`
    : isConverting
      ? 'PDF変換中です'
      : `${slot.fileName}（プレビュー非対応）`;
  const memo = slot.memo ?? '';
  return (
    <div className="rounded-md border border-gray-200 px-1 pt-1 pb-1.5">
      <div className="flex items-center gap-1.5 rounded px-1.5 py-0.5 hover:bg-slate-100">
        {altLabel && slot.notReceived && (
          <span
            className={`shrink-0 rounded bg-red-600 px-2 text-xs font-bold text-white ${BADGE_PAD_Y_CLASS}`}
          >
            {altLabel}
          </span>
        )}
        <button
          type="button"
          onClick={() => {
            if (previewable) onPreview(slot);
          }}
          disabled={!previewable}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-default"
          title={previewTitle}
        >
          <FileIcon
            className={`h-4 w-4 shrink-0 ${previewable ? 'text-brand-blue' : 'text-gray-500'}`}
            aria-hidden="true"
          />
          <span
            className={`min-w-0 truncate text-sm font-bold ${previewable ? 'text-brand-blue hover:underline' : 'text-gray-900'}`}
          >
            {slot.fileName}
          </span>
          {/* D4: 変換ステータス */}
          {isConverting && (
            <span className="flex shrink-0 items-center gap-1 rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-700">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              変換中
            </span>
          )}
          {slot.convertStatus === 'failed' && (
            <span className="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">
              プレビュー非対応
            </span>
          )}
        </button>
        {/* D5: プレビューの可否によらず、原本はいつでもダウンロードできる（原本が無いモックのデータは押せない） */}
        <button
          type="button"
          onClick={() => {
            if (slot.originalUrl)
              downloadOriginal(slot.originalUrl, slot.fileName);
          }}
          disabled={!slot.originalUrl}
          className={FILE_ICON_BUTTON_CLASS}
          aria-label="原本をダウンロード"
          title={
            slot.originalUrl
              ? '原本をダウンロード'
              : 'モックデータのため原本ファイルなし'
          }
        >
          <Download className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onClear}
          disabled={disabled}
          className={FILE_ICON_BUTTON_CLASS}
          aria-label="選択を取り消す"
          title="選択を取り消す"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {fields === 'invoice' && onFieldChange && (
        <InvoiceMetaRow
          slot={slot}
          disabled={disabled}
          isNotReceivedLocked={isNotReceivedLocked}
          onFieldChange={onFieldChange}
        />
      )}
      {/* 備考（常に出す。ASD の結論） */}
      <div className="mt-1.5 px-1.5">
        <label
          htmlFor={memoId}
          className="mb-1 block text-xs font-bold text-gray-500"
        >
          備考（添付理由・補足）
        </label>
        <Textarea
          id={memoId}
          value={memo}
          onChange={(e) => onMemoChange(e.target.value)}
          disabled={disabled}
          rows={2}
          maxLength={MEMO_MAX_LENGTH}
          placeholder="例）請求金額が見積と異なるため、差額の内訳を別紙で添付"
          className="min-h-0 resize-y border-gray-400 bg-white px-2 py-1 text-xs text-gray-800 focus:border-blue-500 md:text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 disabled:bg-gray-100 disabled:text-gray-400"
        />
        <p className="mt-0.5 text-right text-xs text-gray-400">
          {memo.length} / {MEMO_MAX_LENGTH}
        </p>
      </div>
    </div>
  );
}

interface KindFileSectionProps {
  slots: EvidenceSlot[];
  disabled: boolean;
  // 非活性の理由（追加バーのマウスオーバー）
  disabledReason?: string;
  onAddFiles: (files: File[]) => void;
  onClearAt: (index: number) => void;
  onMemoChangeAt: (index: number, val: string) => void;
  onPreview: (slot: EvidenceSlot) => void;
  fields?: SlotFields;
  onFieldChangeAt?: (index: number, patch: SlotFieldPatch) => void;
  altLabel?: string;
  isNotReceivedLocked?: boolean;
}

function KindFileSection({
  slots,
  disabled,
  disabledReason,
  onAddFiles,
  onClearAt,
  onMemoChangeAt,
  onPreview,
  fields,
  onFieldChangeAt,
  altLabel,
  isNotReceivedLocked,
}: KindFileSectionProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  // ドラッグ中か（子の要素の出入りでちらつかないよう、入った回数で数える）
  const [dragDepth, setDragDepth] = useState(0);
  const isDragOver = dragDepth > 0 && !disabled;
  const isFileDrag = (e: ReactDragEvent) =>
    Array.from(e.dataTransfer?.types ?? []).includes('Files');
  const pickedCount = slots.filter((s) => s.fileName).length;
  // 上限を超えて受け付けなかったファイルの文言（次にファイルを選んだときに消す）
  const [rejected, setRejected] = useState('');
  const acceptFiles = (files: File[]) => {
    const { ok, rejected: rej } = filterBySize(files);
    setRejected(rej.length > 0 ? rej.join('\n') : '');
    if (ok.length > 0) onAddFiles(ok);
  };
  return (
    <div
      className="flex flex-col gap-1.5"
      onDragEnter={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        setDragDepth((d) => d + 1);
      }}
      onDragOver={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
      }}
      onDragLeave={() => setDragDepth((d) => Math.max(0, d - 1))}
      onDrop={(e) => {
        if (!isFileDrag(e)) return;
        e.preventDefault();
        setDragDepth(0);
        if (disabled) return;
        const files = Array.from(e.dataTransfer.files ?? []) as File[];
        if (files.length > 0) acceptFiles(files);
      }}
    >
      {slots.map((slot, i) =>
        slot.fileName ? (
          <EvidenceFileBox
            key={slot.slotId ?? `${i}-${slot.fileName}`}
            slot={slot}
            disabled={disabled}
            onClear={() => onClearAt(i)}
            onMemoChange={(val) => onMemoChangeAt(i, val)}
            onPreview={onPreview}
            fields={fields}
            onFieldChange={
              onFieldChangeAt ? (patch) => onFieldChangeAt(i, patch) : undefined
            }
            altLabel={altLabel}
            isNotReceivedLocked={isNotReceivedLocked}
          />
        ) : null
      )}
      {/* 追加バー（ドラッグ＆ドロップの欄と［追加］を一体にした 1 本。ご提示いただいた HTML の案）。
          ［追加］は画面上のサブ操作（添付資料登録）のため、画面設計標準 3.8 No.6 の青枠のボタン（btn-toolbar-outline）にする */}
      <div
        className={`flex items-center gap-2 rounded-md border-2 py-1.5 pr-1.5 pl-3 transition-colors ${
          disabled
            ? 'border-dashed border-gray-300 bg-gray-100'
            : isDragOver
              ? 'border-solid border-brand-blue bg-blue-100'
              : 'border-dashed border-blue-300 bg-blue-50/50'
        }`}
        title={disabled ? disabledReason : undefined}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []) as File[];
            if (files.length > 0) acceptFiles(files);
            e.target.value = '';
          }}
        />
        <Upload
          className={`h-4 w-4 shrink-0 ${isDragOver ? 'text-blue-700' : 'text-gray-400'}`}
          aria-hidden="true"
        />
        <span
          className={`min-w-0 flex-1 truncate text-sm ${
            isDragOver ? 'font-bold text-blue-700' : 'text-gray-500'
          }`}
        >
          ここにファイルをドラッグ＆ドロップ、または
        </span>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
          title={disabled ? disabledReason : undefined}
          className="btn-toolbar-outline shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span className={TOOLBAR_BUTTON_LABEL_NUDGE_CLASS}>追加</span>
        </button>
      </div>
      {/* ファイルの数と大きさの上限の案内（ファイルを選ぶまで。ご提示いただいた HTML の案の文言） */}
      {pickedCount === 0 && (
        <p className="-mt-1 text-right text-xs text-gray-500">
          複数ファイル選択可 / 1件 {MAX_FILE_MB}MB まで
        </p>
      )}
      {/* 上限を超えて受け付けなかったファイル（今日直す前のモックと同じ書き方） */}
      {rejected && (
        <p className="flex items-start gap-1 text-xs whitespace-pre-line text-red-600">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {rejected}
        </p>
      )}
    </div>
  );
}

// ─── 欄の登録状態 ──────────────────────────────────────────────────────────────
// 登録済｜未着（代替証憑だけ。請求書）｜未登録
type StoredState = '登録済' | '未着' | '未登録';

const STORED_BADGE_CLASS: Record<StoredState, string> = {
  登録済: 'bg-green-100 text-green-800',
  未着: 'bg-orange-100 text-orange-700',
  未登録: 'bg-red-100 text-red-700',
};

// 状態別の案内（未着：MSG-I-121／未登録：MSG-I-118）。
// 登録状態のバッジと案内は、支払申請で必須の請求書・見積書だけに出す（2026-11-10 Q08）。
// 登録済の案内（MSG-I-117「…は登録済みです。追加登録する場合のみ再度アップロードしてください。」）は廃止（Figma コメント A-1）。
//  未着は、検印前は代替証憑を削除して登録し直す、検印済は正式な資料を登録し、そろったら正式証憑格納済にする
const storedGuideOf = (kind: string, state: StoredState, isSealed = false) => {
  switch (state) {
    case '登録済':
      return '';
    case '未着':
      return isSealed
        ? `${kind}は代替証憑だけが登録されています。正式な${kind}を受領した場合は登録し、全ての資料がそろったら［正式証憑格納］を押してください。`
        : `${kind}は代替証憑だけが登録されています。正式な${kind}を受領した場合、代替証憑を削除して正式な${kind}を登録してください。`;
    default:
      // 未登録の案内（MSG-I-118「…は未登録です。」）は出さない（B-7。見出しの行の「未登録」のバッジで分かる）
      return '';
  }
};

// 資料区分のタブの「必須」と、タブの中の見出しの行の登録状態に使う小さいバッジ。
// 文字の大きさは画面設計標準の許容サイズ（01_design-tokens.md）の text-xs（12px）にする。
// タブの並べ方：1 段目＝資料区分名＋「必須」（請求書・見積書だけ。「任意」は出さない）、2 段目＝未登録件数（● N件／-）
//  必須     … 支払申請のときに必要な請求書・見積書だけ（基本設計 補足_必須任意と登録処理中の動き「1.」。Figma コメント A-6）
//  登録状態 … 支払申請で必須の請求書・見積書だけ（2026-11-10 Q08）。請求書の「未着」は出さない（確認ページ Q12）
// 非活性のタブ（検印済の請求書以外）でも読めるよう、タブ全体もバッジも薄くしない（非活性はタブ名の灰色で示す）
const TAB_BADGE_CLASS = 'inline-flex h-4 items-center px-1 text-xs font-bold';

// ─── ペイン開閉のショートカット（基本設計 5.項目一覧「支払根拠資料」） ─────────────
// Ctrl+Alt+← でペインを開く（折りたたみ中は展開、×で閉じた後は開き直す）、Ctrl+Alt+→ で折りたたむ。
// 一度ペインを開いた後から使える。キーを変える場合はこの定数と判定だけを直す。
const PANE_OPEN_SHORTCUT_LABEL = 'Ctrl+Alt+←';
const PANE_OPEN_SHORTCUT_ARIA = 'Control+Alt+ArrowLeft';
const PANE_COLLAPSE_SHORTCUT_LABEL = 'Ctrl+Alt+→';
const PANE_COLLAPSE_SHORTCUT_ARIA = 'Control+Alt+ArrowRight';
const isCtrlAlt = (e: KeyboardEvent) =>
  e.ctrlKey && e.altKey && !e.shiftKey && !e.metaKey;
const isPaneOpenShortcut = (e: KeyboardEvent) =>
  isCtrlAlt(e) && e.key === 'ArrowLeft';
const isPaneCollapseShortcut = (e: KeyboardEvent) =>
  isCtrlAlt(e) && e.key === 'ArrowRight';

// ペインのタブ（左：アップロード、右：表示）
export const EVIDENCE_TABS = ['登録', '表示'] as const;
export type EvidenceTab = (typeof EVIDENCE_TABS)[number];

// ─── Props ────────────────────────────────────────────────────────────────────
interface EvidenceUploadPaneProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  openNonce?: number;
  paymentSlipNo: string;
  paymentRound: number;
  // 検印後（検印済の支払）に、ペイン内の［登録］で確定したとき（決定 No.7）。
  // 通常時は親画面の［保存］から EvidenceUploadPaneHandle.commitForSave で確定する（決定 No.6）
  onCommit?: (change: EvidenceCommit, round: number) => void;
  evidenceFiles?: EvidenceFile[];
  // 支払回数が正式証憑格納済か（支払回数単位。2026-11-05 共通セッション）
  isUnarrivedResolved?: boolean;
  onTimestamped?: (id: string, timestampedAt: string) => void;
  status?: PaymentStatus;
  role?: EvidenceUserRole;
  // 開いたときに表示するタブ。省略時は支払のステータスとアップロードタブの活性で決める（initialEvidenceTabOf）
  defaultTab?: EvidenceTab;
}

// ─── 流用 ─────────────────────────────────────────────────────────────────────
// 流用元の候補は、前月支払の支払回数のうち検印済のものだけ（2026-11-20 共通セッション 決定 No.5）。
// 支払回数はプルダウンではなくボタンで選び、入りきらないときは左右のボタンで送る（Figma コメント A-2）。
// 「●年●月」は出さない（同 A-2）。
interface ReferenceRound {
  round: number;
  status: PaymentStatus;
}

// 前月支払の支払回数（モック）。3回目・7回目は検印済まで進んでいないため、流用元の候補に出さない
const PREVIOUS_MONTH_ROUNDS: readonly ReferenceRound[] = [
  { round: 1, status: '検印済' },
  { round: 2, status: '検印済' },
  { round: 3, status: '検印待ち' },
  { round: 4, status: '検印済' },
  { round: 5, status: '検印済' },
  { round: 6, status: '検印済' },
  { round: 7, status: '承認待ち' },
  { round: 8, status: '検印済' },
  { round: 9, status: '検印済' },
];
// 流用元の候補（検印済の支払回数だけ。決定 No.5）。
// モックで候補 0 件の見え方を確かめるため、URL に ?prevRounds=none を付けると候補を 0 件にする（B-10。既存のサンプルは崩さない）
const referenceRoundsOf = (search: string): number[] =>
  new URLSearchParams(search).get('prevRounds') === 'none'
    ? []
    : checkedInReferenceRounds(PREVIOUS_MONTH_ROUNDS);
// 画面を開いたときの URL で 1 回だけ決める（画面を開いている間は変わらない）
const REFERENCE_ROUNDS = referenceRoundsOf(
  typeof window === 'undefined' ? '' : window.location.search
);

// 流用対象根拠資料のモックデータ（支払回数 → ファイル一覧）。
// id は流用元の資料のキー（前月支払の根拠資料の ID）。流用済みの判定に使う（決定 No.11・12）
interface ReferenceFileSummary {
  id: string;
  kind: string;
  fileName: string;
}

// 1・2回目以外の支払回数の資料（モック。見積書とその他の資料の 2 件）
const referenceFilesOfOtherRound = (round: number): ReferenceFileSummary[] => [
  {
    id: `prev-r${round}-q1`,
    kind: '見積書',
    fileName: `見積書_ロケ運転費_サンプルベンディング東_202504_${round}回目.pdf`,
  },
  {
    id: `prev-r${round}-o1`,
    kind: 'その他の資料',
    fileName: `ロケ運転費台帳_202504_${round}回目.xlsx`,
  },
];

const REFERENCE_FILES_MOCK: Record<number, ReferenceFileSummary[]> = {
  // 流用対象は 覚書・契約書・見積書・稟議書・その他の資料（回答B-4）。請求書は毎月届くため対象外。
  1: [
    {
      id: 'prev-r1-c1',
      kind: '覚書・契約書',
      fileName: '覚書_ロケ契約_サンプルベンディング東_2025年度.pdf',
    },
    {
      id: 'prev-r1-q1',
      kind: '見積書',
      fileName: '見積書_ロケ運転費_サンプルベンディング東_202504.pdf',
    },
    {
      id: 'prev-r1-o1',
      kind: 'その他の資料',
      fileName: 'ロケ運転費台帳_202504.xlsx',
    },
  ],
  2: [
    {
      id: 'prev-r2-q1',
      kind: '見積書',
      fileName: '見積書_ロケ契約_サンプルベンディング東_202504.pdf',
    },
    {
      id: 'prev-r2-a1',
      kind: '稟議書',
      fileName: '稟議書_ロケ契約_RG-2025-0713.pdf',
    },
  ],
};
// 流用済みの資料の行・チェックボックスのマウスオーバー（決定 No.11）
const REUSED_TITLE = '流用済み';
const referenceFilesOf = (round: number): ReferenceFileSummary[] =>
  REFERENCE_FILES_MOCK[round] ?? referenceFilesOfOtherRound(round);

// ─── 資料区分のタブ（Figma コメント A-1：資料区分ごとのタブ。稟議書も含める） ─────────
//  isRequired … 「必須」のバッジを名称の右横に出す（Figma コメント A-6。「任意」は出さない）
type EvidenceKindTab =
  | '請求書'
  | '覚書・契約書'
  | '見積書'
  | '稟議書'
  | 'その他';
const EVIDENCE_KIND_TABS: readonly {
  value: EvidenceKindTab;
  label: string;
  isRequired: boolean;
}[] = [
  { value: '請求書', label: '請求書', isRequired: true },
  { value: '覚書・契約書', label: '覚書・契約書', isRequired: false },
  { value: '見積書', label: '見積書', isRequired: true },
  { value: '稟議書', label: '稟議書', isRequired: false },
  { value: 'その他', label: 'その他', isRequired: false },
];

// ─── EvidenceUploadPane ───────────────────────────────────────────────────────
// 親画面（支払詳細）の［保存］でペインの入力を確定するため、ref で commitForSave を渡す（決定 No.6）
export const EvidenceUploadPane = forwardRef<
  EvidenceUploadPaneHandle,
  EvidenceUploadPaneProps
>(function EvidenceUploadPane(
  {
    open,
    onOpenChange,
    openNonce = 0,
    paymentSlipNo,
    paymentRound,
    onCommit,
    evidenceFiles = [],
    isUnarrivedResolved = false,
    onTimestamped,
    status = '未申請',
    role = '申請者',
    defaultTab,
  },
  ref
) {
  // ===== 登録できる資料区分（基本設計 7「登録」：実施者 × 支払のステータス × 資料区分） =====
  const allowedOperations: ReadonlySet<EvidenceOperationType> =
    allowedEvidenceOperations(status, role);
  // 支払が検印済のとき（承認者が未着に対応する正式な資料を登録するとき）
  const isSealed = status === '検印済';
  // 検印後に、ペイン内の［登録］で確定する実施者か（検印済の承認者。決定 No.7）。
  // 正式証憑格納済にする・未着に戻すことができる実施者と同じ
  const isSealedRegistrant = canChangeUnarrivedState(status, role);

  // ===== 確定前の変更（通常時は親画面の［保存］、検印後はペイン内の［登録］で確定する。決定 No.6・7） =====
  // 表示タブで削除した資料。確定するまで表示タブの一覧から外して持つ
  const [pendingDeleteIds, setPendingDeleteIds] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  // 検印後の［正式証憑格納］／［未着に戻す］（確定前）。null は変えていない
  const [pendingResolved, setPendingResolved] = useState<boolean | null>(null);
  // 確定の後に［正式証憑格納］／［未着に戻す］を押したか（押したら［登録］・クリアまで請求書の欄を止めない）
  const [hasToggledResolved, setHasToggledResolved] = useState(false);
  // 画面に出す正式証憑格納済（確定前の切り替えを含む）
  const effectiveResolved = pendingResolved ?? isUnarrivedResolved;
  // 画面に出す根拠資料（確定前に削除した資料を除く）
  const visibleFiles =
    pendingDeleteIds.size === 0
      ? evidenceFiles
      : evidenceFiles.filter((f) => !pendingDeleteIds.has(f.id));

  // ===== 支払回数の未着の状態（未着なし／未着／正式証憑格納済） =====
  const roundUnarrivedState = roundUnarrivedStateOf(
    visibleFiles,
    effectiveResolved
  );
  // 請求書の代替証憑が登録済みか（検印済の承認者が正式な請求書を登録できる条件）
  const hasInvoiceSubstitute = visibleFiles.some(isUnarrivedInvoice);
  // 正式証憑格納済にする・未着に戻すことができるか（上司・承認者だけ）
  const canChangeResolved = isSealedRegistrant;
  // 未着の状態の切り替えのマウスオーバー（押せないときは理由）
  const unarrivedControlTitle = !canChangeResolved
    ? evidenceResolveBlockedReason(status)
    : effectiveResolved
      ? '資料を変更する場合は、未着に戻してください。'
      : '代替証憑で登録した資料があります。全ての資料がそろったら、［正式証憑格納］を押してください。';
  // ［正式証憑格納］／［未着に戻す］は請求書タブの中に置き（決定 No.3）、ペイン内の［登録］で確定する（決定 No.7。
  // 押した時点では確定しない）。確定の前に押し直したときは、変えていない状態に戻す
  const handleToggleResolved = () => {
    if (!canChangeResolved) return;
    const next = !effectiveResolved;
    setPendingResolved(next === isUnarrivedResolved ? null : next);
    setHasToggledResolved(true);
  };

  // 請求書は「通常の登録」と「未着に対応する正式な資料の登録（未着チェックは操作不可）」の2段階
  const isInvoiceFull = allowedOperations.has('請求書');
  const isInvoiceFormalOnly =
    !isInvoiceFull &&
    allowedOperations.has('未着請求書') &&
    hasInvoiceSubstitute;
  const canRegisterInvoice = isInvoiceFull || isInvoiceFormalOnly;
  // 正式証憑格納済（確定済み）の間は、請求書の欄でファイルを選べず、表示タブで削除もできない（未着に戻してから差し替える。
  // 2026-11-20 共通セッション）。［登録］の前に［正式証憑格納］を押したとき（確定の後に一度でも切り替えたとき）は止めない
  // （選んだ正式な請求書の受領形態・発行日を入れ、まとめて［登録］で確定する。確認ページ Q6）
  const isResolvedLocked = isLockedByResolved({
    committedResolved: isUnarrivedResolved,
    effectiveResolved,
    toggledSinceCommit: hasToggledResolved,
  });
  const isInvoiceLockedByResolved = isInvoiceFormalOnly && isResolvedLocked;
  const canRegisterContract = allowedOperations.has('覚書・契約書');
  const canRegisterQuotation = allowedOperations.has('見積書');
  const canRegisterApproval = allowedOperations.has('稟議書');
  const canRegisterOther = allowedOperations.has('その他根拠資料');
  // 流用の対象（覚書・契約書・見積書・稟議書・その他）のいずれかを通常登録できるとき流用できる。
  // 支払が検印済のときは流用できない（未着に対応する正式な資料だけを登録するため）
  const canUseReference =
    !isSealed &&
    (canRegisterContract ||
      canRegisterQuotation ||
      canRegisterApproval ||
      canRegisterOther);
  const canRegister =
    canRegisterInvoice ||
    canRegisterContract ||
    canRegisterQuotation ||
    canRegisterApproval ||
    canRegisterOther;
  // 登録できる資料区分が1つも無いときは、アップロードタブを非活性にし、理由をタブのマウスオーバーで出す（2026-11-10 Q07）。
  // 検印済の支払は、代替証憑が1件でもあれば正式証憑格納済のあり・なしに関わらず活性（決定 No.4）
  const uploadBlockedReason = uploadTabBlockedReason(status, role, {
    hasInvoiceSubstitute,
  });
  const partialNotice = evidencePartialNotice(status, allowedOperations);

  // ===== タブ =====
  // アップロードの途中でも表示タブへ切り替えられ、入力内容は残す（非選択タブも描画したまま隠す）
  // 開いたときのタブ：未申請・承認差戻し・検印差戻しはアップロード、それ以外とアップロードタブが非活性のときは表示（お客さまと合意済み）
  const initialTab = defaultTab ?? initialEvidenceTabOf(status, canRegister);
  const [activeTab, setActiveTab] = useState<EvidenceTab>(initialTab);
  // 開いたときの連動で、ステータスが変わっただけではタブを選び直さないよう、最新の値を ref で渡す
  const initialTabRef = useRef(initialTab);
  initialTabRef.current = initialTab;
  const [viewerResetNonce, setViewerResetNonce] = useState(0);
  // アップロードタブ内の資料区分のタブ（Figma コメント A-1）。開いたときは請求書
  const [activeKind, setActiveKind] = useState<EvidenceKindTab>('請求書');

  // ===== ペインシェル =====
  const [isCollapsed, setIsCollapsed] = useState(false);
  const PANE_MIN_REM = 28;
  const [paneWidthRem, setPaneWidthRem] = useState(36);
  const resizeRef = useRef<{
    startX: number;
    startWidth: number;
  } | null>(null);
  // ハンドルを「ドラッグしたか」の判定用。しきい値を超えたらクリック扱いにしない。
  const dragMovedRef = useRef(false);
  const DRAG_THRESHOLD_PX = 3;
  const handleResizeMove = useCallback((e: MouseEvent) => {
    const st = resizeRef.current;
    if (!st) return;
    const deltaPx = st.startX - e.clientX;
    if (Math.abs(deltaPx) > DRAG_THRESHOLD_PX) dragMovedRef.current = true;
    const next = st.startWidth + deltaPx / 12.8;
    const maxPaneRem = Math.floor(window.innerWidth / 12.8);
    setPaneWidthRem(Math.min(maxPaneRem, Math.max(PANE_MIN_REM, next)));
  }, []);
  const handleResizeEnd = useCallback(() => {
    resizeRef.current = null;
    window.removeEventListener('mousemove', handleResizeMove);
    window.removeEventListener('mouseup', handleResizeEnd);
    document.body.style.userSelect = '';
  }, [handleResizeMove]);
  const handleResizeStart = (e: ReactMouseEvent) => {
    e.preventDefault();
    dragMovedRef.current = false;
    resizeRef.current = {
      startX: e.clientX,
      startWidth: paneWidthRem,
    };
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleResizeMove);
    window.addEventListener('mouseup', handleResizeEnd);
  };
  useEffect(
    () => () => {
      window.removeEventListener('mousemove', handleResizeMove);
      window.removeEventListener('mouseup', handleResizeEnd);
      document.body.style.userSelect = '';
    },
    [handleResizeMove, handleResizeEnd]
  );

  // ===== 流用 =====
  // 流用元の支払回数（前月支払の検印済の支払回数。決定 No.5）
  // 候補 0 件のときは選ぶ回が無い（undefined）
  const [referenceRound, setReferenceRound] = useState<number | undefined>(
    REFERENCE_ROUNDS[0]
  );
  // 流用のエリアを開いているか（見出しの行で折りたたむ）。
  // あまり使わないため、既定は閉じた状態（見出しの行だけ）にする。検印済で流用できないときも開閉はできる。
  // 開いたときも、資料の行・資料区分のバッジ・支払回数のボタン・［流用］の余白を詰めて小さく見せる
  const [isReferenceAreaOpen, setIsReferenceAreaOpen] = useState(false);
  // 流用対象のうち、流用しない（チェックを外した）資料のキー。初期は空＝流用できる資料を全件流用する。
  // 流用元の支払回数を切り替えたとき・クリア・開き直しで全件選択に戻す。
  const [excludedReferenceKeys, setExcludedReferenceKeys] = useState<
    Set<string>
  >(() => new Set());
  // 候補 0 件のとき（選ぶ回が無いとき）は資料も 0 件（前は「undefined回目」のサンプルの資料が 2 件出ていた。B-10）
  const referenceFiles =
    referenceRound === undefined ? [] : referenceFilesOf(referenceRound);
  const handleReferenceRoundChange = (round: number) => {
    setReferenceRound(round);
    setExcludedReferenceKeys(new Set());
  };
  // 流用元の支払回数のボタンの列（カルーセル。Figma コメント A-2）。
  // ‹ › は常に出して常に活性。押すと、選んでいる支払回数を 1 つ前／1 つ次の候補（検印済の支払回数だけ）に切り替え、
  // 「② 流用する資料を選択」の一覧もその回数に切り替える。端の回数で押したときは反対の端の回数へ回る。
  // 切り替えたときの資料の選択は、支払回数のボタンを押したときと同じく、流用できる資料を全件選んだ状態に戻す。
  // 候補が 1 つだけのときは、選ぶ回数が変わらないため何もしない（資料の選択も変えない）
  const referenceRoundListRef = useRef<HTMLDivElement>(null);
  // ‹ › を押せるか（候補が 1 つ以下のとき・流用できないときは非活性。非活性の理由の文は、画面設計標準 3.8 に決まりが無いため出さない）
  const canStepRounds = canStepReferenceRound(
    REFERENCE_ROUNDS.length,
    canUseReference
  );
  const stepReferenceRound = (direction: -1 | 1) => {
    const count = REFERENCE_ROUNDS.length;
    if (count <= 1) return;
    const index =
      referenceRound === undefined
        ? 0
        : REFERENCE_ROUNDS.indexOf(referenceRound);
    const nextIndex = (index + direction + count) % count;
    handleReferenceRoundChange(REFERENCE_ROUNDS[nextIndex]);
  };
  // 選んだ支払回数のボタンが見える位置まで、ボタンの列を送る
  useEffect(() => {
    const list = referenceRoundListRef.current;
    if (!list) return;
    const button = list.querySelector<HTMLElement>(
      `[data-round="${referenceRound}"]`
    );
    if (!button) return;
    const left =
      button.getBoundingClientRect().left -
      list.getBoundingClientRect().left +
      list.scrollLeft;
    const right = left + button.offsetWidth;
    if (left < list.scrollLeft) list.scrollTo({ left, behavior: 'smooth' });
    else if (right > list.scrollLeft + list.clientWidth)
      list.scrollTo({ left: right - list.clientWidth, behavior: 'smooth' });
  }, [referenceRound]);

  // ===== 請求書 =====
  // 未着・回収予定日・受領形態・発行日は行（EvidenceSlot）ごとに持つ（修正指示1）
  const [invoiceSlots, setInvoiceSlots] = useState<EvidenceSlot[]>([
    emptySlot(),
  ]);

  // ===== 覚書・契約書（2026-09-08 修正指示3。必須にはしない：2026-10-18 決定。未着は登録できない） =====
  const [contractSlots, setContractSlots] = useState<EvidenceSlot[]>([
    emptySlot(),
  ]);

  // ===== 見積書 =====
  const [quotationSlots, setQuotationSlots] = useState<EvidenceSlot[]>([
    emptySlot(),
  ]);

  // ===== 稟議書 =====
  const [approvalSlots, setApprovalSlots] = useState<EvidenceSlot[]>([
    emptySlot(),
  ]);

  // ===== その他根拠資料（区分は「その他の資料」固定。タブ化に合わせ、ほかの資料区分と同じ欄の並びにする） =====
  const [otherSlots, setOtherSlots] = useState<EvidenceSlot[]>([emptySlot()]);

  // ===== 流用済みの資料（決定 No.11・12） =====
  // 同じ支払回数で同じ資料は 1 回だけ流用できる。制御は資料（ファイル）単位で、
  // この支払回数の根拠資料（確定前に削除した資料を除く）と、いまの欄に入れた資料が持つ流用元のキーと突き合わせる。
  // 流用した資料を削除したり、欄の選択を取り消したりすると、再び流用できる
  const reusedSourceIds = new Set(
    [
      ...visibleFiles.map((f) => f.reuseSourceId),
      ...invoiceSlots.map((s) => s.reuseSourceId),
      ...contractSlots.map((s) => s.reuseSourceId),
      ...quotationSlots.map((s) => s.reuseSourceId),
      ...approvalSlots.map((s) => s.reuseSourceId),
      ...otherSlots.map((s) => s.reuseSourceId),
    ].filter((id): id is string => !!id)
  );
  // ペインで流用して、まだ確定していない資料の件数（見出しの行に出す。ご提示いただいた HTML の案）
  const pendingReuseCount = [
    ...invoiceSlots,
    ...contractSlots,
    ...quotationSlots,
    ...approvalSlots,
    ...otherSlots,
  ].filter((s) => s.fileName && s.reuseSourceId).length;
  const isReferenceReused = (ref: ReferenceFileSummary) =>
    reusedSourceIds.has(ref.id);
  // 流用できる資料（流用済みを除く）と、そのうち選択中の資料。流用済みは選択の件数に入れない
  const selectableReferenceFiles = referenceFiles.filter(
    (r) => !isReferenceReused(r)
  );
  const selectedReferenceFiles = selectableReferenceFiles.filter(
    (r) => !excludedReferenceKeys.has(r.id)
  );
  const isAllReferencesSelected =
    selectableReferenceFiles.length > 0 &&
    selectedReferenceFiles.length === selectableReferenceFiles.length;
  // ［すべて選択］／［すべて解除］（流用済みの資料は対象外）
  const handleToggleAllReferences = () =>
    setExcludedReferenceKeys(
      isAllReferencesSelected
        ? new Set(selectableReferenceFiles.map((r) => r.id))
        : new Set()
    );
  const handleToggleReference = (ref: ReferenceFileSummary) =>
    setExcludedReferenceKeys((prev) => {
      const next = new Set(prev);
      if (next.has(ref.id)) next.delete(ref.id);
      else next.add(ref.id);
      return next;
    });

  // ===== 登録処理中（検印後にペイン内の［登録］で確定するとき） =====
  // 登録処理中の支払回数。ペインを閉じても、同じ支払回数の登録が終わるまで入力欄と登録・クリアを非活性にする
  const [registeringRounds, setRegisteringRounds] = useState<
    ReadonlySet<number>
  >(() => new Set());
  const isRegisteringThisRound = registeringRounds.has(paymentRound);
  const registeringCountRef = useRef(0);
  // 登録処理中の支払回数の入力。支払回数を切り替えて戻ったときに表示する
  const registeringInputsRef = useRef(new Map<number, RegisteringInput>());
  const [isSealedConfirmOpen, setIsSealedConfirmOpen] = useState(false);

  // ===== エラー =====
  const [errors, setErrors] = useState<string[]>([]);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  // ===== インラインプレビュー =====
  const [activePreviewSlot, setActivePreviewSlot] =
    useState<EvidenceSlot | null>(null);

  // ===== 登録状態のバッジ =====
  // 請求書：正式な資料が1件以上あれば登録済、代替証憑だけがあれば未着、どちらも無ければ未登録
  const storedKindSet = new Set(visibleFiles.map((f) => f.kind));
  const storedStateOf = (kind: string): StoredState => {
    const ofKind = visibleFiles.filter((f) => f.kind === kind);
    if (ofKind.some((f) => !f.notReceived)) return '登録済';
    return ofKind.length > 0 ? '未着' : '未登録';
  };
  const invoiceStoredState = storedStateOf('請求書');
  const quotationStoredState: StoredState = storedKindSet.has('見積書')
    ? '登録済'
    : '未登録';

  // ===== open / openNonce / defaultTab 連動 =====
  useEffect(() => {
    if (open) {
      setIsCollapsed(false);
      const tab = initialTabRef.current;
      setActiveTab(tab);
      setActiveKind('請求書');
      if (tab === '表示') setViewerResetNonce((n) => n + 1);
    }
  }, [open, openNonce]);

  // ===== ペイン開閉のショートカット（Ctrl+Alt+← で開く・Ctrl+Alt+→ で折りたたむ） =====
  // 一度も開いていない間は反応しない（ボタンで開いた後から使える）。
  const hasOpenedRef = useRef(false);
  useEffect(() => {
    if (open) hasOpenedRef.current = true;
  }, [open]);
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || !hasOpenedRef.current) return;
      if (isPaneOpenShortcut(e)) {
        e.preventDefault();
        // ×で閉じた後は開き直す（開いたときの初期化は上の open 連動で行う）。折りたたみ中は展開する
        if (!open) onOpenChange(true);
        else setIsCollapsed(false);
        return;
      }
      // 折りたたみ（付箋）。アップロードタブの入力途中の内容は保つ
      if (isPaneCollapseShortcut(e) && open) {
        e.preventDefault();
        setIsCollapsed(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open) {
      setReferenceRound(REFERENCE_ROUNDS[0]);
      setExcludedReferenceKeys(new Set());
      setIsReferenceAreaOpen(false);
    }
  }, [open]);

  // ===== ファイル操作ヘルパー =====
  const slotSeqRef = useRef(0);

  // D2: 変換は非同期のため、完了時にどのセクションのスロットへ書き戻すかを
  // slotId で突き合わせる（請求書・覚書・契約書・見積書・稟議書・その他のいずれにも対応）。
  const applyConvertResult = useCallback(
    (slotId: string, result: ConvertToPdfResult) => {
      const patch = (prev: EvidenceSlot): EvidenceSlot => {
        if (prev.slotId !== slotId) return prev;
        if (result.status === 'done')
          return {
            ...prev,
            pdfPreviewUrl: result.pdfUrl,
            convertStatus: 'done',
          };
        return {
          ...prev,
          convertStatus: result.status === 'none' ? 'none' : 'failed',
        };
      };
      setInvoiceSlots((prev) => prev.map(patch));
      setContractSlots((prev) => prev.map(patch));
      setQuotationSlots((prev) => prev.map(patch));
      setApprovalSlots((prev) => prev.map(patch));
      setOtherSlots((prev) => prev.map(patch));
    },
    []
  );

  // D1: 原本URLを保持し、D2: プレビュー用のPDF変換をキックする。
  // URL生成・変換キックという副作用を含むため、setState の updater 内では呼ばない。
  const slotFromFile = (file: File): EvidenceSlot => {
    slotSeqRef.current += 1;
    const slotId = `slot-${slotSeqRef.current}`;
    const convertStatus = initialConvertStatus(file.name);
    if (convertStatus === 'converting')
      void convertToPdf(file).then((result) =>
        applyConvertResult(slotId, result)
      );
    return {
      fileName: file.name,
      updatedAt: '',
      uploaded: false,
      size: file.size,
      slotId,
      originalUrl: URL.createObjectURL(file),
      convertStatus,
      memo: '',
    };
  };

  const updateSlotAt = (
    setter: SlotSetter,
    index: number,
    updater: (prev: EvidenceSlot) => EvidenceSlot
  ) => setter((prev) => prev.map((s, i) => (i === index ? updater(s) : s)));

  // 選択取消（アップロード EV-09）。欄が1つなら空に戻し（備考なども消す）、複数ならこの欄を消す
  const clearSlot = (setter: SlotSetter, index: number) => () =>
    setter((prev) => {
      revokeSlotUrls(prev[index]);
      return clearSlotAt(prev, index, () => emptySlot());
    });

  const memoSlot = (setter: SlotSetter, index: number) => (val: string) =>
    updateSlotAt(setter, index, (prev) => ({
      ...prev,
      memo: val,
    }));

  // 行ごとの属性（未着・回収予定日・受領形態・発行日）の更新
  const updateSlotFields = (
    setter: SlotSetter,
    index: number,
    patch: SlotFieldPatch
  ) =>
    updateSlotAt(setter, index, (prev) => ({
      ...prev,
      ...patch,
    }));

  // 資料区分の欄へファイルを足す（ご提示いただいた HTML の案の追加バー・ドロップ）。選んだファイルの後ろに並べる
  const addFilesToSection = (setter: SlotSetter, files: File[]) => {
    // 上限を超えるファイルは足さない（ドロップの欄で除いた後の念のため。今日直す前のモックと同じ）
    const added = files
      .filter((f) => f.size <= MAX_FILE_BYTES)
      .map(slotFromFile);
    setter((prev) => [...prev.filter((s) => s.fileName), ...added]);
  };

  // 各資料区分の選択件数（＝まだ登録していない件数。資料区分のタブに出す。Figma コメント A-1）
  const selectedCountOf = (slots: EvidenceSlot[]) =>
    slots.filter((s) => s.fileName).length;
  const selectedCountByKind: Record<EvidenceKindTab, number> = {
    請求書: selectedCountOf(invoiceSlots),
    '覚書・契約書': selectedCountOf(contractSlots),
    見積書: selectedCountOf(quotationSlots),
    稟議書: selectedCountOf(approvalSlots),
    その他: selectedCountOf(otherSlots),
  };
  // 資料区分のタブの活性（登録できない資料区分はタブを非活性にする。決定 No.4：検印済は請求書だけ）
  const canRegisterKind: Record<EvidenceKindTab, boolean> = {
    請求書: canRegisterInvoice,
    '覚書・契約書': canRegisterContract,
    見積書: canRegisterQuotation,
    稟議書: canRegisterApproval,
    その他: canRegisterOther,
  };

  // ===== 全クリア =====
  // D1: 確定した直後（keepUrls）は原本URLの所有権が表示タブ（EvidenceFile）へ移るため解放しない。
  // それ以外（クリア・支払回数の切り替えなど）は選択中のファイルを捨てるので解放する。
  // 確定前の削除・正式証憑格納の切り替えも捨てる
  const handleClearAll = useCallback((options?: { keepUrls?: boolean }) => {
    // 登録処理中は、登録する原本のURLを解放しない
    const keepUrls =
      options?.keepUrls === true || registeringCountRef.current > 0;
    const dropSlots = (prev: EvidenceSlot[]) => {
      if (!keepUrls) prev.forEach(revokeSlotUrls);
      return [emptySlot()];
    };
    setReferenceRound(REFERENCE_ROUNDS[0]);
    setExcludedReferenceKeys(new Set());
    setInvoiceSlots(dropSlots);
    setContractSlots(dropSlots);
    setQuotationSlots(dropSlots);
    setApprovalSlots(dropSlots);
    setOtherSlots(dropSlots);
    setPendingDeleteIds(new Set());
    setPendingResolved(null);
    setHasToggledResolved(false);
    // 表示タブの一覧を、確定前の削除を戻した（または確定した）資料で作り直す
    setViewerResetNonce((n) => n + 1);
    setErrors([]);
    setActivePreviewSlot(null);
  }, []);

  // 破棄の確認の対象（閉じる・クリア）。null なら閉じている
  const [pendingDiscard, setPendingDiscard] = useState<
    'close' | 'clear' | null
  >(null);

  // 支払詳細で支払回数を切り替えたときは、入力中の内容を破棄する
  // （破棄の確認は、支払詳細の支払回数の切り替えの確認ダイアログで行う）
  const prevPaymentRoundRef = useRef(paymentRound);
  useEffect(() => {
    if (prevPaymentRoundRef.current === paymentRound) return;
    prevPaymentRoundRef.current = paymentRound;
    handleClearAll();
    // 登録処理中の支払回数に戻ったときは、登録ボタン押下時の入力内容を表示する
    const input = registeringInputsRef.current.get(paymentRound);
    if (input) {
      setInvoiceSlots(input.invoiceSlots);
      setContractSlots(input.contractSlots);
      setQuotationSlots(input.quotationSlots);
      setApprovalSlots(input.approvalSlots);
      setOtherSlots(input.otherSlots);
    }
  }, [paymentRound, handleClearAll]);

  // ===== 流用 =====
  // 前月支払の根拠資料を、同じ資料区分の欄へ入れる。対象は 覚書・契約書・見積書・稟議書・その他の資料（回答B-4）。
  // 選択済みのファイルがある欄は残し、ファイル未選択の欄があればそこへ、無ければ欄を足して入れる（2026-11-10 Q11 お試し）。
  // ファイル名の重複チェックはしない。同じ資料区分で自分がファイルを選択済みでも、弾かずに足す（決定 No.10）。
  // 流用済みの資料は入れない（チェックボックスを非活性にしているため、念のための確認。決定 No.11）。
  // 未着（代替）の資料は流用元に含めない。流用対象の一覧でチェックした資料だけを流用する（初期は全件チェック）。
  const handleApplyReference = () => {
    const refs = selectedReferenceFiles.filter((r) => !isReferenceReused(r));
    let applied = 0;

    const applyToSection = (
      setter: SlotSetter,
      ref: ReferenceFileSummary,
      canApply: boolean
    ) => {
      // 登録できない資料種別には流用しない（要件書 1.概要 §3）
      if (!canApply) return false;
      setter((prev) => {
        const emptyIndex = prev.findIndex((s) => !s.fileName);
        const newSlot: EvidenceSlot = {
          ...emptySlot(),
          fileName: ref.fileName,
          ...getMockPreviewForReference(ref.fileName),
          reuseSourceId: ref.id,
        };
        if (emptyIndex >= 0)
          return prev.map((s, i) => (i === emptyIndex ? newSlot : s));
        return [...prev, newSlot];
      });
      return true;
    };

    // 流用した後に開く資料区分のタブ（最初に流用した資料の区分。ご提示いただいた HTML の案）
    let firstKind: EvidenceKindTab | null = null;
    refs.forEach((ref) => {
      const kindTab: EvidenceKindTab =
        ref.kind === '覚書・契約書' ||
        ref.kind === '見積書' ||
        ref.kind === '稟議書'
          ? ref.kind
          : 'その他';
      const target: [SlotSetter, boolean] =
        ref.kind === '覚書・契約書'
          ? [setContractSlots, canRegisterContract]
          : ref.kind === '見積書'
            ? [setQuotationSlots, canRegisterQuotation]
            : ref.kind === '稟議書'
              ? [setApprovalSlots, canRegisterApproval]
              : [setOtherSlots, canRegisterOther];
      if (applyToSection(target[0], ref, target[1])) {
        applied++;
        firstKind ??= kindTab;
      }
    });

    if (applied > 0) {
      // ご提示いただいた HTML の案のとおり、流用したら流用のエリアを閉じ、流用した資料区分のタブを開く
      setIsReferenceAreaOpen(false);
      if (firstKind) setActiveKind(firstKind);
      // MSG-S-101（ペインでは確定しないため、登録したとは知らせない。決定 No.6）
      toast.success(`前月支払の根拠資料を${applied}件流用しました。`);
    } else {
      // MSG-I-005
      toast.info('該当する流用できる根拠資料がありません。');
    }
  };

  const allSlots = [
    ...invoiceSlots,
    ...contractSlots,
    ...quotationSlots,
    ...approvalSlots,
    ...otherSlots,
  ];
  // D2: 変換中に確定すると、表示タブ側が「変換中」のまま止まってしまうため確定させない。
  const hasConvertingSlot = allSlots.some(
    (s) => s.convertStatus === 'converting'
  );
  const pickedCount = allSlots.filter((s) => s.fileName).length;
  // 確定していない入力があるか（ファイルの選択・表示タブの削除・正式証憑格納の切り替え）
  const hasPendingInput =
    pickedCount > 0 || pendingDeleteIds.size > 0 || pendingResolved !== null;

  // ===== 入力チェック =====
  // ルールは 2026-09-08 修正指示5（V1〜V10）。請求書・見積書がそろっているかは支払申請のときに確認する。
  // 「請求書1：…」のような行の番号はやめ（Figma コメント A-1）、行のファイル名で示す
  const pickedOf = (slots: EvidenceSlot[]) => slots.filter((s) => s.fileName);
  const isBlank = (v?: string) => !(v ?? '').trim();
  const validateInput = (requireAny: boolean): string[] => {
    const next: string[] = [];
    // V1: 1件も変更していない（MSG-E-010。検印後のペイン内の［登録］のときだけ）
    if (requireAny && !hasPendingInput)
      next.push('登録する資料のいずれかを選択してください。');
    // 請求書の行ごと（MSG-E-018・MSG-E-015・MSG-E-102）
    //   未着の行は回収予定日が必須。受領形態・発行日は請求書の未着OFFの行でファイルを選択したら必須。
    invoiceSlots.forEach((s) => {
      if (!s.fileName) return;
      const label = `請求書（${s.fileName}）`;
      if (s.notReceived && isBlank(s.collectionDate))
        next.push(`${label}：回収予定日を入力してください。`);
      // 回収予定日は当日以降（当日を含む。2026-11-10 Q05）
      else if (s.notReceived && isCollectionDateBeforeToday(s.collectionDate))
        next.push(`${label}：回収予定日は当日以降の日付を入力してください。`);
      if (!s.notReceived) {
        if (!s.receiptFormat)
          next.push(`${label}：受領形態を選択してください。`);
        if (isBlank(s.issueDate))
          next.push(`${label}：発行日を入力してください。`);
      }
    });
    return next;
  };
  const showErrors = (next: string[]) => {
    setErrors(next);
    if (next.length === 0) return;
    setActiveTab('登録');
    setActiveKind('請求書');
    scrollAreaRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // 確定する資料。原本URL・変換後PDF・変換状態をそのまま表示タブへ引き渡す（D1）。
  // 未着・回収予定日は資料単位の属性として引き渡す（回答A-6）。受領形態・発行日は請求書のみ。流用元のキーも引き渡す
  const buildAdded = (): RegisteredEvidence[] => {
    const toRegistered = (
      kind: string,
      slot: EvidenceSlot
    ): RegisteredEvidence => ({
      kind,
      fileName: slot.fileName,
      memo: slot.memo,
      originalUrl: slot.originalUrl,
      pdfPreviewUrl: slot.pdfPreviewUrl,
      convertStatus: slot.convertStatus,
      reuseSourceId: slot.reuseSourceId,
      ...(kind === '請求書' && {
        receiptFormat: slot.receiptFormat,
        issueDate: slot.issueDate,
      }),
      ...(kind === '請求書' && {
        notReceived: !!slot.notReceived,
        collectionDate: slot.notReceived ? slot.collectionDate : undefined,
      }),
    });
    return [
      ...pickedOf(invoiceSlots).map((s) => toRegistered('請求書', s)),
      ...pickedOf(contractSlots).map((s) => toRegistered('覚書・契約書', s)),
      ...pickedOf(quotationSlots).map((s) => toRegistered('見積書', s)),
      ...pickedOf(approvalSlots).map((s) => toRegistered('稟議書', s)),
      ...pickedOf(otherSlots).map((s) => toRegistered(OTHER_DOC_KIND, s)),
    ];
  };

  // ===== 通常時：親画面（支払詳細）の［保存］で確定する（決定 No.6） =====
  // ペインでは確定せず、登録が済んだかのようなメッセージも出さない（2026-11-20 共通セッション）。
  // 検印後はペイン内の［登録］で確定するため、親画面の保存では何も確定しない
  useImperativeHandle(ref, () => ({
    commitForSave: () => {
      if (isSealedRegistrant || !canRegister || isRegisteringThisRound)
        return { added: [], deletedIds: [] };
      const next = validateInput(false);
      if (hasConvertingSlot)
        next.push('PDF変換中です。完了までお待ちください。');
      if (next.length > 0) {
        showErrors(next);
        return null;
      }
      const change: EvidenceCommit = {
        added: buildAdded(),
        deletedIds: [...pendingDeleteIds],
      };
      // 原本URLは表示タブ側で使い続けるため解放しない
      handleClearAll({ keepUrls: true });
      return change;
    },
  }));

  // ===== 検印後：ペイン内の［登録］で確定する（決定 No.7。確認ダイアログは EV-13、完了はトースト：決定 No.8） =====
  const handleRegister = () => {
    const next = validateInput(true);
    showErrors(next);
    if (next.length > 0) return;
    setIsSealedConfirmOpen(true);
  };

  // 登録する。登録中も操作は止めず、トーストで知らせる（基本設計 補足_必須任意と登録処理中の動き）
  const startRegister = () => {
    const change: EvidenceCommit = {
      added: buildAdded(),
      deletedIds: [...pendingDeleteIds],
      resolved: pendingResolved ?? undefined,
    };
    const round = paymentRound;
    const toastId = `evidence-registering-${round}`;
    toast.loading(
      '根拠資料を登録しています。完了するまでブラウザを閉じないでください。',
      // 右上だとペインの×に重なって閉じられないため、上部の中央に出す
      { id: toastId, position: 'top-center' }
    );
    registeringCountRef.current += 1;
    registeringInputsRef.current.set(round, {
      invoiceSlots,
      contractSlots,
      quotationSlots,
      approvalSlots,
      otherSlots,
    });
    setRegisteringRounds((prev) => new Set(prev).add(round));
    window.setTimeout(() => {
      toast.dismiss(toastId);
      onCommit?.(change, round);
      // 登録の完了はトーストで知らせる（ダイアログにしない。決定 No.8）
      const messages: string[] = [];
      if (change.added.length > 0 || change.deletedIds.length > 0)
        messages.push(
          `支払明細書No.${paymentSlipNo} 支払回数${round}の根拠資料を登録しました。`
        );
      if (change.resolved === true) messages.push('正式証憑格納済にしました。');
      if (change.resolved === false) messages.push('未着に戻しました。');
      // 登録中のトーストと同じく、ペインの×に重ならないよう上部の中央に出す
      toast.success(messages.join(''), { position: 'top-center' });
      registeringCountRef.current -= 1;
      registeringInputsRef.current.delete(round);
      setRegisteringRounds((prev) => {
        const next = new Set(prev);
        next.delete(round);
        return next;
      });
      // 別の支払回数を表示しているときは、その回の入力を消さない
      // 原本URLは表示タブ側で使い続けるため解放しない
      if (prevPaymentRoundRef.current === round)
        handleClearAll({ keepUrls: true });
    }, MOCK_REGISTER_DELAY_MS);
  };

  // 表示タブで削除したとき。確定するまで一覧から外して持つ（通常時は親画面の保存、検印後はペイン内の［登録］で確定）
  const handleDeleteFile = (id: string) =>
    setPendingDeleteIds((prev) => new Set(prev).add(id));

  // ペインを閉じる（×ボタン・他ペインの展開による排他クローズで共通）。
  // 通常時は、親画面の［保存］で確定するまで入力を残す（決定 No.6）。
  // 検印後は、ペイン内の［登録］で確定するため、確定していない入力は破棄する。
  const handleClose = () => {
    // 登録処理中は入力を残す（開き直すと、登録ボタン押下時の入力内容を非活性で表示する）
    if (isSealedRegistrant && !isRegisteringThisRound) handleClearAll();
    setErrors([]);
    onOpenChange(false);
    setIsCollapsed(false);
  };
  // ×ボタン：検印後に確定していない入力があれば、どちらのタブを表示していても破棄の確認を出す（2026-11-10 Q09）。
  // 通常時は入力を残すため確認しない。登録処理中・登録できる資料区分が無いときも確認せずに閉じる（EV-02 ③）
  const handleCloseRequest = () => {
    if (
      isSealedRegistrant &&
      hasPendingInput &&
      !isRegisteringThisRound &&
      canRegister
    )
      setPendingDiscard('close');
    else handleClose();
  };
  // クリア：入力の変更の有無に関わらず破棄の確認を出す
  const handleClearRequest = () => setPendingDiscard('clear');
  // 破棄の確認で「破棄する」を押したとき
  const handleDiscardConfirm = () => {
    // 閉じるときの確認は検印後だけのため、handleClose で入力を破棄する
    if (pendingDiscard === 'close') handleClose();
    else if (pendingDiscard === 'clear') handleClearAll();
    setPendingDiscard(null);
  };

  // ペインは画面で1つだけ展開する（→ 02 §13.1）。他のペイン（コメント履歴・引用元選択など）が
  // 展開されたら自身を閉じる。折り畳み（付箋）中は再表示の入口のため排他の対象外。
  useExclusivePane(open && !isCollapsed, handleClose);

  // ペインを開いている間に登録できなくなったとき（支払無しにしたなど）は、
  // ペインを閉じずに、アップロードタブの入力を確認なしで破棄し、表示タブへ切り替える（2026-11-10 Q10）。
  // 登録処理中の入力は、登録が終わるまで残す。
  useEffect(() => {
    if (canRegister) return;
    if (!isRegisteringThisRound) handleClearAll();
    setPendingDiscard((prev) => (prev === 'clear' ? null : prev));
    setActivePreviewSlot(null);
    if (activeTab === '登録') {
      setActiveTab('表示');
      setViewerResetNonce((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 登録できなくなったときだけ入力を破棄する（入力や処理中の状態の変化では動かさない）
  }, [canRegister]);

  const handleTabChange = (tab: EvidenceTab) => {
    setActiveTab(tab);
    if (tab === '表示') setViewerResetNonce((n) => n + 1);
    setActivePreviewSlot(null);
  };

  // フッター。通常時はアップロードタブだけ（［クリア］）、検印後は両方のタブ（［クリア］［登録］）に出す。
  // 検印後の削除は表示タブ、正式な資料・正式証憑格納はアップロードタブで操作し、どちらもペイン内の［登録］で確定するため
  const showFooter = isSealedRegistrant || activeTab === '登録';

  // 資料区分のタブの中の見出しの行（ご提示いただいた HTML の案の「請求書」＋「登録済」）。
  // 資料区分名はセクションの見出し（CARD_TITLE_CLASS：16px・黒・太字）、右に登録状態（請求書・見積書だけ）、
  // 請求書は行の右端に［正式証憑格納］／「正式証憑格納済」と［未着に戻す］（11/20 にご提示いただいた画像の位置）
  const renderKindHeading = (
    name: string,
    storedState?: StoredState,
    actions?: ReactNode
  ) => (
    <div className="flex min-h-9 items-center gap-2">
      <h3 className={CARD_TITLE_CLASS}>{name}</h3>
      {/* 登録状態のバッジ（資料区分名の右に置く） */}
      {storedState && (
        <span
          className={`${TAB_BADGE_CLASS} shrink-0 rounded ${STORED_BADGE_CLASS[storedState]}`}
        >
          {storedState}
        </span>
      )}
      {actions && (
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );

  // 資料区分のタブの中身（請求書以外）。欄の並びは MultiSlotSection で、ほかの資料区分と同じ
  const renderSimpleKindContent = (
    value: EvidenceKindTab,
    name: string,
    slots: EvidenceSlot[],
    setter: SlotSetter,
    canRegisterThis: boolean,
    storedState?: StoredState
  ) => {
    const guide = storedState ? storedGuideOf(name, storedState) : '';
    return (
      <TabsContent
        value={value}
        forceMount
        className="flex flex-col gap-1.5 pt-3 data-[state=inactive]:hidden"
      >
        {renderKindHeading(name, storedState)}
        {guide && <p className="text-xs text-gray-600">{guide}</p>}
        <KindFileSection
          slots={slots}
          disabled={!canRegisterThis || isRegisteringThisRound}
          disabledReason={!canRegisterThis ? partialNotice : undefined}
          onAddFiles={(files) => addFilesToSection(setter, files)}
          onClearAt={(i) => clearSlot(setter, i)()}
          onMemoChangeAt={(i, val) => memoSlot(setter, i)(val)}
          onPreview={setActivePreviewSlot}
        />
      </TabsContent>
    );
  };

  return (
    <>
      {/* 折りたたみ時：右端中央の「〈」のタブ（押下で展開）。
          他の画面の右ペイン（ui/right-pane）と同じ見た目にそろえる（お客さまの指摘 5.項目一覧 CZ7） */}
      {open && isCollapsed && (
        <button
          type="button"
          className="fixed top-1/2 right-0 -translate-y-1/2 z-50 flex h-16 w-7 items-center justify-center rounded-l-lg border border-r-0 border-gray-300 bg-white text-gray-600 shadow-lg transition-colors hover:bg-blue-50 hover:text-brand-blue focus:ring-2 focus:ring-blue-500 focus:outline-none"
          onClick={() => setIsCollapsed(false)}
          aria-label="支払根拠資料ペインを展開"
          aria-keyshortcuts={PANE_OPEN_SHORTCUT_ARIA}
          title={`支払根拠資料（${PANE_OPEN_SHORTCUT_LABEL}）`}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}

      <div
        className={`fixed top-11 bottom-0 right-0 bg-white shadow-2xl transform transition-transform duration-300 ease-in-out z-40 flex flex-col ${
          open && !isCollapsed ? 'translate-x-0' : 'translate-x-full'
        }`}
        // 幅はドラッグリサイズで JS が決める（inline style 例外：JS動的計算値）
        style={{ width: `${paneWidthRem}rem` }}
        role="complementary"
        aria-label="支払根拠資料"
      >
        {/* リサイズハンドル */}
        <div
          className="absolute left-0 top-0 z-40 h-full w-1.5 cursor-ew-resize bg-transparent transition-colors hover:bg-blue-400/40"
          onMouseDown={handleResizeStart}
          role="separator"
          aria-orientation="vertical"
          aria-label="ペイン幅をリサイズ"
          title="ドラッグで幅を変更"
        />
        {/* リサイズ＆折りたたみハンドル。
            クリック（動かさずに離す）＝折りたたみ、ドラッグ＝幅変更。 */}
        {open && !isCollapsed && (
          <button
            type="button"
            className="absolute -left-3 top-1/2 -translate-y-1/2 z-50 flex h-8 w-8 cursor-ew-resize items-center justify-center rounded-full bg-white border border-gray-300 text-gray-500 shadow-sm hover:border-blue-400 hover:bg-blue-50 hover:text-brand-blue focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
            onMouseDown={handleResizeStart}
            onClick={() => {
              // ドラッグで幅を変えたときは折りたたまない
              if (dragMovedRef.current) return;
              setIsCollapsed(true);
            }}
            aria-label="ペイン幅をドラッグで変更／クリックで折りたたむ"
            aria-keyshortcuts={PANE_COLLAPSE_SHORTCUT_ARIA}
            title={`ドラッグで幅を変更／クリックで折りたたむ（${PANE_COLLAPSE_SHORTCUT_LABEL}）`}
          >
            <MoveHorizontal className="h-4 w-4" aria-hidden="true" />
          </button>
        )}

        {/* ヘッダー。見出し・支払回数の状態のバッジ・× を置く。支払回数の状態のバッジは見出しのすぐ横に、
            ［正式証憑格納］／［未着に戻す］は請求書タブの中の見出しの行に置く（決定 No.3） */}
        <div className="relative px-6 pt-5 pb-4 border-b border-gray-200 shrink-0">
          <div className="flex min-w-0 items-center gap-2">
            <h2 className={SCREEN_TITLE_CLASS}>支払根拠資料</h2>
            {/* 支払回数の状態のバッジ。未着のときは支払回数のタブ・「根拠資料」ボタンと同じオレンジの「未着」
                （共通部品 UnarrivedBadge。UI/UX分科会 20261210 追加回 決定事項1・2・UI/UX UX-240）、
                正式証憑格納済のときは濃い青の「正式証憑格納済」（表示タブの代替証憑の印の格納済の色と同じ）。
                未着なしのときは出さない。検印後に［正式証憑格納］／［未着に戻す］を押した時点で、［登録］の前でも切り替わる */}
            {roundUnarrivedState === '未着' && <UnarrivedBadge />}
            {roundUnarrivedState === '正式証憑格納済' && (
              <span
                className={`shrink-0 rounded bg-blue-700 px-2 text-xs font-bold text-white ${BADGE_PAD_Y_CLASS}`}
              >
                {roundUnarrivedState}
              </span>
            )}
            <button
              type="button"
              className="-mr-2 ml-auto shrink-0 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-blue-500 focus:outline-hidden"
              onClick={handleCloseRequest}
              aria-label="閉じる"
              title="閉じる"
            >
              <X className="size-6" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* タブ（左：アップロード、右：表示）。共通 Tabs（ui/tabs）を下線タブの見た目で使う。
            アップロードタブの入力途中の状態を保つため、非選択タブも forceMount で描画したまま隠す */}
        <Tabs
          value={activeTab}
          onValueChange={(value) => handleTabChange(value as EvidenceTab)}
          className="flex min-h-0 flex-1 flex-col gap-0"
        >
          <TabsList className="flex h-auto w-full shrink-0 rounded-none border-b border-gray-200 bg-transparent p-0">
            {EVIDENCE_TABS.map((tab) => {
              // 登録できる資料区分が1つも無いときは、アップロードタブを非活性にする（2026-11-10 Q07）。
              // 非活性のタブはマウスのイベントを受けないため、理由は外側の span の title で出す
              const isDisabled = tab === '登録' && !canRegister;
              // 上下の余白は上 0.5625rem・下 0.4375rem（文字が下線の上の中央に来るよう 0.0625rem 下げる。Figma コメント B-2）
              return (
                <span
                  key={tab}
                  className="flex flex-1"
                  title={isDisabled ? uploadBlockedReason : undefined}
                >
                  <TabsTrigger
                    value={tab}
                    disabled={isDisabled}
                    className="h-auto flex-1 rounded-none border-0 border-b-2 border-transparent pt-[0.5625rem] pb-[0.4375rem] text-sm font-medium text-gray-600 transition-colors hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-blue-500 data-[state=active]:border-brand-blue data-[state=active]:bg-transparent data-[state=active]:text-brand-blue data-[state=active]:shadow-none disabled:text-gray-400"
                  >
                    {tab === '登録' ? 'アップロード' : tab}
                  </TabsTrigger>
                </span>
              );
            })}
          </TabsList>

          {/* ─── アップロードタブ ─── */}
          <TabsContent
            value="登録"
            forceMount
            className="relative flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden"
          >
            {/* インラインプレビューオーバーレイ */}
            {activePreviewSlot && (
              <SlotPreviewOverlay
                slot={activePreviewSlot}
                onClose={() => setActivePreviewSlot(null)}
              />
            )}

            {/* 一部の資料種別だけ登録できるとき（検印済の承認者）。
                登録できる資料区分が1つも無いときはタブを非活性にするため、ここでは案内しない（2026-11-10 Q07）。
                登録できない資料区分のタブは非表示にせず非活性にする（要件書 R7・決定 No.4） */}
            {canRegister && partialNotice && (
              <div className="px-4 py-2 border-b border-blue-200 bg-blue-50 shrink-0 flex items-start gap-2">
                <AlertCircle
                  className="h-4 w-4 shrink-0 text-blue-700 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs text-blue-900">{partialNotice}</p>
              </div>
            )}

            {/* スクロール領域 */}
            <div
              ref={scrollAreaRef}
              className="flex-1 overflow-y-auto px-4 py-3 space-y-3"
            >
              {/* エラーサマリ */}
              {errors.length > 0 && (
                <div className="rounded-lg border border-red-300 bg-red-50 p-3">
                  <p className="mb-1 flex items-center gap-1 text-sm font-bold text-red-700">
                    <AlertCircle
                      className="h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    入力内容に誤りがあります。エラー箇所をご確認ください。
                  </p>
                  <ul className="list-disc pl-5 text-xs text-red-700 space-y-0.5">
                    {errors.map((msg) => (
                      <li key={msg}>{msg}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* ─── 流用（Figma コメント A-2 の ASD の結論「基本はご提示いただいた HTML の案」）。ご提示いただいた HTML の案の青い枠で囲み、下の資料区分のタブ（登録）と分ける ─── */}
              <section
                aria-label="前月支払から流用"
                className="rounded-md border border-blue-200 bg-blue-50/40"
              >
                {/* 見出しの行。行のどこを押しても開閉する（見出しの文字が開閉ボタン：キーボード操作・aria-expanded）。
                    既定は閉じた状態。開閉の印は行の右端に置き、開閉で位置が変わらない（Figma コメント B-10）。
                    見出しの文字はご提示いただいた HTML の案の「前月支払から流用」。大きさは 14px・太字・黒（表示タブの資料名の行と同じ）。
                    ご提示いただいた HTML の案の ♻ のアイコンは、画面設計標準 3.9 のアイコンの一覧に無いため付けない。
                    案内のアイコンと案内の文は出さない。
                    流用した件数はご提示いただいた HTML の案のとおり見出しの行に出す（ペインで流用して、まだ確定していない資料の件数） */}
                <div
                  className="flex cursor-pointer items-center gap-2 px-2.5 py-2"
                  onClick={() => setIsReferenceAreaOpen((o) => !o)}
                >
                  <button
                    type="button"
                    id="evidence-reference-round-label"
                    aria-expanded={isReferenceAreaOpen}
                    aria-controls="evidence-reference-area-body"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsReferenceAreaOpen((o) => !o);
                    }}
                    className="whitespace-nowrap text-left text-sm font-bold text-gray-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    前月支払から流用
                  </button>
                  {pendingReuseCount > 0 && (
                    <span className="flex items-center gap-0.5 text-xs whitespace-nowrap text-green-700">
                      <Check className="h-4 w-4" aria-hidden="true" />計
                      {pendingReuseCount}件 流用済
                    </span>
                  )}
                  {isReferenceAreaOpen ? (
                    <ChevronUp
                      className="ml-auto h-4 w-4 shrink-0 text-gray-500"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronDown
                      className="ml-auto h-4 w-4 shrink-0 text-gray-500"
                      aria-hidden="true"
                    />
                  )}
                </div>
                {/* 閉じたときは見出しの行だけを残す。支払回数のボタンの列の幅を測り続けるため、消さずに隠す（ExpandArea は閉じても中身を残す）。
                    開閉は開閉カードと同じ動き（ExpandArea。UX-250） */}
                <ExpandArea
                  open={isReferenceAreaOpen}
                  id="evidence-reference-area-body"
                >
                  {/* 見出し（14px 太字）と手順の見出し（①②も 14px 太字）の区別がつくよう、開いたときは見出しの行の下に細い線を引いて分ける */}
                  <div className="border-t border-blue-200 px-2.5 pt-2 pb-2.5">
                    {/* ① 流用元の支払回数（検印済の支払回数だけ。決定 No.5）。
                      ご提示いただいた HTML の案の丸いボタン「1回」「2回」…。左右のボタンで送る。
                      選んだ回は塗り、ほかは枠線だけ（コンポーネント規約 6 のトグルの決まり） */}
                    <p
                      id="evidence-reference-step1"
                      className={`${STEP_LABEL_CLASS} mb-1`}
                    >
                      ① 流用元の支払回数を選択
                    </p>
                    <div className="flex items-center gap-1">
                      {/* 左右のボタンは常に出す。候補が 1 つ以下のとき・流用できないときは非活性、それ以外は活性で、
                        押すと前／次の支払回数を選ぶ（端では反対の端へ回る） */}
                      <button
                        type="button"
                        onClick={() => stepReferenceRound(-1)}
                        disabled={!canStepRounds}
                        className={CAROUSEL_BUTTON_CLASS}
                        aria-label="前の支払回数を選ぶ"
                        title="前の支払回数を選ぶ"
                      >
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <div
                        ref={referenceRoundListRef}
                        role="group"
                        aria-labelledby="evidence-reference-step1"
                        className="flex min-w-0 flex-1 gap-1.5 overflow-x-hidden scroll-smooth"
                      >
                        {REFERENCE_ROUNDS.map((round) => {
                          const isSelected = round === referenceRound;
                          return (
                            <button
                              key={round}
                              type="button"
                              data-round={round}
                              aria-pressed={isSelected}
                              onClick={() => handleReferenceRoundChange(round)}
                              disabled={
                                !canUseReference || isRegisteringThisRound
                              }
                              className={`min-w-12 shrink-0 rounded-full border-2 border-brand-blue px-2.5 text-sm whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 ${BADGE_PAD_Y_CLASS} ${
                                isSelected
                                  ? 'bg-brand-blue font-bold text-white'
                                  : 'bg-white text-brand-blue hover:bg-blue-50'
                              }`}
                            >
                              {round}回
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => stepReferenceRound(1)}
                        disabled={!canStepRounds}
                        className={CAROUSEL_BUTTON_CLASS}
                        aria-label="次の支払回数を選ぶ"
                        title="次の支払回数を選ぶ"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {/* ② 流用する資料（一覧は開閉せず常に出す）。
                      行のどこを押しても選べる（資料名のリンクは除く）。流用済みの行は非活性にし、マウスオーバーで「流用済み」と出す */}
                    <p className={`${STEP_LABEL_CLASS} mt-2.5 mb-1`}>
                      ② 流用する資料を選択
                    </p>
                    <div className="overflow-hidden rounded border border-gray-200 bg-white">
                      {referenceFiles.length === 0 ? (
                        // 候補 0 件のとき（前月に検印済の支払回数が無いとき）の文（B-10）
                        <p className="py-2 text-center text-xs text-gray-500">
                          {REFERENCE_ROUNDS.length === 0
                            ? '流用できる前月支払の根拠資料はありません。'
                            : '（なし）'}
                        </p>
                      ) : (
                        referenceFiles.map((ref) => {
                          const Icon = iconForFile(ref.fileName);
                          // 流用済みの資料はチェックボックスを非活性にし、選択の件数に入れない（決定 No.11）
                          const isReused = isReferenceReused(ref);
                          const isRowDisabled =
                            !canUseReference ||
                            isRegisteringThisRound ||
                            isReused;
                          const isReferenceChecked =
                            !isReused && !excludedReferenceKeys.has(ref.id);
                          // 流用前に中身を確認できるよう、ファイル名からプレビューを開く（お試し）。
                          // 見え方は流用後の欄と同じ（モックのサンプル画像・PDF）。
                          const previewSlot: EvidenceSlot = {
                            ...emptySlot(),
                            fileName: ref.fileName,
                            ...getMockPreviewForReference(ref.fileName),
                          };
                          const isPreviewable = canPreviewEvidence(previewSlot);
                          return (
                            <div
                              key={ref.id}
                              title={isReused ? REUSED_TITLE : undefined}
                              onClick={() => {
                                if (!isRowDisabled) handleToggleReference(ref);
                              }}
                              className={`flex items-center gap-2 border-t border-slate-100 px-2 py-1 first:border-t-0 ${
                                isReused ? 'opacity-55' : ''
                              } ${isRowDisabled ? '' : 'cursor-pointer hover:bg-slate-100'}`}
                            >
                              {/* 流用するかどうか（初期は流用できる資料を全件チェック）。
                                非活性のチェックボックスはマウスのイベントを受けないため、流用済みの説明は外側の span の title で出す */}
                              <span
                                className="flex shrink-0"
                                title={isReused ? REUSED_TITLE : undefined}
                              >
                                <Checkbox
                                  checked={isReferenceChecked}
                                  onClick={(e) => e.stopPropagation()}
                                  onCheckedChange={() =>
                                    handleToggleReference(ref)
                                  }
                                  disabled={isRowDisabled}
                                  className="border-gray-400"
                                  aria-label={`${ref.kind} ${ref.fileName} を流用する`}
                                />
                              </span>
                              {/* 資料区分のラベルは大きさをそろえず、ファイル名の開始位置だけを左でそろえる（Figma コメント A-2） */}
                              {/* バッジの形・色は、同じペインの表示タブの資料区分のバッジ（EvidenceViewerPane.tsx）に合わせる */}
                              <span className="flex w-24 shrink-0 items-center">
                                <span
                                  className={`rounded border border-gray-300 bg-white px-2 text-xs font-bold whitespace-nowrap text-gray-700 ${BADGE_PAD_Y_CLASS}`}
                                >
                                  {ref.kind}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActivePreviewSlot(previewSlot);
                                }}
                                disabled={!isPreviewable}
                                className="flex min-w-0 items-center gap-1.5 text-left focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-default"
                                title={
                                  isPreviewable
                                    ? `${ref.fileName}（クリックしてプレビュー）`
                                    : `${ref.fileName}（プレビュー非対応）`
                                }
                              >
                                <Icon
                                  className={`h-4 w-4 shrink-0 ${isPreviewable ? 'text-brand-blue' : 'text-gray-500'}`}
                                  aria-hidden="true"
                                />
                                <span
                                  className={`min-w-0 truncate text-sm font-bold ${isPreviewable ? 'text-brand-blue hover:underline' : 'text-gray-900'}`}
                                >
                                  {ref.fileName}
                                </span>
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                    {/* 一覧の下の左に［すべて選択］／［すべて解除］、右に［③ 流用（N件）］（ご提示いただいた HTML の案）。
                      ［すべて選択］はご提示いただいた HTML の案の文字のリンクにせず、ボタンにする（画面設計標準 3.8：リンクは画面遷移に使う）。
                      ［流用］は画面設計標準の大きさ（btn-action-base）。件数は選んでいるときだけ出す（ご提示いただいた HTML の案）。
                      検印済の支払では件数を出さない（確認ページ Q13） */}
                    <div className="mt-2 flex items-center gap-2">
                      {selectableReferenceFiles.length > 0 && (
                        <button
                          type="button"
                          onClick={handleToggleAllReferences}
                          disabled={!canUseReference || isRegisteringThisRound}
                          className="btn-toolbar-outline disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span className={TOOLBAR_BUTTON_LABEL_NUDGE_CLASS}>
                            {isAllReferencesSelected
                              ? 'すべて解除'
                              : 'すべて選択'}
                          </span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleApplyReference}
                        disabled={
                          !canUseReference ||
                          isRegisteringThisRound ||
                          selectedReferenceFiles.length === 0
                        }
                        title={
                          canUseReference && selectedReferenceFiles.length === 0
                            ? '流用する資料を選択してください。'
                            : undefined
                        }
                        className="btn-action-base btn-action-blue ml-auto"
                      >
                        {canUseReference && selectedReferenceFiles.length > 0
                          ? `③ 流用（${selectedReferenceFiles.length}件）`
                          : '③ 流用'}
                      </button>
                    </div>
                  </div>
                </ExpandArea>
              </section>

              {/* ─── 資料区分ごとのタブ（Figma コメント A-1。請求書・覚書・契約書・見積書・稟議書・その他） ─── */}
              <Tabs
                value={activeKind}
                onValueChange={(value) =>
                  setActiveKind(value as EvidenceKindTab)
                }
                className="gap-0"
              >
                <TabsList className="flex h-auto w-full rounded-none border-b-2 border-brand-blue bg-transparent p-0">
                  {EVIDENCE_KIND_TABS.map((tab) => {
                    // 登録できない資料区分はタブを非活性にする（決定 No.4：検印済は請求書タブだけ活性）
                    const isDisabled = !canRegisterKind[tab.value];
                    // タブに未登録件数（選択していて、まだ登録していない件数）を出す（Figma コメント A-1）
                    const count = selectedCountByKind[tab.value];
                    return (
                      <span
                        key={tab.value}
                        className="flex flex-1"
                        title={
                          isDisabled
                            ? partialNotice || uploadBlockedReason
                            : undefined
                        }
                      >
                        <TabsTrigger
                          value={tab.value}
                          disabled={isDisabled}
                          className="group h-auto flex-1 flex-col justify-start gap-0.5 rounded-t-md rounded-b-none border-0 border-b-[0.1875rem] border-transparent px-0.5 pt-1.5 pb-1 text-sm font-medium text-gray-500 hover:bg-slate-100 hover:text-gray-900 focus-visible:ring-2 focus-visible:ring-blue-500 data-[state=active]:border-blue-700 data-[state=active]:bg-brand-blue data-[state=active]:font-bold data-[state=active]:text-white data-[state=active]:shadow-none data-[state=active]:hover:bg-brand-blue disabled:text-gray-400 disabled:opacity-100 disabled:hover:bg-transparent"
                        >
                          {/* 形・色はご提示いただいた HTML の案（選んだタブは青の塗り・下線の濃い青、ほかは灰色の文字・マウスを乗せると薄い灰色） */}
                          {/* 1 段目：資料区分名（14px）＋「必須」（請求書・見積書だけ。「任意」は出さない）。
                              2 段目：未登録件数（● N件／-）。支払回数の状態のバッジはタブに出さない（ペインの見出しの横）。
                              5 つのタブとも中央揃え。名称は略さない */}
                          <span className="flex items-center justify-center gap-1 whitespace-nowrap">
                            {tab.label}
                            {/* 「必須」のバッジ（請求書・見積書のタブ名のすぐ右。「任意」は出さない）。赤の帯・角の丸い形で、大きさは許容サイズの text-xs */}
                            {tab.isRequired && (
                              <span
                                className={`${TAB_BADGE_CLASS} shrink-0 rounded-full bg-gradient-to-r from-pink-500 to-red-500 text-white`}
                              >
                                必須
                              </span>
                            )}
                          </span>
                          {/* 件数はご提示いただいた HTML の案のとおり、あれば緑の「● N件」、無ければ灰色。
                              値が無いときの表示は画面設計標準 3.11 の灰色の半角「-」にする（ご提示いただいた HTML の案の「—」は採らない） */}
                          <span className="flex items-center justify-center gap-1 text-xs font-normal">
                            {count > 0 ? (
                              <span className="text-green-700 group-data-[state=active]:text-blue-100">
                                <span aria-hidden="true">●</span> {count}件
                              </span>
                            ) : (
                              <span className="text-gray-400 group-data-[state=active]:text-blue-100">
                                -
                              </span>
                            )}
                          </span>
                        </TabsTrigger>
                      </span>
                    );
                  })}
                </TabsList>

                {/* ─── 請求書タブ ─── */}
                {/* 未着・回収予定日・受領形態・発行日は請求書ごと（行内）に入力する（修正指示1）。
                    未着の状態と［正式証憑格納］／［未着に戻す］は、この請求書タブの見出しの右に置く（決定 No.3） */}
                <TabsContent
                  value="請求書"
                  forceMount
                  className="flex flex-col gap-1.5 pt-3 data-[state=inactive]:hidden"
                >
                  {/* 見出しの行（請求書・登録状態）。［正式証憑格納］／［未着に戻す］は行の右端（決定 No.3）。
                      登録状態の「未着」（橙）は出さない（確認ページ Q12）。支払回数の状態のバッジはペインの見出しの横 */}
                  {renderKindHeading(
                    '請求書',
                    invoiceStoredState === '未着'
                      ? undefined
                      : invoiceStoredState,
                    roundUnarrivedState !== '未着なし' ? (
                      <>
                        {/* ボタンだけを置く */}
                        <button
                          type="button"
                          onClick={handleToggleResolved}
                          disabled={
                            !canChangeResolved || isRegisteringThisRound
                          }
                          title={unarrivedControlTitle}
                          className={`btn-action-base shrink-0 ${
                            effectiveResolved
                              ? 'btn-action-outline-blue'
                              : 'btn-action-green'
                          }`}
                        >
                          {/* 色は画面設計標準 3.8 による。［正式証憑格納］は承認ワークフロー（塗りの緑）、
                              ［未着に戻す］は必ず押すボタンではないため白地にし、取戻しと同じ白地・青枠にする
                              （Figma のお客さまコメント 11/18 の結論）。アイコンは 3.9 の Check／CornerUpLeft */}
                          {effectiveResolved ? (
                            <>
                              <CornerUpLeft
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                              未着に戻す
                            </>
                          ) : (
                            <>
                              <Check className="h-4 w-4" aria-hidden="true" />
                              正式証憑格納
                            </>
                          )}
                        </button>
                      </>
                    ) : undefined
                  )}
                  {storedGuideOf('請求書', invoiceStoredState, isSealed) && (
                    <p className="text-xs text-gray-600">
                      {storedGuideOf('請求書', invoiceStoredState, isSealed)}
                    </p>
                  )}

                  <KindFileSection
                    slots={invoiceSlots}
                    disabled={
                      !canRegisterInvoice ||
                      isRegisteringThisRound ||
                      isInvoiceLockedByResolved
                    }
                    onAddFiles={(files) =>
                      addFilesToSection(setInvoiceSlots, files)
                    }
                    onClearAt={(i) => clearSlot(setInvoiceSlots, i)()}
                    onMemoChangeAt={(i, val) =>
                      memoSlot(setInvoiceSlots, i)(val)
                    }
                    onPreview={setActivePreviewSlot}
                    fields="invoice"
                    onFieldChangeAt={(i, patch) =>
                      updateSlotFields(setInvoiceSlots, i, patch)
                    }
                    altLabel="代替証憑"
                    isNotReceivedLocked={isInvoiceFormalOnly}
                    disabledReason={
                      isInvoiceLockedByResolved
                        ? evidenceUnarrivedResolvedReason('登録')
                        : undefined
                    }
                  />
                </TabsContent>

                {/* ─── 覚書・契約書タブ ─── */}
                {/* 修正指示3: 請求書と同じ欄の形（選んだファイルの下に追加バー）。未着は登録できない */}
                {renderSimpleKindContent(
                  '覚書・契約書',
                  '覚書・契約書',
                  contractSlots,
                  setContractSlots,
                  canRegisterContract
                )}

                {/* ─── 見積書タブ ─── */}
                {renderSimpleKindContent(
                  '見積書',
                  '見積書',
                  quotationSlots,
                  setQuotationSlots,
                  canRegisterQuotation,
                  quotationStoredState
                )}

                {/* ─── 稟議書タブ ─── */}
                {renderSimpleKindContent(
                  '稟議書',
                  '稟議書',
                  approvalSlots,
                  setApprovalSlots,
                  canRegisterApproval
                )}

                {/* ─── その他タブ（区分は「その他の資料」固定：2026-09-08 修正指示4） ─── */}
                {renderSimpleKindContent(
                  'その他',
                  'その他根拠資料',
                  otherSlots,
                  setOtherSlots,
                  canRegisterOther
                )}
              </Tabs>
            </div>
          </TabsContent>

          {/* ─── 表示タブ ─── */}
          <TabsContent
            value="表示"
            forceMount
            className="flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden"
          >
            <EvidenceViewerContent
              paymentSlipNo={paymentSlipNo}
              paymentRound={paymentRound}
              files={visibleFiles}
              status={status}
              role={role}
              // 削除を止める判定は、請求書の欄と同じ（確定済みで、確定の後に切り替えていないときだけ）
              isUnarrivedResolved={isResolvedLocked}
              onDeleteFile={handleDeleteFile}
              onTimestamped={onTimestamped}
              isActive={open && !isCollapsed && activeTab === '表示'}
              resetNonce={viewerResetNonce}
              isPaneOpen={open}
            />
          </TabsContent>
        </Tabs>

        {/* フッター。
            通常時（検印済でない支払）は、ペインでは確定せず親画面（支払詳細）の［保存］で確定するため、［登録］を出さない（決定 No.6）。
            検印後（検印済の承認者）は、例外としてペイン内の［登録］で確定する（決定 No.7）。表示タブの削除も確定するため、両方のタブに出す */}
        {showFooter && (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-gray-200 bg-white px-6 py-3">
            {/* 通常時の「選択した資料は、支払詳細の［保存］で登録します。」は操作の説明のため出さない
                （マニュアルに書く → UI/UX分科会 第3回 決定16・UX-191）。
                検印後に［登録］で確定していない変更があるとき（［登録］が活性になる条件と同じ）は、
                未確定の変更があることを赤字（デザイントークンのエラー表示の色 --destructive）で知らせる
                （決定 No.7）。どちらのタブでも出す */}
            {isSealedRegistrant && hasPendingInput && (
              <p className="mr-auto text-xs text-destructive">
                ［登録］を押すと確定します。
              </p>
            )}
            {/* ペインのフッターの［クリア］：アップロードタブの入力を初期の状態に戻す（検索条件のクリアではない） */}
            <button
              type="button"
              onClick={handleClearRequest}
              disabled={!canRegister || isRegisteringThisRound}
              className="btn-action-base btn-action-outline disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              クリア
            </button>
            {isSealedRegistrant && (
              <button
                type="button"
                onClick={handleRegister}
                // 確定していない変更（正式な資料の選択・表示タブの削除・正式証憑格納／未着に戻す）があるときだけ活性。
                // 押した後に元へ戻したとき（選択の取消、格納を押してから未着に戻す など）は変更なしに戻る（hasPendingInput）。
                // 非活性の理由のマウスオーバーは、画面設計標準 3.8 に決まりが無いため出さない
                disabled={
                  !canRegister ||
                  hasConvertingSlot ||
                  isRegisteringThisRound ||
                  !hasPendingInput
                }
                title={
                  hasConvertingSlot
                    ? 'PDF変換中です。完了までお待ちください'
                    : undefined
                }
                className="btn-action-base btn-action-blue"
              >
                {hasConvertingSlot ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                {hasConvertingSlot ? 'PDF変換中…' : '登録'}
              </button>
            )}
          </div>
        )}
      </div>
      {/* 未保存の入力の破棄の確認（閉じる・クリア。MSG-C-002） */}
      <ConfirmDialog
        open={pendingDiscard !== null}
        onOpenChange={(next) => {
          if (!next) setPendingDiscard(null);
        }}
        title="入力内容の破棄の確認"
        description="入力中のデータが破棄されます。本当によろしいですか？"
        onConfirm={handleDiscardConfirm}
        onCancel={() => setPendingDiscard(null)}
        confirmLabel="破棄する"
      />
      {/* 検印後の登録の確認（EV-13） */}
      <ConfirmDialog
        open={isSealedConfirmOpen}
        onOpenChange={setIsSealedConfirmOpen}
        title="検印後の登録の確認"
        description="検印済の支払に登録します。よろしいですか？"
        onConfirm={() => {
          setIsSealedConfirmOpen(false);
          startRegister();
        }}
        onCancel={() => setIsSealedConfirmOpen(false)}
        confirmLabel="登録"
      />
    </>
  );
});
