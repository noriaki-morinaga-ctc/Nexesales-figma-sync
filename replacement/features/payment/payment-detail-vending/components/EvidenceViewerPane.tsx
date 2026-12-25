// 根拠資料表示（支払根拠資料ペインの「根拠資料表示」タブの中身）
// 登録済み根拠資料の閲覧部品。ペインの外枠は EvidenceUploadPane が持ち、ここはタブ内のコンテンツのみ。
// 選択中資料の情報行 → 大プレビュー → 下部フィルムストリップ（サムネ列）の縦積み構成。
// サムネ押下で上の大プレビューを切り替える。
// 表示タブでできるのは表示・ダウンロード・削除だけ（編集は 2026-11-05 共通セッションで廃止）。
// 型（EvidenceFile・PaymentStatus 等）はここを唯一の定義元とする。
// 削除の可否（ステータス×実施者×資料種別）の判定は ../evidencePermissions に集約する。
import { useState, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  RotateCcw,
  RotateCw,
  Download,
  FileSpreadsheet,
  FileText,
  FileQuestion,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  ZoomIn,
  ZoomOut,
  StickyNote,
  Trash2,
  Clock,
  ShieldCheck,
  AlertCircle,
  Loader2,
} from 'lucide-react';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { BUTTON_STYLES } from '@/styles/commonStyles';
import { usePdfPageImages } from '@/features/payment/payment-detail-vending/usePdfPageImages';
import {
  downloadOriginal,
  isImageFileName,
  isPdfFileName,
  type ConvertStatus,
} from '@/features/payment/payment-detail-vending/utils';
import {
  buildMockOriginalUrl,
  canBuildMockOriginal,
} from '@/mocks/payment/payment-detail-vending/originalFile';
import {
  evidenceDeleteScopeOf,
  evidenceLockedReason,
} from '@/features/payment/payment-detail-vending/evidencePermissions';
import { ExpandArea } from '@/components/shared/common/ExpandArea';
import { isSubstituteEvidence } from '@/features/payment/payment-detail-vending/evidenceUnarrived';
import {
  removeEvidenceAndRenumber,
  selectedIndexAfterDelete,
  timestampBadgeOf,
} from '@/features/payment/payment-detail-vending/evidencePaneRules';

// 開いたときに先に取得するプレビュー用の資料の件数（先頭〜10件目。基本設計 6「根拠資料格納」③）と、モックの取得の時間差
const PREFETCH_COUNT = 10;
const MOCK_FETCH_DELAY_MS = 800;

// 全角スペース（テンプレートリテラル内の全角スペースは no-irregular-whitespace の対象になるため定数で埋め込む）
const FW_SPACE = '\u3000';

// 資料区分（5種）。登録(UL)画面のセレクトボックスと表示画面で同じものを使うため、
// ここを唯一の定義元とし、UL 側（EvidenceUploadPane）はこれを import して共有する。
// 2026-09-08 修正指示3・4（回答A-3）: 「覚書・契約書」を追加、「請求書代替帳票」は廃止
// （代替証憑は区分「請求書」＋未着フラグで表す。覚書・契約書の未着は 2026-11-02 に廃止）。
export const EVIDENCE_KINDS = [
  '請求書',
  '覚書・契約書',
  '見積書',
  '稟議書',
  'その他の資料',
] as const;

// 支払データのステータス。支払無しは画面の「支払無し」操作で付く状態
export type PaymentStatus =
  | '未申請'
  | '支払無し'
  | 'EDI登録済み'
  | 'AIC登録済み'
  | '承認待ち'
  | '差戻し'
  | '検印待ち'
  | '検印差戻し'
  | '検印済';

// 実施者（基本設計 7「編集」・7「登録」の権限チェック）。
// 検印者（APM）は検印を行う担当者（検印者と APM を1つにまとめた）。権限の詳細は ../evidencePermissions
export type EvidenceUserRole =
  | '申請者'
  | '承認者'
  | '検印者（APM）'
  | '営業企画部';

// 請求書の受領形態（汎用コード値 KBN-008 添付ファイル受領形式区分）
export type ReceiptFormat = '紙' | 'PDF電子' | '紙と電子';
export const RECEIPT_FORMATS: readonly ReceiptFormat[] = [
  '紙',
  'PDF電子',
  '紙と電子',
];

// タイムスタンプの状態（支払根拠資料ファイルトランの種別5の TS付与状況区分〔KBN-028〕）
//  未付与     … 検印前（画面では「未付与」と表示する）
//  待ち       … 付与待ち（付与の依頼済み）
//  付与済     … 付与済
//  エラー     … TS付与状況区分＝9：エラー
// 付与期限（発行日から67日）の超過は、付与状況区分と重なって起きるため別の項目（timestampOverdue）で持つ
export type TimestampStatus = '未付与' | '待ち' | '付与済' | 'エラー';

export interface EvidenceFile {
  id: string;
  no: number;
  kind: string;
  fileName: string;
  updatedAt: string;
  memo?: string;
  afterSeal?: boolean;
  thumbnailUrl?: string;
  pageUrls?: string[];
  // D1: プレビュー（PDF）とダウンロード（原本）を分ける
  //  originalUrl    … 原本（アップロードされたままのファイル）。DLはこれを渡す
  //  pdfPreviewUrl  … 変換後PDF（プレビュー専用）
  //  convertStatus  … 変換の状態。省略時は none 扱い
  originalUrl?: string;
  pdfPreviewUrl?: string;
  convertStatus?: ConvertStatus;
  timestampStatus?: TimestampStatus;
  timestampedAt?: string;
  // 付与期限超過か（TS付与期限超過検知日が入っているか）。付与状況区分によらず「付与期限超過」と表示する
  timestampOverdue?: boolean;
  receiptFormat?: ReceiptFormat;
  issueDate?: string;
  // 未着（代替証憑）とその回収予定日。請求書のみ（修正指示8・9。覚書・契約書の未着は 2026-11-02 に廃止）
  notReceived?: boolean;
  collectionDate?: string;
  // 流用元の資料のキー（前月支払の根拠資料の ID）。流用で登録した資料だけが持つ。
  // 同じ支払回数で同じ資料を 2 回流用しないための突き合わせに使う（2026-11-20 共通セッション 決定 No.11・12。
  // 支払根拠資料ファイルトラン側に流用を示す項目を持つ想定）
  reuseSourceId?: string;
}

const TIMESTAMP_INTERVAL_MS = 5000;
const PENDING_KEEP_FOR_DEMO = 1;

// 表示順: 請求書 → 覚書・契約書 → 見積書 → 稟議書 → その他（回答B-5）
const KIND_SORT_ORDER: Record<string, number> = {
  請求書: 0,
  '覚書・契約書': 1,
  見積書: 2,
  稟議書: 3,
};
// 表示順に並べて NO. を振り直す
export const sortByKind = (list: EvidenceFile[]): EvidenceFile[] =>
  [...list]
    .sort((a, b) => {
      const ao = KIND_SORT_ORDER[a.kind] ?? 4;
      const bo = KIND_SORT_ORDER[b.kind] ?? 4;
      if (ao !== bo) return ao - bo;
      return a.no - b.no;
    })
    .map((f, i) => ({ ...f, no: i + 1 }));

const iconForFile = (fileName: string) => {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) return FileSpreadsheet;
  if (lower.endsWith('.pdf')) return FileText;
  return FileQuestion;
};

// 拡大表示の回転ショートカット（L＝左に90°／R＝右に90°）。
// キーの位置（e.code）で判定するため、日本語入力の状態に左右されない。
// Ctrl+R（再読み込み）などのブラウザ操作と区別するため、修飾キー付きは対象外。
const ZOOM_ROTATE_LEFT_KEY = 'L';
const ZOOM_ROTATE_RIGHT_KEY = 'R';
const zoomRotateStepOf = (e: KeyboardEvent): -90 | 0 | 90 => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return 0;
  if (e.code === `Key${ZOOM_ROTATE_LEFT_KEY}`) return -90;
  if (e.code === `Key${ZOOM_ROTATE_RIGHT_KEY}`) return 90;
  return 0;
};

// 「正式証憑」のバッジ（検印後に登録した正式な資料。2026-11-18 の Figma コメント A-5 で改称）。
// 色は「代替証憑」（赤／濃い青）と区別するため橙にする
const FORMAL_BADGE_COLOR = 'bg-orange-500';
const FORMAL_BADGE_TITLE = '検印後に登録した正式な資料です';

// プレビューに重ねるボタン（回転・前後の資料）。資料の上に重なるため、目立ちすぎないよう薄い色にし、
// マウスを乗せたときだけ濃くする（2026-11-13 の Figma コメント B-3）
const PREVIEW_OVERLAY_BUTTON_CLASS =
  'pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full border border-gray-200 bg-white/60 text-gray-400 shadow-sm hover:bg-white hover:text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500';

// サムネの列の表示（2026-11-13 の Figma コメント B-1 の案）。
//  large … 資料の画像を元の大きさ（幅 4.5rem・画像の高さ 3.75rem）で出す（既定。2026-11-20 共通セッション 決定 No.21）
//  image … 資料の画像を小さくして出す（11/19 に小さくした形）
//  none  … 画像を出さず、No.・資料区分名・バッジだけを出す（枠を小さくする）
// モックで見比べるため、URL のクエリ（?thumb=small／?thumb=none）で切り替える（?thumb=image も小さい版）
type ThumbMode = 'image' | 'large' | 'none';
const THUMB_MODE_QUERY_KEY = 'thumb';
const thumbModeOf = (search: string): ThumbMode => {
  const mode = new URLSearchParams(search).get(THUMB_MODE_QUERY_KEY);
  if (mode === 'none') return 'none';
  if (mode === 'small' || mode === 'image') return 'image';
  return 'large';
};

// 小さいバッジの文字の上下の位置。メイリオは文字が字面の枠の上に寄って見えるため、
// 上の余白を 0.03125rem 増やし、下を同じだけ減らして中央に見せる（2026-11-13 の Figma コメント B-2）
const BADGE_PAD_Y_CLASS = 'pt-[0.15625rem] pb-[0.09375rem]';

// 受領形態・発行日を持つ区分
const isInvoiceKind = (kind: string) => kind === '請求書';

// タイムスタンプの付与の対象か。対象は正式な請求書（区分が請求書で未着でない資料）だけ。
// 代替証憑（未着）と請求書以外の資料は種別5の行を持たないため、タイムスタンプの状態を表示しない
const isTimestampTarget = (file: Pick<EvidenceFile, 'kind' | 'notReceived'>) =>
  isInvoiceKind(file.kind) && !file.notReceived;

// タイムスタンプが付与待ちか。サムネイルの付与待ちの印に使う（1：未付与には出さない）。
// 付与期限超過の請求書は「付与期限超過」と表示するため、付与待ちの印も出さない
const isTimestampPending = (
  file: Pick<
    EvidenceFile,
    'kind' | 'notReceived' | 'timestampStatus' | 'timestampOverdue'
  >
) =>
  isTimestampTarget(file) &&
  file.timestampStatus === '待ち' &&
  !file.timestampOverdue;

// ─── タイムスタンプの帯 ─────────────────────────────────────────────────────────
// タイムスタンプの状態：未付与／付与待ち／付与済／付与期限超過／付与エラー（表示 5.項目一覧 No.20）。
// 付与期限超過のときは、付与日・付与エラーをマウスオーバーで出す（文言は ../evidencePaneRules）
const TIMESTAMP_TONE_CLASS = {
  green: 'bg-green-100 text-green-800',
  red: 'bg-red-100 text-red-800',
  gray: 'bg-gray-100 text-gray-700',
} as const;

// ─── EvidenceViewerContent ────────────────────────────────────────────────────
// 外部ペインシェルを持たない純粋なコンテンツ部分。
// EvidenceViewerPane のシェル内でも、EvidenceUploadPane のタブ内でも利用できる。

export interface EvidenceViewerContentProps {
  paymentSlipNo: string;
  paymentRound: number;
  files: EvidenceFile[];
  status?: PaymentStatus;
  role?: EvidenceUserRole;
  // 支払回数が正式証憑格納済か（正式証憑格納済の間は削除できない。先に未着に戻す）
  isUnarrivedResolved?: boolean;
  onDeleteFile?: (id: string) => void;
  onTimestamped?: (id: string, timestampedAt: string) => void;
  // タイムスタンプタイマーを動かすか（ペインが開いている・タブがアクティブなとき true）
  isActive?: boolean;
  // この値が変化したとき、ファイル一覧・選択状態を初期化する
  resetNonce?: number;
  // ペインが開いているか（×で閉じたときに拡大表示を閉じる。折りたたみでは閉じない）
  isPaneOpen?: boolean;
}

export function EvidenceViewerContent({
  paymentSlipNo,
  paymentRound,
  files,
  status = '未申請',
  role = '申請者',
  isUnarrivedResolved = false,
  onDeleteFile,
  onTimestamped,
  isActive = false,
  resetNonce = 0,
  isPaneOpen = true,
}: EvidenceViewerContentProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  // サムネの列の表示（URL のクエリで決まる。画面を開いている間は変わらない）
  const [thumbMode] = useState<ThumbMode>(() =>
    thumbModeOf(window.location.search)
  );
  // 回転の向き（資料ID → 角度）。資料ごとに覚え、別の資料へ移って戻っても同じ向きで表示する。
  // 表示上の操作のため保存はしない（画面を開いている間だけ保持する）。
  const [rotationById, setRotationById] = useState<Record<string, number>>({});
  // 選択中の資料の情報（属性・備考・タイムスタンプ）を折りたたんでいるか（試作）。
  // プレビューを広く取るための表示上の操作で、資料を切り替えても保つ
  const [isInfoCollapsed, setIsInfoCollapsed] = useState(false);
  const [zoomPage, setZoomPage] = useState<number | null>(null);
  const [zoomScale, setZoomScale] = useState(1);
  const [fitScale, setFitScale] = useState(1);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  // ズーム画像ロード完了フラグ: false の間は opacity-0 で非表示にしてフラッシュを防ぐ
  const [isZoomImgReady, setIsZoomImgReady] = useState(false);
  const zoomImgRef = useRef<HTMLImageElement>(null);
  const panStartRef = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
  } | null>(null);

  const [orderedFiles, setOrderedFiles] = useState(() => sortByKind(files));
  // サムネイルホバー時の高速ツールチップ情報
  const [hoverInfo, setHoverInfo] = useState<{
    x: number;
    y: number;
    text: string;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<EvidenceFile | null>(null);

  // 削除は、実施者 × 支払のステータス × 資料区分で決める（基本設計 補足_ステータス別。../evidencePermissions）。
  // 削除できない理由は削除ボタンのマウスオーバーだけで示す（タブ上部の案内の帯は 2026-11-10 Q06 で廃止）
  const lockedReason = evidenceLockedReason(status, '変更');

  const pendingTimestampCount = orderedFiles.filter(
    (f) => f.timestampStatus === '待ち'
  ).length;

  // タイムスタンプの順次付与
  useEffect(() => {
    if (!isActive || pendingTimestampCount <= PENDING_KEEP_FOR_DEMO) return;
    const timer = window.setTimeout(() => {
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, '0');
      const stampedAt = `${now.getFullYear()}/${pad(now.getMonth() + 1)}/${pad(now.getDate())}`;
      const target = orderedFiles.find((f) => f.timestampStatus === '待ち');
      if (!target) return;
      setOrderedFiles((prev) =>
        prev.map((f) =>
          f.id === target.id
            ? {
                ...f,
                timestampStatus: '付与済' as const,
                timestampedAt: stampedAt,
              }
            : f
        )
      );
      onTimestamped?.(target.id, stampedAt);
    }, TIMESTAMP_INTERVAL_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 付与の待ちの件数が変わったときだけ次の1件に付ける（並べたファイルの変化ではタイマーを掛け直さない）
  }, [isActive, pendingTimestampCount, onTimestamped]);

  const selected = orderedFiles[selectedIndex];
  // 選択中の資料のタイムスタンプの帯（付与の対象外＝代替証憑・請求書以外は出さない）。
  // 状態の文言（「タイムスタンプ 2026/07/10」など）はマウスオーバーと読み上げで出し、付与期限超過のときは付与日・付与エラーを 2 行目に足す。
  // 付与日は付与済のとき（付与期限超過で付与済のときを含む）だけ出し、それ以外はアイコンだけの帯にする
  const timestampView =
    selected && isTimestampTarget(selected) ? timestampBadgeOf(selected) : null;
  const timestampText = timestampView?.title
    ? `${timestampView.label}\n${timestampView.title}`
    : (timestampView?.label ?? '');
  const TimestampIcon = timestampView?.tone === 'green' ? ShieldCheck : Clock;
  const timestampGrantedDate =
    selected?.timestampStatus === '付与済' ? selected.timestampedAt : undefined;
  // 選択中の資料の回転角と、その資料の回転を変える処理（資料ごとに保持）
  const selectedId = selected?.id;
  const rotation = selectedId ? (rotationById[selectedId] ?? 0) : 0;
  // 90°・270° に回転しているか（プレビューを横幅ぴったりにせず、領域に収めて表示する）
  const isSidewaysPreview = Math.abs(rotation / 90) % 2 === 1;
  const setRotation = useCallback(
    (update: (current: number) => number) => {
      if (!selectedId) return;
      setRotationById((prev) => ({
        ...prev,
        [selectedId]: update(prev[selectedId] ?? 0),
      }));
    },
    [selectedId]
  );

  // D4: プレビューの表示優先順位
  //   pdfPreviewUrl（変換後PDF） → PDF原本 → 画像原本 → 既存 pageUrls（モックデータ）
  // D3: プレビュー可否もこの導出値に一本化する（拡張子だけで判定しない）
  const selectedPdfUrl =
    selected?.pdfPreviewUrl ??
    (selected?.originalUrl && isPdfFileName(selected.fileName)
      ? selected.originalUrl
      : undefined);
  const selectedImageUrl =
    selected?.originalUrl && isImageFileName(selected.fileName)
      ? selected.originalUrl
      : undefined;
  // 変換後PDFを表示しているときだけ D6 の注記を出す（PDF原本・画像には当たらない）
  const showsConvertedPdf = !!selected?.pdfPreviewUrl;
  // D5: DLは常に原本。
  // 原本を持たないモックデータは、表示中の内容から同じ拡張子のファイルを組み立ててDLさせる
  // （デモで原本DLの流れを見せるため。実装版ではS3の原本をそのまま配信する）。
  const canDownloadOriginal = !!selected?.originalUrl;
  const [isMockDownloading, setIsMockDownloading] = useState(false);

  const ownPageUrls =
    selected?.pageUrls ??
    (selected?.thumbnailUrl
      ? [selected.thumbnailUrl]
      : selectedImageUrl
        ? [selectedImageUrl]
        : []);
  // PDF は PDF.js でページごとの画像にして、画像と同じ表示に渡す
  // （回転・拡大表示・ページ送りを画像と共通にする）
  const pdfPages = usePdfPageImages(selectedPdfUrl);
  const isPdfLoading = pdfPages.status === 'loading';
  const pageUrls = selectedPdfUrl ? pdfPages.pageUrls : ownPageUrls;

  // モックデータ（原本なし）は、表示中のページ画像／サンプル内容から生成してDLできる
  const canDownloadMock =
    !canDownloadOriginal &&
    !!selected &&
    canBuildMockOriginal(selected.fileName, ownPageUrls);
  const canDownload = canDownloadOriginal || canDownloadMock;

  // paymentRound が変わったら表示を初期化
  useEffect(() => {
    setOrderedFiles(sortByKind(files));
    setSelectedIndex(0);
    // 支払回が変わると別の資料の集まりになるため、資料ごとに覚えた回転もリセットする
    setRotationById({});
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 支払回数が変わったときだけ表示を初期化する（files の参照の変化では選択位置を戻さない）
  }, [paymentRound]);

  // ペイン開き直し・タブ切り替えで初期化
  useEffect(() => {
    if (resetNonce > 0) {
      setOrderedFiles(sortByKind(files));
      setSelectedIndex(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 開き直し・タブ切替の合図（resetNonce）のときだけ初期化する
  }, [resetNonce]);

  // ペインを×で閉じたら拡大表示を閉じる。開き直したときに残さない（表示 5.項目一覧 No.5「閉じる」）。
  // タブの切り替えでは閉じない（設計書に記載が無いため今のまま）
  useEffect(() => {
    if (!isPaneOpen) setZoomPage(null);
  }, [isPaneOpen]);

  // プレビュー用の資料の取得（基本設計 6「根拠資料格納」③）。先頭の資料を取得し、続けて2〜10件目を取得する。
  // 11件目以降は選んだときに取得する。取得が終わっていない資料は「PDF取得中…」を表示する（モックは時間差で再現する）
  const [fetchedIds, setFetchedIds] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        sortByKind(files)
          .slice(0, 1)
          .map((f) => f.id)
      )
  );
  useEffect(() => {
    const list = sortByKind(files);
    setFetchedIds(new Set(list.slice(0, 1).map((f) => f.id)));
    const timer = window.setTimeout(() => {
      setFetchedIds(
        (prev) =>
          new Set([...prev, ...list.slice(1, PREFETCH_COUNT).map((f) => f.id)])
      );
    }, MOCK_FETCH_DELAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 支払回数・開き直しのときだけ取得の順番をやり直す（files の参照の変化では取り直さない）
  }, [paymentRound, resetNonce]);
  // 取得していない資料を選んだときは、その資料を取得する
  const isSelectedFetched = !selected || fetchedIds.has(selected.id);
  useEffect(() => {
    if (!selected || isSelectedFetched) return;
    const id = selected.id;
    const timer = window.setTimeout(
      () => setFetchedIds((prev) => new Set([...prev, id])),
      MOCK_FETCH_DELAY_MS
    );
    return () => window.clearTimeout(timer);
  }, [selected, isSelectedFetched]);

  // status/role が変わったら削除の確認・拡大表示を閉じる
  useEffect(() => {
    setDeleteTarget(null);
    setZoomPage(null);
    setSelectedIndex(0);
  }, [status, role]);

  const handleSelect = useCallback((index: number) => {
    setSelectedIndex(index);
    setZoomPage(null);
  }, []);
  const handlePrev = useCallback(() => {
    setSelectedIndex((i) => Math.max(0, i - 1));
    setZoomPage(null);
    setPanOffset({ x: 0, y: 0 });
  }, []);
  const handleNext = useCallback(() => {
    setSelectedIndex((i) => Math.min(orderedFiles.length - 1, i + 1));
    setZoomPage(null);
    setPanOffset({ x: 0, y: 0 });
  }, [orderedFiles.length]);

  const stripRef = useRef<HTMLDivElement>(null);
  const zoomLayerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    const target = strip.children[selectedIndex] as HTMLElement | undefined;
    target?.scrollIntoView({
      behavior: 'smooth',
      block: 'nearest',
      inline: 'nearest',
    });
    // サムネにフォーカスがある状態で ←／→ 等により選択が移ったら、フォーカスも新しい選択へ移す
    // （前に押したサムネにフォーカスが残ると、選択中ではない資料に枠が残って見えるため）
    const active = document.activeElement;
    if (target && active && active !== target && strip.contains(active))
      target.focus({ preventScroll: true });
  }, [selectedIndex, orderedFiles]);

  // 拡大表示で回転できるか（PDF も画像にしているので、ページがあれば回転できる）
  const canRotateZoom = pageUrls.length > 0;

  // 拡大表示中の資料送り（←/→）・ページ送り（↑/↓）。ボタンとキー操作で共通に使う。
  // 先頭・末尾で押しても何もしない。移動しないのに画像を非表示（読み込み待ち）へ切り替えると、
  // 読み込みイベントが来ないため拡大画像が消えたままになる。
  const moveZoomFile = (step: -1 | 1) => {
    const next = selectedIndex + step;
    if (next < 0 || next > orderedFiles.length - 1) return;
    setIsZoomImgReady(false);
    if (step < 0) handlePrev();
    else handleNext();
    setZoomPage(0);
    setPanOffset({ x: 0, y: 0 });
  };
  const moveZoomPage = (step: -1 | 1) => {
    if (zoomPage === null) return;
    const next = zoomPage + step;
    if (next < 0 || next > pageUrls.length - 1) return;
    setIsZoomImgReady(false);
    setZoomPage(next);
    setPanOffset({ x: 0, y: 0 });
  };

  useEffect(() => {
    if (zoomPage === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setZoomPage(null);
        return;
      }
      // ページ遷移: ↑/↓（ページ画像を持たない資料＝PDF・プレビュー非対応では端扱いで何もしない）
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        moveZoomPage(-1);
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        moveZoomPage(1);
      }
      // 回転: L＝左／R＝右（画像のときだけ。Ctrl+R の再読み込み等と区別するため修飾キー付きは対象外）
      const rotateStep = zoomRotateStepOf(e);
      if (rotateStep !== 0) {
        if (!canRotateZoom) return;
        e.preventDefault();
        setRotation((r) => r + rotateStep);
        return;
      }
      // ファイル遷移: ←/→（Ctrl+Alt+←/→ はペインの開閉に使うため、修飾キー付きは対象外）
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        moveZoomFile(-1);
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        moveZoomFile(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- moveZoomFile は描画のたびに作られるため入れない（キーの受付を張り直し続けないよう、拡大の状態が変わったときだけ張り直す）
  }, [
    zoomPage,
    selectedIndex,
    orderedFiles.length,
    pageUrls.length,
    handlePrev,
    handleNext,
    setRotation,
  ]);

  // ===== 通常表示（拡大していない状態）のキー操作 =====
  // ←／→ で前後の資料（サムネ）へ移動、L／R で回転。拡大表示中は上の拡大表示側の操作が優先。
  // 支払明細のグリッドや入力欄の矢印キーを横取りしないよう、フォーカスがこのタブの中にあるとき
  // （サムネやボタンを押した後など）か、どこにもフォーカスが無いときだけ反応する。
  // 削除確認の表示中・文字入力欄にいるときは反応しない。
  const viewerRootRef = useRef<HTMLDivElement>(null);
  // 表示タブが表示されたとき（［根拠資料］で開いた・付箋から展開した・タブを切り替えた）は、
  // フォーカスをこのタブの中へ移す。開いた直後はフォーカスが押したボタン（ペインの外）に残り、
  // 矢印キーが「ペインの外を操作中」と判定されて効かないため。既に中にあるときは動かさない。
  // 当てる先は選択中のサムネイル（資料が無いときはタブの枠）。
  useEffect(() => {
    if (!isActive) return;
    const frame = requestAnimationFrame(() => {
      const root = viewerRootRef.current;
      if (!root || root.contains(document.activeElement)) return;
      // 選択中のサムネイルだけが Tab で止まる（tabindex="0"）
      const thumb =
        stripRef.current?.querySelector<HTMLElement>('[tabindex="0"]');
      (thumb ?? root).focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [isActive, resetNonce]);
  useEffect(() => {
    if (!isActive || zoomPage !== null || deleteTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      const isInViewer =
        !target ||
        target === document.body ||
        !!viewerRootRef.current?.contains(target);
      if (!isInViewer) return;
      if (
        target &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
      )
        return;
      const hasModifier = e.ctrlKey || e.altKey || e.metaKey || e.shiftKey;
      if (!hasModifier && e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
        return;
      }
      if (!hasModifier && e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
        return;
      }
      const rotateStep = zoomRotateStepOf(e);
      if (rotateStep !== 0 && selected) {
        e.preventDefault();
        setRotation((r) => r + rotateStep);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isActive,
    zoomPage,
    deleteTarget,
    selected,
    handlePrev,
    handleNext,
    setRotation,
  ]);

  // D5: ダウンロードは常に原本（アップロードされたままの形式・ファイル名）。
  // 原本を持たないモックデータは、表示中のページ画像（.pdf）またはサンプル内容（.xlsx）から
  // ファイルを組み立てて渡す。生成できない形式はボタンが無効なのでここには来ない。
  const handleDownload = async (file: EvidenceFile) => {
    if (file.originalUrl) {
      downloadOriginal(file.originalUrl, file.fileName);
      return;
    }
    const urls =
      file.pageUrls ?? (file.thumbnailUrl ? [file.thumbnailUrl] : []);
    if (!canBuildMockOriginal(file.fileName, urls)) return;
    setIsMockDownloading(true);
    try {
      const url = await buildMockOriginalUrl(file.fileName, urls);
      if (!url) return;
      downloadOriginal(url, file.fileName);
      // DL開始後に解放する（即座に revoke すると保存が始まらない）
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } finally {
      setIsMockDownloading(false);
    }
  };

  // D5: ZIP一括DLも原本一式が対象。ZIP生成はモックのまま。
  const handleDownloadAll = () => {
    const zipName = `根拠資料_${paymentSlipNo}_${paymentRound}回目.zip`;

    // 空ZIPファイル
    const emptyZipBytes = new Uint8Array([
      0x50, 0x4b, 0x05, 0x06, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
      0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    ]);

    const blob = new Blob([emptyZipBytes], {
      type: 'application/zip',
    });

    const url = URL.createObjectURL(blob);

    downloadOriginal(url, zipName);

    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  };

  // 資料を削除する。No. を振り直し、同じ位置（末尾を消したときは1つ前）の資料を選ぶ（表示 EV-06 ④）。
  // 削除はここでは確定しない（通常時は親画面の［保存］、検印後はペイン内の［登録］で確定する。
  // 2026-11-20 共通セッション 決定 No.6・7）。そのため削除したとは知らせない
  const deleteFile = (id: string) => {
    const remaining = removeEvidenceAndRenumber(orderedFiles, id);
    setOrderedFiles(remaining);
    setSelectedIndex((cur) => selectedIndexAfterDelete(cur, remaining.length));
    setZoomPage(null);
    onDeleteFile?.(id);
  };
  const handleDeleteCommit = () => {
    if (!deleteTarget) return;
    deleteFile(deleteTarget.id);
    setDeleteTarget(null);
  };

  useEffect(() => {
    if (zoomPage === null) return;
    const el = zoomLayerRef.current;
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
  }, [zoomPage, fitScale]);

  useEffect(() => {
    if (zoomPage === null) {
      setZoomScale(1);
      setFitScale(1);
      setPanOffset({ x: 0, y: 0 });
    }
  }, [zoomPage]);

  // 拡大表示の画像を「表示可」にしてスケールを合わせる。
  // onLoad からも、読み込み済み判定（下の useEffect）からも呼ぶ。
  // 90°・270° 回転しているときは縦横を入れ替えて、回転後の見た目が表示領域に収まる倍率にする。
  const rotationRef = useRef(rotation);
  rotationRef.current = rotation;
  const applyZoomImageFit = useCallback((img: HTMLImageElement) => {
    const c = zoomLayerRef.current;
    const cw = c ? c.clientWidth : window.innerWidth;
    const ch = c ? c.clientHeight - 48 : window.innerHeight - 56;
    const isQuarterTurned = Math.abs(rotationRef.current / 90) % 2 === 1;
    const nw = isQuarterTurned
      ? img.naturalHeight || img.height
      : img.naturalWidth || img.width;
    const nh = isQuarterTurned
      ? img.naturalWidth || img.width
      : img.naturalHeight || img.height;
    if (nw > 0 && nh > 0) {
      const scale = Math.min(cw / nw, ch / nh, 1);
      setFitScale(scale);
      setZoomScale(scale);
    }
    setPanOffset({ x: 0, y: 0 });
    setIsZoomImgReady(true);
  }, []);

  // ファイルまたはページが切り替わったらロード完了フラグをリセット（スケール確定前の大表示フラッシュを防ぐ）
  useEffect(() => {
    if (zoomPage !== null) setIsZoomImgReady(false);
  }, [zoomPage, selectedIndex]);

  // 拡大表示中にペインの幅を変えたら、画像を新しい表示領域に合わせ直す。
  // 拡大操作中（倍率が「全体表示」より大きい）のときは、利用者の倍率・位置を保つため何もしない。
  const isAtFitRef = useRef(true);
  isAtFitRef.current = zoomScale <= fitScale;
  useEffect(() => {
    if (zoomPage === null) return;
    const layer = zoomLayerRef.current;
    if (!layer) return;
    const observer = new ResizeObserver(() => {
      const img = zoomImgRef.current;
      if (!isAtFitRef.current || !img || !img.complete) return;
      if (img.naturalWidth > 0) applyZoomImageFit(img);
    });
    observer.observe(layer);
    return () => observer.disconnect();
  }, [zoomPage, applyZoomImageFit]);

  // 拡大表示中に回転したら、回転後の向きで表示領域に収まるよう合わせ直す
  useEffect(() => {
    if (zoomPage === null) return;
    const img = zoomImgRef.current;
    if (img && img.complete && img.naturalWidth > 0) applyZoomImageFit(img);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 回転したときだけ画像の大きさを合わせ直す（applyZoomImageFit は描画のたびに作られる）
  }, [rotation]);

  // 資料を送った先の画像が「既に読み込み済み」のときは onLoad が発火しない。
  // モックデータのように複数の資料が同じ画像URLを使っていると、
  // これを拾わないと opacity-0 のまま＝何も表示されない状態になる。
  useEffect(() => {
    if (zoomPage === null) return;
    const img = zoomImgRef.current;
    if (img && img.complete && img.naturalWidth > 0) applyZoomImageFit(img);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 拡大するページ・ファイルが変わったときだけ画像の大きさを合わせ直す（applyZoomImageFit は描画のたびに作られる）
  }, [zoomPage, selectedIndex, pageUrls]);

  // 拡大表示中に資料を送ったときの整合を保つ。
  // ページ数が減った資料へ移ったらページ番号を先頭へ丸める（これをしないと何も表示されない）。
  // 画像ページもPDFも持たない資料（プレビュー非対応・PDF取得中）へ移っても拡大表示は閉じず、
  // 拡大表示の中に「プレビュー非対応」等を出して、そのまま ←/→ で次の資料へ送れるようにする。
  useEffect(() => {
    if (zoomPage === null) return;
    if (pageUrls.length > 0 && zoomPage > pageUrls.length - 1) setZoomPage(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- ここで zoomPage を変えるため、依存に入れると繰り返し動く。選んだファイルが変わったときだけ範囲を直す
  }, [selectedIndex, pageUrls.length]);
  // 拡大表示で、PDFも画像ページも出せない資料か
  const isZoomUnpreviewable = pageUrls.length === 0;

  useEffect(() => {
    if (zoomScale <= fitScale) setPanOffset({ x: 0, y: 0 });
  }, [zoomScale, fitScale]);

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

  const Icon = selected ? iconForFile(selected.fileName) : FileQuestion;
  const isFirst = selectedIndex <= 0;
  const isLast = selectedIndex >= orderedFiles.length - 1;
  // 選択中の資料を削除できるか（基本設計 補足_ステータス別。支払回数が正式証憑格納済の間は削除できない）
  const deleteScope = selected
    ? evidenceDeleteScopeOf(status, role, selected, isUnarrivedResolved)
    : undefined;
  const canDeleteSelected = !!deleteScope?.canDelete;
  const deleteBlockedReason = deleteScope?.blockedReason ?? lockedReason;
  // 「代替証憑」のバッジ・サムネイルの印の色。アップロードタブの請求書タブの状態のバッジと同じく、
  // 支払回数が未着の間は赤、正式証憑格納済（全ての資料がそろったことを確認済み）なら濃い青にする
  const substituteBadgeColor = isUnarrivedResolved
    ? 'bg-blue-700'
    : 'bg-red-600';
  const substituteBadgeTitle = isUnarrivedResolved
    ? '未着のため、正式な資料の代わりに登録した資料です（この支払回数は正式証憑格納済）'
    : '未着のため、正式な資料の代わりに登録した資料です';
  // 代替証憑（未着の請求書）→「代替証憑」バッジ＋回収予定日、正式な請求書 → 受領形態＋発行日（修正指示8・9）
  const selectedIsSubstitute = !!selected && isSubstituteEvidence(selected);
  const selectedShowsInvoiceFields =
    !!selected && isInvoiceKind(selected.kind) && !selectedIsSubstitute;

  // 1 資料に対する操作ボタン（ダウンロード・削除）。ファイル名の右に置く（2026-11-13 の Figma コメント B-4）。
  // 行を増やさないよう、アイコンだけのボタンにして名前はマウスオーバー（title）で出す。
  // 表示・非表示ではなく活性・非活性で切り替える（資料が0件のときも表示して非活性にする）。
  const hasSelected = !!selected;
  const actionButtons = (
    <div className="flex shrink-0 items-center gap-1 [&>button]:h-7">
      {/* D5: ダウンロードは常に原本（タイムスタンプ付与済でもタイムスタンプ付きPDFは渡さない） */}
      <button
        type="button"
        className="btn-toolbar-outline disabled:cursor-not-allowed disabled:opacity-50"
        onClick={() => selected && handleDownload(selected)}
        disabled={!hasSelected || !canDownload || isMockDownloading}
        aria-label="原本をダウンロード"
        title={
          canDownloadOriginal
            ? '原本をダウンロードする'
            : canDownloadMock
              ? '原本をダウンロードする'
              : 'この形式はモックではダウンロードできません'
        }
      >
        {isMockDownloading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Download className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
      <button
        type="button"
        className={`btn-toolbar-outline disabled:cursor-not-allowed disabled:opacity-50 ${canDeleteSelected ? 'text-red-700' : ''}`}
        onClick={() => selected && setDeleteTarget(selected)}
        aria-label="削除"
        disabled={!canDeleteSelected}
        title={
          canDeleteSelected
            ? 'この資料を削除する'
            : hasSelected
              ? deleteBlockedReason
              : '削除'
        }
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );

  // 修正指示6: 登録済み根拠資料の一括ダウンロード。0件のときは非活性。
  // 全ての資料に対する操作のため、サムネの列の右端に置き、全件数とセットで出す（2026-11-13 の Figma コメント B-7）
  // 画像あり・画像なし（?thumb=none）とも同じ形（縦積み、件数は上に重ねる）。
  // 画像なしはサムネの枠が低いため、サムネと同じ高さ（2.4375rem）に収まるよう上下の余白とすき間を詰める。
  // btn-toolbar-outline の余白・すき間はレイヤーの外の CSS で決まっているため、! で上書きする
  const bulkDownloadButton = (
    <button
      type="button"
      className={`btn-toolbar-outline relative shrink-0 flex-col disabled:cursor-not-allowed disabled:opacity-50 ${
        thumbMode === 'none'
          ? 'h-[2.4375rem] justify-end gap-0.5! pt-0! pb-[0.1875rem]!'
          : ''
      }`}
      onClick={handleDownloadAll}
      disabled={orderedFiles.length === 0}
      aria-label={`一括ダウンロード（${orderedFiles.length}件）`}
      title={`登録済みの根拠資料（${orderedFiles.length}件）をまとめてダウンロードする`}
    >
      {/* 件数の文字が枠の上端に付かないよう、上に 0.0625rem の余白を取る（Figma コメント B-2・B-11 の横並びの確認） */}
      <span
        className={`absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gray-700 px-1.5 pt-[0.0625rem] text-xs font-bold text-white ${
          thumbMode === 'none' ? '-top-3' : '-top-2'
        }`}
      >
        {orderedFiles.length}件
      </span>
      {/* 画像なしは件数のバッジと重ならないよう、バッジを少し上げ、アイコンを少し小さくして下に寄せる */}
      {/* 規約例外（重ね表示）：画像なしは件数のバッジがボタンの上に重なるため、アイコンを w-3 h-3 にして重ならないようにする */}
      <Download
        className={`shrink-0 ${thumbMode === 'none' ? 'h-3 w-3' : 'h-4 w-4'}`}
        aria-hidden="true"
      />
      {/* 規約例外（2行ラベル）：アイコンと「一括DL」を縦に積むボタンのため、行間を詰める（leading-none） */}
      <span className="text-xs leading-none font-bold">一括DL</span>
    </button>
  );

  return (
    <div
      ref={viewerRootRef}
      // 表示タブを開いたときにフォーカスを受ける（キー操作のため）。Tab の移動先には含めず、枠も出さない
      tabIndex={-1}
      className="relative flex-1 flex flex-col overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500"
    >
      {orderedFiles.length === 0 ? (
        <>
          {/* 0件のときも、資料があるときと同じ組み立てにする。
              上＝情報行（ダウンロード・削除は非活性で、資料があるときと同じ右の位置）、中＝プレビューの場所（0件の文）、
              下＝サムネイルの列（前後のボタンは非活性）と、右端の一括 DL（非活性。Figma コメント B-7 と同じ位置） */}
          <div className="max-h-1/2 shrink-0 border-b border-gray-300 px-4 py-2">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1" />
              {actionButtons}
              {/* 資料があるときの開閉のボタン（幅 1.5rem）の分を空けて、ダウンロード・削除を同じ位置にする */}
              <span className="h-6 w-6 shrink-0" aria-hidden="true" />
            </div>
          </div>
          <div className="flex-1 flex items-center justify-center bg-gray-100 p-8">
            <p className="text-sm text-gray-600">
              この支払回数には根拠資料が登録されていません
            </p>
          </div>
          <div className="border-t border-gray-300 bg-white shrink-0">
            <div className="flex items-center gap-1 px-2 pt-2.5 pb-1.5">
              <button
                type="button"
                disabled
                className="shrink-0 flex h-8 w-6 items-center justify-center rounded text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
                aria-label="前へ"
                title="前の資料（←）"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="min-w-0 flex-1" />
              <button
                type="button"
                disabled
                className="shrink-0 flex h-8 w-6 items-center justify-center rounded text-gray-600 disabled:opacity-30 disabled:cursor-not-allowed"
                aria-label="次へ"
                title="次の資料（→）"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="ml-1 shrink-0">{bulkDownloadButton}</div>
            </div>
          </div>
        </>
      ) : (
        <>
          {/* 選択中資料の情報行。高いときは中でスクロールし、プレビューの高さを残す */}
          <div className="max-h-1/2 shrink-0 overflow-y-auto border-b border-gray-300 px-4 py-2">
            {/* 1行目：バッジ（資料区分・代替証憑・正式証憑）＋ファイル名＋ダウンロード・削除＋開閉。
                表示順／総件数（「1 / 6」）は 2026-11-13 の Figma コメント B-4 で廃止（総件数は一括 DL の件数で分かる）。
                未着・未着紐付け完了・紐付けのバッジは 2026-11-05 に廃止。
                ダウンロード・削除は開閉によらずここに置く（開閉のボタンの位置が変わらないようにする） */}
            <div className="flex items-center gap-2">
              <span
                className={`shrink-0 rounded border border-gray-300 bg-white px-2 text-xs font-bold text-gray-700 ${BADGE_PAD_Y_CLASS}`}
              >
                {selected.kind}
              </span>
              {selectedIsSubstitute && (
                <span
                  className={`shrink-0 rounded px-2 text-xs font-bold text-white ${BADGE_PAD_Y_CLASS} ${substituteBadgeColor}`}
                  title={substituteBadgeTitle}
                >
                  代替証憑
                </span>
              )}
              {selected.afterSeal && (
                <span
                  className={`shrink-0 rounded px-2 text-xs font-bold text-white ${BADGE_PAD_Y_CLASS} ${FORMAL_BADGE_COLOR}`}
                  title={FORMAL_BADGE_TITLE}
                >
                  正式証憑
                </span>
              )}
              <span
                className="min-w-0 flex-1 truncate text-sm font-bold text-gray-900"
                title={selected.fileName}
              >
                {selected.fileName}
              </span>
              {actionButtons}
              {/* 情報の開閉（試作）。閉じると属性・備考・タイムスタンプを隠し、プレビューを広げる */}
              <button
                type="button"
                onClick={() => setIsInfoCollapsed((v) => !v)}
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-gray-500 hover:bg-gray-100 hover:text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                aria-expanded={!isInfoCollapsed}
                aria-label={
                  isInfoCollapsed
                    ? '資料の情報を開く'
                    : '資料の情報を折りたたむ'
                }
                title={
                  isInfoCollapsed
                    ? '資料の情報を開く'
                    : '資料の情報を折りたたむ'
                }
              >
                {isInfoCollapsed ? (
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {/* 情報は開閉カードと同じ動きで開閉する（ExpandArea。UX-250）。見出しの行との間（0.25rem）も動く中に入れる */}
            <ExpandArea open={!isInfoCollapsed}>
              <div className="pt-1">
                <>
                  {/* 2行目：属性を横1列に並べる（修正指示8・9、回答D-2・D-5）。狭いときは折り返す
                代替証憑     … 回収予定日・登録日
                正式な請求書 … 受領形態・発行日・登録日・タイムスタンプ
                それ以外     … 登録日
                未設定は「-」で表示。ラベルは「回収予定日:」＋値の形（表示 5.項目一覧 No.14〜16・19）。
                項目名と値は小さな間（0.25rem）で近づけ、項目名は薄い色にする（2026-11-13 の Figma コメント B-5・A-9。
                薄くするのはコントラスト比 4.5:1 を保てるサブテキストの色まで）。
                タイムスタンプはアイコンと付与日の入ったバッジ（帯）にし、文言はマウスオーバーで出す。いつもの幅（約 576px）で
                同じ行の右端に入る（間を詰めると窮屈なため、文字をやめた）。
                タイムスタンプ（付与日）は登録日の右に置き、縦を詰めてプレビューを広げる（2026-11-13 の Figma コメント B-6） */}
                  <div className="mt-0.5 mb-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <dl className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                      {selectedIsSubstitute && (
                        <div className="flex gap-1">
                          <dt className="text-muted-foreground">回収予定日:</dt>
                          <dd className="text-gray-800">
                            {selected.collectionDate || '-'}
                          </dd>
                        </div>
                      )}
                      {selectedShowsInvoiceFields && (
                        <>
                          <div className="flex gap-1">
                            <dt className="text-muted-foreground">受領形態:</dt>
                            <dd className="text-gray-800">
                              {selected.receiptFormat ?? 'PDF電子'}
                            </dd>
                          </div>
                          <div className="flex gap-1">
                            <dt className="text-muted-foreground">発行日:</dt>
                            <dd className="text-gray-800">
                              {selected.issueDate || '2026/08/09'}
                            </dd>
                          </div>
                        </>
                      )}
                      <div className="flex gap-1">
                        <dt className="text-muted-foreground">登録日:</dt>
                        <dd className="text-gray-800">{selected.updatedAt}</dd>
                      </div>
                    </dl>
                    {/* タイムスタンプの帯。情報行の右端（ファイル名の行のダウンロード・削除・開閉のボタンの右端）に寄せる。
                      帯の中にアイコンと付与日を入れる（「タイムスタンプ」の文字は出さない）。日付の色は帯の状態の色。
                      帯の高さは日付の有無によらず 1.25rem にし、行の中で上下の中央に置く。帯の中の日付の行の高さ（1rem）は
                      左の項目名・値と同じため、ベースラインがそろう。帯は上下に 0.125rem ずつ行からはみ出させ（-my-0.5）、
                      行の高さ（1rem）を変えない（ファイル名の行から項目名・値・備考の枠までの距離を、帯の無い行と同じにする） */}
                    {timestampView && (
                      <span
                        role="img"
                        className={`ml-auto -my-0.5 flex h-5 shrink-0 items-center gap-1 rounded px-1.5 text-xs ${TIMESTAMP_TONE_CLASS[timestampView.tone]}`}
                        title={timestampText}
                        aria-label={timestampText.replace('\n', '／')}
                      >
                        <TimestampIcon
                          className={`h-4 w-4 ${timestampView.pulse ? 'animate-pulse' : ''}`}
                          aria-hidden="true"
                        />
                        {timestampGrantedDate && (
                          <span aria-hidden="true">{timestampGrantedDate}</span>
                        )}
                      </span>
                    )}
                  </div>
                  {/* D6: プレビューがPDF変換後の内容であることの注記 */}
                  {showsConvertedPdf && (
                    <p className="mt-1 flex items-start gap-1 text-xs text-gray-500">
                      <AlertCircle
                        className="mt-0.5 h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      プレビューはPDF変換後の内容です。原本と体裁が異なる場合があります。
                    </p>
                  )}
                  {/* 備考 */}
                  {/* プレビューを広く取るため、備考は見出しと同じ行に並べ、2行まで出す。
                長い備考は省略し、マウスオーバーで全文を出す */}
                  <div
                    className="mt-1 flex items-start gap-1.5 rounded-md border border-gray-200 bg-gray-50 px-2 py-1"
                    title={selected.memo || undefined}
                  >
                    <StickyNote
                      className="mt-0.5 h-4 w-4 shrink-0 text-gray-500"
                      aria-hidden="true"
                    />
                    <span className="shrink-0 text-xs font-bold text-gray-500">
                      備考
                    </span>
                    <p
                      className={`min-w-0 flex-1 line-clamp-2 break-words text-xs ${selected.memo ? 'text-gray-800' : 'text-gray-400'}`}
                    >
                      {selected.memo || '（未入力）'}
                    </p>
                  </div>
                  {/* タイムスタンプ＋操作ボタンの行（修正指示10・回答D-3）は 2026-11-13 の Figma コメント B-4・B-6・B-7 で廃止。
                タイムスタンプは属性の行、ダウンロード・削除は1行目、一括ダウンロードはサムネの列の右端へ移した */}
                </>
              </div>
            </ExpandArea>
          </div>

          {/* 大プレビュー */}
          <div className="relative min-h-0 flex-1 overflow-x-hidden overflow-y-auto bg-gray-100 p-2">
            {/* 資料送りボタン。拡大表示中は拡大表示側の＜＞を使うため、
                ここには出さない（同じボタンが2組見えて誤操作の原因になる）。
                プレビューを横幅いっぱいに出すため、左右に場所を取らずプレビューの上に重ねる */}
            {zoomPage === null && (
              <div className="pointer-events-none sticky top-1/2 z-10 flex h-0 justify-between">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={isFirst}
                  className={`${PREVIEW_OVERLAY_BUTTON_CLASS} -translate-y-1/2 disabled:cursor-not-allowed disabled:opacity-30`}
                  aria-label="前の資料"
                  title="前の資料"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={isLast}
                  className={`${PREVIEW_OVERLAY_BUTTON_CLASS} -translate-y-1/2 disabled:cursor-not-allowed disabled:opacity-30`}
                  aria-label="次の資料"
                  title="次の資料"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* 回転はプレビューの見え方を変える操作なので、プレビューの右上に重ねる */}
            <div className="pointer-events-none sticky top-0 z-10 flex h-0 justify-end gap-2">
              <button
                type="button"
                className={PREVIEW_OVERLAY_BUTTON_CLASS}
                onClick={() => setRotation((r) => r - 90)}
                aria-label="左に回転"
                aria-keyshortcuts={ZOOM_ROTATE_LEFT_KEY}
                title={`左に回転（${ZOOM_ROTATE_LEFT_KEY}）`}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={PREVIEW_OVERLAY_BUTTON_CLASS}
                onClick={() => setRotation((r) => r + 90)}
                aria-label="右に回転"
                aria-keyshortcuts={ZOOM_ROTATE_RIGHT_KEY}
                title={`右に回転（${ZOOM_ROTATE_RIGHT_KEY}）`}
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* D4: 変換後PDF → PDF原本 → 画像 → 既存 pageUrls → 非対応 の順で表示 */}
            {!isSelectedFetched ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-gray-500">
                <Loader2
                  className="h-8 w-8 animate-spin text-brand-blue"
                  aria-hidden="true"
                />
                <p className="text-sm">PDF取得中…</p>
              </div>
            ) : selected.convertStatus === 'converting' || isPdfLoading ? (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-gray-500">
                <Loader2
                  className="h-8 w-8 animate-spin text-brand-blue"
                  aria-hidden="true"
                />
                <p className="text-sm">PDF取得中…</p>
              </div>
            ) : pageUrls.length > 0 ? (
              // 横幅ぴったりで表示する（縦に長い資料はペインの中で縦スクロール）。
              // 90°・270° に回転したときは、回転後の見た目がはみ出さないよう、これまでどおり領域に収める
              <div
                className={`flex flex-col items-center gap-4 ${isSidewaysPreview ? 'h-full' : ''}`}
              >
                {pageUrls.map((url, i) => (
                  <div
                    // 資料ごとに要素を作り直す。資料ごとに回転角が違うため、使い回すと
                    // 角度の差（例：360°→0°）の分だけ回転アニメーションが走ってしまう
                    key={`${selected.id}-${i}`}
                    className={`relative flex flex-col items-center ${isSidewaysPreview ? 'max-h-full' : 'w-full'}`}
                  >
                    <button
                      type="button"
                      onClick={() => setZoomPage(i)}
                      className={`cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${isSidewaysPreview ? 'max-h-full' : 'w-full'}`}
                      aria-label={`${selected.fileName} ${i + 1}ページ目を拡大表示`}
                      title="クリックで拡大"
                    >
                      {/* 規約例外（可変サイズの画像）：大きさが画像ごとに違うため width／height は付けず、枠の大きさを CSS で決める */}
                      <img
                        loading="lazy"
                        src={url}
                        alt={`${selected.fileName} ${i + 1}ページ目`}
                        className={`shadow-md bg-white transition-transform ${isSidewaysPreview ? 'max-w-full max-h-full object-contain' : 'h-auto w-full'}`}
                        // 回転角は操作に応じて JS で決まる（inline style 例外：JS動的計算値）
                        style={{
                          transform: `rotate(${rotation}deg)`,
                        }}
                      />
                    </button>
                    {pageUrls.length > 1 && (
                      <span className="mt-1 text-xs text-gray-500">
                        {i + 1} / {pageUrls.length} ページ
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center gap-3 text-gray-500">
                <Icon className="h-16 w-16" aria-hidden="true" />
                <p className="text-sm text-center">プレビュー非対応</p>
                <button
                  type="button"
                  className="btn-toolbar-outline disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => handleDownload(selected)}
                  disabled={!canDownload || isMockDownloading}
                  aria-label="原本をダウンロード"
                  title={
                    canDownloadOriginal
                      ? '原本をダウンロードする'
                      : canDownloadMock
                        ? '原本をダウンロードする'
                        : 'この形式はモックではダウンロードできません'
                  }
                >
                  {isMockDownloading ? (
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Download className="h-4 w-4" aria-hidden="true" />
                  )}
                  {/* 文字の上下の位置の補正（Figma コメント B-2。EvidenceUploadPane の TOOLBAR_BUTTON_LABEL_NUDGE_CLASS と同じ） */}
                  <span className="translate-y-[0.0625rem]">
                    原本をダウンロード
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* フィルムストリップ */}
          <div className="border-t border-gray-300 bg-white shrink-0">
            <div className="flex items-center gap-1 px-2 pt-2.5 pb-1.5">
              <button
                type="button"
                onClick={handlePrev}
                disabled={isFirst}
                className="shrink-0 flex h-8 w-6 items-center justify-center rounded text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label="前へ"
                title="前の資料（←）"
                aria-keyshortcuts="ArrowLeft"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div ref={stripRef} className="flex-1 flex gap-2 overflow-hidden">
                {orderedFiles.map((file, index) => {
                  const ThumbIcon = iconForFile(file.fileName);
                  const isActiveThumb = index === selectedIndex;
                  // 代替証憑・正式証憑の印（サムネのマーカー・ホバー文言）
                  const isSubstituteThumb = isSubstituteEvidence(file);
                  const isFormalThumb = !!file.afterSeal;
                  const thumbInfoText = isSubstituteThumb
                    ? '代替証憑'
                    : isFormalThumb
                      ? '正式証憑'
                      : '';
                  // 代替証憑・正式証憑の印。画像ありは画像の右下、画像なしは1段目の右に置く
                  // 文字が印の枠の上端・右端に付いて欠けて見えないよう、左右 0.25rem・上 0.0625rem の余白を取る（Figma コメント B-11）
                  const thumbMarker =
                    isSubstituteThumb || isFormalThumb ? (
                      <span
                        className={`block whitespace-nowrap px-1 pt-[0.0625rem] text-xs font-bold text-white ${
                          thumbMode === 'none' ? 'rounded-bl' : 'rounded-tl'
                        } ${isSubstituteThumb ? substituteBadgeColor : FORMAL_BADGE_COLOR}`}
                        aria-hidden="true"
                      >
                        {thumbInfoText}
                      </span>
                    ) : null;
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => handleSelect(index)}
                      onMouseEnter={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        setHoverInfo({
                          x: rect.left + rect.width / 2,
                          y: rect.top - 4,
                          text: `${file.no}. ${file.kind}\n${file.fileName}${thumbInfoText ? `\n${thumbInfoText}` : ''}`,
                        });
                      }}
                      onMouseLeave={() => setHoverInfo(null)}
                      // サムネは No と資料区分が分かる範囲で小さくする（2026-11-13 の Figma コメント B-1）。
                      // 画像なしの表示（?thumb=none）は、No.・資料区分名・バッジが入る幅にする。
                      // 元の大きさ（?thumb=large）は直しの前の幅 4.5rem
                      className={`relative shrink-0 rounded border-2 transition-colors focus:outline-none ${
                        thumbMode === 'none'
                          ? 'w-20'
                          : thumbMode === 'large'
                            ? 'w-18'
                            : 'w-16'
                      } ${
                        isActiveThumb
                          ? 'border-blue-700'
                          : 'border-gray-300 hover:border-blue-400'
                      }`}
                      aria-label={`${file.no}. ${file.kind} ${file.fileName}${thumbInfoText ? ` ${thumbInfoText}` : ''}`}
                      aria-current={isActiveThumb}
                      // Tab で止まるのは選択中の1枚だけ（←／→ で移動する）。フォーカスは選択に追従し、
                      // フォーカス中の目印は選択中の濃い青枠が兼ねる（別のフォーカスリングは出さない）
                      tabIndex={isActiveThumb ? 0 : -1}
                    >
                      {thumbMode === 'none' ? (
                        // 画像なし：1段目の左に No、右に代替証憑・正式証憑の印。2段目に資料区分名（付与待ちの印はその左）。
                        // 高さは画像ありにそろえず低いまま（サムネの列の縦幅を広げない）
                        <>
                          <div className="flex h-4 items-start justify-between">
                            <span className="rounded-br bg-gray-700 px-1 text-xs font-bold text-white">
                              {file.no}
                            </span>
                            {thumbMarker}
                          </div>
                          {/* 規約例外（重ね表示）：サムネイルの枠の中の小さい種類名のため、行間を詰める（leading-tight） */}
                          <div className="flex items-center justify-center gap-0.5 px-0.5 py-0.5 text-xs leading-tight text-gray-700">
                            {isTimestampPending(file) && (
                              <span
                                className="flex shrink-0 items-center text-gray-600"
                                title="タイムスタンプ付与待ち"
                              >
                                {/* 規約例外（重ね表示）：サムネイルに重ねる小さいバッジの中のアイコンのため w-3 h-3 */}
                                <Clock
                                  className="h-3 w-3 animate-pulse"
                                  aria-hidden="true"
                                />
                              </span>
                            )}
                            <span className="min-w-0 truncate">
                              {file.kind}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          {/* 画像の枠。No は左上、付与待ちの印は右上、代替証憑・正式証憑の印は右下に重ねる。
                              印の文字の行の高さを文字の大きさより小さくすると、メイリオの文字が印の枠からはみ出し、
                              画像の枠で切れるため、行の高さは 1rem にする（2026-11-13 の Figma コメント B-11） */}
                          <div
                            className={`relative flex items-center justify-center overflow-hidden bg-gray-100 ${
                              thumbMode === 'large' ? 'h-15' : 'h-10'
                            }`}
                          >
                            <span className="absolute left-0 top-0 z-10 rounded-br bg-gray-700 px-1 text-xs font-bold text-white">
                              {file.no}
                            </span>
                            {file.thumbnailUrl ? (
                              // 規約例外（可変サイズの画像）：大きさが画像ごとに違うため width／height は付けず、枠の大きさを CSS で決める
                              <img
                                src={file.thumbnailUrl}
                                alt=""
                                loading="lazy"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <ThumbIcon
                                className="h-5 w-5 text-gray-400"
                                aria-hidden="true"
                              />
                            )}
                            {isTimestampPending(file) && (
                              <span
                                className="absolute right-0 top-0 z-10 flex items-center rounded-bl bg-gray-700/85 px-0.5 py-0.5 text-white"
                                title="タイムスタンプ付与待ち"
                              >
                                {/* 規約例外（重ね表示）：サムネイルに重ねる小さいバッジの中のアイコンのため w-3 h-3 */}
                                <Clock
                                  className="h-3 w-3 animate-pulse"
                                  aria-hidden="true"
                                />
                              </span>
                            )}
                            {/* 代替証憑・正式証憑のマーカー（どちらも右下。2026-11-18 の Figma コメント A-5） */}
                            {thumbMarker && (
                              <span className="absolute bottom-0 right-0 z-10">
                                {thumbMarker}
                              </span>
                            )}
                          </div>
                          {/* 規約例外（重ね表示）：サムネイルの枠の中の小さい種類名のため、行間を詰める（leading-tight） */}
                          <div className="truncate px-0.5 py-0.5 text-center text-xs leading-tight text-gray-700">
                            {file.kind}
                          </div>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={handleNext}
                disabled={isLast}
                className="shrink-0 flex h-8 w-6 items-center justify-center rounded text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label="次へ"
                title="次の資料（→）"
                aria-keyshortcuts="ArrowRight"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <div className="ml-1 shrink-0">{bulkDownloadButton}</div>
            </div>
          </div>
          {/* 高速ツールチップ — transform 親の影響を受けないよう body に portal レンダリング */}
          {hoverInfo &&
            createPortal(
              <div
                className="fixed z-70 pointer-events-none -translate-x-1/2 -translate-y-full rounded bg-gray-900 px-2 py-1.5 text-xs text-white shadow-lg"
                // 表示位置はホバーしたサムネの座標から JS で算出する（inline style 例外：JS動的計算値）
                style={{ left: hoverInfo.x, top: hoverInfo.y }}
              >
                {hoverInfo.text.split('\n').map((line, i) => (
                  <div key={i}>{line}</div>
                ))}
              </div>,
              document.body
            )}
        </>
      )}
      {/* 拡大表示（ライトボックス）。PDF もページの画像として表示する */}
      {zoomPage !== null &&
        selected &&
        (pageUrls[zoomPage] || isZoomUnpreviewable) && (
          <div
            // 重なり順はペイン内で決まる。ペイン左端の幅変更ハンドル（z-40／z-50）より下に置き、
            // 拡大表示中もペインの幅を変えられるようにする（ペイン内の表示 z-10〜z-20 よりは上）
            className="absolute inset-0 z-30 bg-black/80 overflow-hidden"
            role="dialog"
            aria-modal="true"
            aria-label={`${selected.fileName} の拡大表示`}
            ref={zoomLayerRef}
            // ×ボタン・ESC に加え、背景クリックでも閉じる
            onClick={() => setZoomPage(null)}
          >
            {/* 上部コントロールバー */}
            <div
              className="absolute top-0 left-0 right-0 z-20 flex items-center gap-2 bg-gradient-to-b from-black/70 to-transparent px-4 py-2"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="min-w-0 flex-1 truncate text-sm text-white">
                {selected.fileName}
                {pageUrls.length > 1 &&
                  `${FW_SPACE}${zoomPage + 1} / ${pageUrls.length} ページ`}
                {zoomScale > 1 &&
                  `${FW_SPACE}（${Math.round(zoomScale * 100)}%）`}
              </span>
              {canRotateZoom && (
                <>
                  <button
                    type="button"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    onClick={() => setRotation((r) => r - 90)}
                    aria-label="左に回転"
                    aria-keyshortcuts={ZOOM_ROTATE_LEFT_KEY}
                    title={`左に回転（${ZOOM_ROTATE_LEFT_KEY}）`}
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    onClick={() => setRotation((r) => r + 90)}
                    aria-label="右に回転"
                    aria-keyshortcuts={ZOOM_ROTATE_RIGHT_KEY}
                    title={`右に回転（${ZOOM_ROTATE_RIGHT_KEY}）`}
                  >
                    <RotateCw className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              )}
              {!isZoomUnpreviewable && (
                <>
                  <button
                    type="button"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    onClick={() =>
                      setZoomScale((z) => Math.max(fitScale, z - 0.25))
                    }
                    disabled={zoomScale <= fitScale}
                    aria-label="縮小"
                    title="縮小"
                  >
                    <ZoomOut className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    onClick={() => setZoomScale((z) => Math.min(5, z + 0.25))}
                    disabled={zoomScale >= 5}
                    aria-label="拡大"
                    title="拡大"
                  >
                    <ZoomIn className="h-4 w-4" aria-hidden="true" />
                  </button>
                </>
              )}
              <button
                type="button"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                onClick={() => setZoomPage(null)}
                aria-label="閉じる"
                title="閉じる（ESC）"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* ファイル遷移ボタン ＜ 前の資料 */}
            {orderedFiles.length > 1 && (
              <button
                type="button"
                className="absolute left-4 top-1/2 -translate-y-1/2 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
                onClick={(e) => {
                  e.stopPropagation();
                  moveZoomFile(-1);
                }}
                disabled={isFirst}
                aria-label="前の資料"
                title="前の資料（←）"
              >
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
            )}
            {/* ファイル遷移ボタン ＞ 次の資料 */}
            {orderedFiles.length > 1 && (
              <button
                type="button"
                className="absolute right-4 top-1/2 -translate-y-1/2 z-20 flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
                onClick={(e) => {
                  e.stopPropagation();
                  moveZoomFile(1);
                }}
                disabled={isLast}
                aria-label="次の資料"
                title="次の資料（→）"
              >
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            )}

            {/* ページ遷移ボタン ＾ 前ページ（上部中央） */}
            {pageUrls.length > 1 && (
              <button
                type="button"
                className="absolute top-14 left-1/2 -translate-x-1/2 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
                onClick={(e) => {
                  e.stopPropagation();
                  moveZoomPage(-1);
                }}
                disabled={zoomPage <= 0}
                aria-label="前のページ"
                title="前のページ（↑）"
              >
                <ChevronUp className="h-5 w-5" aria-hidden="true" />
              </button>
            )}
            {/* ページ番号ラベル + ﹀ 次ページ（下部中央、ラベルは﹀の直上） */}
            {pageUrls.length > 1 && (
              <div
                className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-gray-800 shadow-md hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500"
                  onClick={(e) => {
                    e.stopPropagation();
                    moveZoomPage(1);
                  }}
                  disabled={zoomPage >= pageUrls.length - 1}
                  aria-label="次のページ"
                  title="次のページ（↓）"
                >
                  <ChevronDown className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* プレビューできない資料（PDF取得中・プレビュー非対応）。拡大表示は閉じずに案内を出す */}
            {isZoomUnpreviewable && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-16 pt-12 text-gray-300">
                {selected.convertStatus === 'converting' || isPdfLoading ? (
                  <>
                    <Loader2
                      className="h-8 w-8 animate-spin text-blue-400"
                      aria-hidden="true"
                    />
                    <p className="text-sm">PDF取得中…</p>
                  </>
                ) : (
                  <>
                    <Icon
                      className="h-16 w-16 text-gray-400"
                      aria-hidden="true"
                    />
                    <p className="text-center text-sm">プレビュー非対応</p>
                    <button
                      type="button"
                      className="flex items-center gap-1.5 rounded-lg border border-gray-500 px-3 py-1.5 text-xs text-gray-200 hover:border-gray-300 hover:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleDownload(selected);
                      }}
                      disabled={!canDownload || isMockDownloading}
                    >
                      {isMockDownloading ? (
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                      ) : (
                        <Download className="h-4 w-4" aria-hidden="true" />
                      )}
                      原本をダウンロード
                    </button>
                  </>
                )}
              </div>
            )}

            {/* 画像エリア：中央配置でパン操作 */}
            {!isZoomUnpreviewable && (
              <div
                className={`absolute inset-0 pt-12 overflow-hidden ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
                onClick={() => setZoomPage(null)}
              >
                {/* 規約例外（可変サイズの画像）：大きさが画像ごとに違うため width／height は付けず、枠の大きさを CSS で決める */}
                <img
                  // 資料・ページごとに要素を作り直す（同じ画像URLの資料へ送っても読み込みイベントが拾える）
                  loading="lazy"
                  key={`${selected.id}-${zoomPage}`}
                  ref={zoomImgRef}
                  src={pageUrls[zoomPage]}
                  alt={`${selected.fileName} ${zoomPage + 1}ページ目の拡大表示`}
                  className={`absolute max-h-none max-w-none origin-center select-none bg-white shadow-2xl transition-opacity duration-100 ${isZoomImgReady ? 'opacity-100' : 'opacity-0'}`}
                  // 位置・倍率・回転はパン／ズーム操作から JS で算出する（inline style 例外：JS動的計算値）
                  style={{
                    top: `calc(50% + ${panOffset.y}px)`,
                    left: `calc(50% + ${panOffset.x}px)`,
                    transform: `translate(-50%, -50%) scale(${zoomScale}) rotate(${rotation}deg)`,
                  }}
                  draggable={false}
                  onLoad={(e) => applyZoomImageFit(e.currentTarget)}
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
              </div>
            )}
          </div>
        )}
      {/* 削除確認ダイアログ（共通 ConfirmDialog）。本文のブロックは AlertDialogDescription（p 要素）内に置くため span で組む */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(next) => {
          if (!next) setDeleteTarget(null);
        }}
        title="この根拠資料を削除します"
        description={
          deleteTarget && (
            <span className="flex flex-col gap-3">
              <span className="block text-sm text-gray-900">
                削除すると
                <span className="font-bold text-red-700">元に戻せません</span>
                。内容を確認のうえ削除してください。
              </span>
              <span className="block text-xs text-gray-700">
                支払明細書No. {paymentSlipNo}（{paymentRound}回目）
              </span>
              <span className="flex items-start gap-2 rounded-md border border-gray-200 bg-gray-50 px-3 py-2">
                <FileText
                  className="mt-0.5 h-4 w-4 shrink-0 text-gray-400"
                  aria-hidden="true"
                />
                <span className="min-w-0">
                  <span className="block text-sm break-all text-gray-900">
                    {deleteTarget.fileName}
                  </span>
                  <span className="mt-0.5 block text-xs text-gray-500">
                    {deleteTarget.kind} / {deleteTarget.updatedAt} 登録
                  </span>
                </span>
              </span>
            </span>
          )
        }
        onConfirm={handleDeleteCommit}
        onCancel={() => setDeleteTarget(null)}
        confirmLabel="削除"
        confirmClassName={BUTTON_STYLES.delete}
      />
    </div>
  );
}
