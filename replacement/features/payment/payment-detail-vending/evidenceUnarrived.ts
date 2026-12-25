// 支払根拠資料の未着（基本設計：支払根拠資料アップロード・支払根拠資料表示）
//
// 代替証憑 … 未着のため、正式な資料の代わりに登録した資料（未着フラグ＝1）。請求書のときだけ（覚書・契約書の未着は 2026-11-02 に廃止）。
// 正式な資料と代替証憑の紐付けは持たない（2026-11-05 共通セッションで N対N の紐付けを廃止）。
// 正式証憑格納済は資料ごとではなく支払回数単位で持ち、上司・承認者が資料がそろったことを確認して手で切り替える。
// 正式証憑格納済の後に資料を変更するときは、先に手で未着に戻す（削除などをきっかけに自動では戻さない）。

// 判定に必要な最小限の形。EvidenceFile のほか、テスト用の簡易オブジェクトも渡せるようにする
export interface UnarrivedTargetLike {
  kind: string;
  notReceived?: boolean;
}

// 代替証憑を登録できる資料区分（請求書だけ。覚書・契約書の未着は 2026-11-02 に廃止）
const isSubstitutableKind = (kind: string) => kind === '請求書';

// 代替証憑か（請求書の未着の資料）
export const isSubstituteEvidence = (file: UnarrivedTargetLike) =>
  isSubstitutableKind(file.kind) && !!file.notReceived;

// 請求書の代替証憑か（支払の「未着請求書有」の判定に使う）
export const isUnarrivedInvoice = (file: UnarrivedTargetLike) =>
  file.kind === '請求書' && !!file.notReceived;

// ─── 支払回数の未着の状態 ─────────────────────────────────────────────────────
//  未着なし … 代替証憑が無い
//  未着     … 代替証憑があり、正式証憑格納済にしていない
//  正式証憑格納済 … 代替証憑があり、上司・承認者が正式証憑格納済にした
export type RoundUnarrivedState = '未着なし' | '未着' | '正式証憑格納済';

export const roundUnarrivedStateOf = (
  files: UnarrivedTargetLike[],
  isResolved: boolean
): RoundUnarrivedState => {
  if (!files.some(isSubstituteEvidence)) return '未着なし';
  return isResolved ? '正式証憑格納済' : '未着';
};

// 支払情報カードの根拠資料のボタンの「未着」のバッジ（UX-227）。支払にフラグは持たず、支払回数の根拠資料と正式証憑格納済から導出する。
// 請求書の代替証憑があり、正式証憑格納済にしていなければ未着
export const isPaymentUnarrived = (
  files: UnarrivedTargetLike[],
  isResolved: boolean
) => files.some(isUnarrivedInvoice) && !isResolved;

// ─── 回収予定日の入力チェック（2026-11-10 Q05：当日以降。当日を含む） ─────────────

// 回収予定日の文字列（yyyy/MM/dd・yyyy-MM-dd・yyyy/M/d。EvidenceDateInput と同じ書式）を日付に変換する。解釈できなければ null
const parseCollectionDate = (value: string): Date | null => {
  const m = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(value.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  // 2026/02/30 のような存在しない日付は解釈できない扱いにする
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== mo - 1 ||
    date.getDate() !== d
  )
    return null;
  return date;
};

// 回収予定日が当日より前か（当日は可）。未入力・解釈できない値は、ここでは対象外（false）
export const isCollectionDateBeforeToday = (
  value: string | undefined,
  now: Date = new Date()
) => {
  const date = value ? parseCollectionDate(value) : null;
  if (!date) return false;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return date.getTime() < today.getTime();
};
