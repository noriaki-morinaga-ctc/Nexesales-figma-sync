import type {
  EvidenceUserRole,
  PaymentStatus,
} from './components/EvidenceViewerPane';
import type { EvidenceTab } from './components/EvidenceUploadPane';

// 支払根拠資料の操作権限（基本設計：支払根拠資料アップロード 7「登録」・支払根拠資料表示 補足_ステータス別の実行可能なオペレーション）。
// 実施者 × 支払のステータス × 資料区分で、登録・削除できる資料を決める（表示タブの編集は 2026-11-05 に廃止）。
//  ・申請者          ＝未申請・承認差戻し・検印差戻しの全ての資料
//  ・承認者          ＝検印済の、代替証憑が登録済みの請求書に対応する正式な資料の登録と、
//                      検印後に登録した請求書の削除
//  ・正式証憑格納済にする・未着に戻すは、検印済の承認者だけ（支払回数単位。2026-11-05 共通セッション）。
//    ボタンはアップロードタブ内の請求書タブに置く（2026-11-20 共通セッション 決定 No.3）
//  ・支払回数が正式証憑格納済の間は、請求書の登録・削除はできない（請求書タブの中で未着に戻してから行う）。
//    アップロードタブ・請求書タブは、代替証憑が1件でもあれば正式証憑格納済のあり・なしに関わらず活性（決定 No.4）
//  ・承認待ち・検印待ち・支払無し＝誰も登録・削除できない（承認待ち・検印待ちは ASD の結論 2026-10-21）。
//    表示・ダウンロードは全てのステータスで全員ができる（支払無しを含む）
// EDI登録済み・AIC登録済みは設計では未決（確認事項）のため、モックでは登録・編集できない扱いのままにする。

// 検印済の支払で、未着に対応する正式な資料を登録する実施者（2026-10-25 決定で営業企画部から承認者に変更。後から変わる可能性があるため1か所にまとめる）
export const LATE_FORMAL_REGISTRANT: EvidenceUserRole = '承認者';

// 資料区分ごとの登録オペレーション
//  未着請求書        … 代替証憑が登録済みの請求書に対応する正式な請求書の登録（検印済で承認者が行う）
export type EvidenceOperationType =
  | '請求書'
  | '未着請求書'
  | '覚書・契約書'
  | '見積書'
  | '稟議書'
  | 'その他根拠資料';

const ALL_OPERATIONS: readonly EvidenceOperationType[] = [
  '請求書',
  '未着請求書',
  '覚書・契約書',
  '見積書',
  '稟議書',
  'その他根拠資料',
];

// ステータス → 実施者 → 登録できる資料区分（記載の無い実施者は登録不可）
//  「差戻し」は「承認差戻し」。
const OPERATIONS_BY_STATUS: Record<
  PaymentStatus,
  Partial<Record<EvidenceUserRole, readonly EvidenceOperationType[]>>
> = {
  未申請: { 申請者: ALL_OPERATIONS },
  支払無し: {},
  承認待ち: {},
  差戻し: { 申請者: ALL_OPERATIONS },
  検印待ち: {},
  検印差戻し: { 申請者: ALL_OPERATIONS },
  検印済: { [LATE_FORMAL_REGISTRANT]: ['未着請求書'] },
  EDI登録済み: {},
  AIC登録済み: {},
};

// 登録できる資料区分の一覧（支払無しは全員不可）
export const allowedEvidenceOperations = (
  status: PaymentStatus,
  role: EvidenceUserRole
): ReadonlySet<EvidenceOperationType> => {
  if (status === '支払無し') return new Set();
  return new Set(OPERATIONS_BY_STATUS[status]?.[role] ?? []);
};

// 検印済の支払で、正式な資料を登録する実施者か（正式証憑格納済の切り替え・検印後の請求書の削除に使う）
export const isLateFormalRegistrant = (
  status: PaymentStatus,
  role: EvidenceUserRole
) => status === '検印済' && role === LATE_FORMAL_REGISTRANT;

// 支払回数を正式証憑格納済にする／未着に戻すことができるか。
// 資料がそろったかを判断する上司・承認者だけ（検印済の支払で正式な資料を登録する承認者。2026-11-05 共通セッション）
export const canChangeUnarrivedState = (
  status: PaymentStatus,
  role: EvidenceUserRole
) => isLateFormalRegistrant(status, role);

// 表示タブで既存資料を編集・削除するときに必要な権限（資料区分 → 登録オペレーション）
export const operationOfKind = (kind: string): EvidenceOperationType => {
  switch (kind) {
    case '請求書':
      return '請求書';
    case '覚書・契約書':
      return '覚書・契約書';
    case '見積書':
      return '見積書';
    case '稟議書':
      return '稟議書';
    default:
      return 'その他根拠資料';
  }
};

// ─── 表示タブの削除 ────────────────────────────────────────────────────────────
// 表示タブは表示・ダウンロード・削除だけ（編集は 2026-11-05 共通セッションで廃止）。
// 登録内容を間違えたときは、削除してアップロードタブから登録し直す。

// 削除の判定に使う資料の形（EvidenceFile のほか、テスト用の簡易オブジェクトも渡せる）
export interface DeleteTargetLike {
  kind: string;
  notReceived?: boolean;
  afterSeal?: boolean;
}

export interface EvidenceDeleteScope {
  // 削除ボタンの活性
  canDelete: boolean;
  // 削除できないときの理由（ボタンのマウスオーバー）
  blockedReason?: string;
}

// その資料区分を削除できないときの理由（MSG-I-006）
const kindBlockedReason = (status: PaymentStatus, kind: string) =>
  `${status}のため、この資料（${kind}）は削除できません。`;

// ログインユーザーが、登録・削除できる資料区分を1つでも持つか
export const hasAnyEvidenceEditRight = (
  status: PaymentStatus,
  role: EvidenceUserRole
) => allowedEvidenceOperations(status, role).size > 0;

// 選択中の資料を、ログインユーザーが削除できるか（基本設計 補足_ステータス別の実行可能なオペレーション）
//  ・検印前に登録した資料 … 未申請・承認差戻し・検印差戻しの申請者
//  ・検印後に登録した資料 … 検印済の承認者（検印後に登録した請求書だけ）
//  ・支払回数が正式証憑格納済のときは、誰も削除できない（先に未着に戻す。2026-11-05 共通セッション）
export const evidenceDeleteScopeOf = (
  status: PaymentStatus,
  role: EvidenceUserRole,
  file: DeleteTargetLike,
  isUnarrivedResolved = false
): EvidenceDeleteScope => {
  const blocked = (blockedReason: string): EvidenceDeleteScope => ({
    canDelete: false,
    blockedReason,
  });
  if (status === '検印済') {
    // 表 5 No.3・No.5・No.6
    if (role !== LATE_FORMAL_REGISTRANT)
      return blocked(
        `${LATE_FORMAL_REGISTRANT}以外は根拠資料を削除できません。`
      );
    if (isUnarrivedResolved)
      return blocked(evidenceUnarrivedResolvedReason('削除'));
    const isFormalInvoice = file.kind === '請求書' && !file.notReceived;
    return file.afterSeal && isFormalInvoice
      ? { canDelete: true }
      : blocked('検印前に登録された根拠資料は削除できません。');
  }
  if (!hasAnyEvidenceEditRight(status, role))
    return blocked(evidenceDeleteLockedReason(status, role));
  // 申請者（未申請・承認差戻し・検印差戻し）は、検印前に登録した資料を全て削除できる
  if (file.afterSeal) return blocked('検印後の根拠資料は削除できません。');
  return allowedEvidenceOperations(status, role).has(operationOfKind(file.kind))
    ? { canDelete: true }
    : blocked(kindBlockedReason(status, file.kind));
};

// ─── 案内文 ────────────────────────────────────────────────────────────────────

// 支払のステータスごとの〔次に行う操作〕（MSG-I-119・MSG-I-114 の {1}）
const nextActionOf = (status: PaymentStatus, verb: '変更' | '登録') => {
  switch (status) {
    case '承認待ち':
    case '検印待ち':
      // アップロードタブは文言の頭に「登録する場合は、」を付けない（基本設計の 5.項目一覧の備考どおり）
      return verb === '登録'
        ? '支払申請の取戻しをしてください。'
        : `${verb}する場合は、支払申請の取戻しをしてください。`;
    case '検印済':
      return `未着の請求書に対応する正式な資料は${LATE_FORMAL_REGISTRANT}が登録します。`;
    case '未申請':
    case '差戻し':
    case '検印差戻し':
      return verb === '登録' ? '申請者が登録します。' : '';
    default:
      return '';
  }
};

// 何も登録・変更できないときの案内文（表示：MSG-I-119／登録：MSG-I-114）
export const evidenceLockedReason = (
  status: PaymentStatus,
  verb: '変更' | '登録' = '変更',
  role?: EvidenceUserRole
) => {
  // EDI登録済み・AIC登録済みは設計で未決のため、モックの文言のままにする
  if (status === 'EDI登録済み' || status === 'AIC登録済み')
    return `${status}の伝票は、根拠資料を${verb}できません。`;
  // 検印済で承認者が登録できないのは、対応する代替証憑が無いとき
  if (status === '検印済' && verb === '登録' && role === LATE_FORMAL_REGISTRANT)
    return `${status}のため、根拠資料を${verb}できません。代替証憑がありません。`;
  return `${status}のため、根拠資料を${verb}できません。${nextActionOf(status, verb)}`;
};

// 一部の資料区分だけ登録できるときの案内文（MSG-I-115。アップロードタブ上部に出す）
export const evidencePartialNotice = (
  status: PaymentStatus,
  allowed: ReadonlySet<EvidenceOperationType>
) => {
  if (allowed.size === 0 || allowed.size === ALL_OPERATIONS.length) return '';
  if (allowed.has('未着請求書'))
    return `${status}のため、登録できるのは未着の請求書に対応する正式な資料のみです。`;
  const labels = ALL_OPERATIONS.filter((op) => allowed.has(op)).join('・');
  return `${status}のため、登録できるのは${labels}のみです。`;
};

// 画面に出すステータス名（権限表の「差戻し」は、画面では「承認差戻し」）
const statusLabelOf = (status: PaymentStatus) =>
  status === '差戻し' ? '承認差戻し' : status;

// 削除・登録できないときの文言（基本設計 補足_ステータス別の 表 2・表 5）
//  ・承認待ち・検印待ちの申請者 … 支払申請の取戻しへ誘導する
//  ・申請者以外（検印済の前）／承認者以外（検印済） … 実施者で示す
//  ・支払無し … 支払のステータスで示す
const evidenceRoleLockedReason = (
  status: PaymentStatus,
  role: EvidenceUserRole,
  verb: '削除' | '登録'
) => {
  if (status === 'EDI登録済み' || status === 'AIC登録済み')
    return evidenceLockedReason(status, '変更');
  const label = statusLabelOf(status);
  if (status === '支払無し')
    return `${label}のため、根拠資料を${verb}できません。`;
  if (status === '検印済')
    return `${LATE_FORMAL_REGISTRANT}以外は根拠資料を${verb}できません。`;
  if (role !== '申請者') return `申請者以外は根拠資料を${verb}できません。`;
  // 2文の間は改行する（補足_ステータス別の表 2 No.1・表 5 No.1 の記載のとおり。マウスオーバーで2行に出す）
  return `${label}のため、根拠資料を${verb}できません。\n${verb}する場合は、支払申請の取戻しをしてください。`;
};

export const evidenceDeleteLockedReason = (
  status: PaymentStatus,
  role: EvidenceUserRole = '申請者'
) => evidenceRoleLockedReason(status, role, '削除');

// 未着の状態を変えられないときの案内文（基本設計 補足_ステータス別の 4.）
//  検印済は、変えられる実施者を示す。検印前は、正式な請求書を受領したときの手順へ誘導する
export const evidenceResolveBlockedReason = (status: PaymentStatus) =>
  status === '検印済'
    ? `正式証憑格納は${LATE_FORMAL_REGISTRANT}が実施します。`
    : '検印前に正式な請求書を受領した場合は、支払申請の取戻しをして、代替証憑を削除してから、再度申請してください。';

// 支払回数が正式証憑格納済のため、登録・削除できないときの案内文（2026-11-05 共通セッション：先に未着に戻す）。
// 請求書タブの欄（ドロップの欄）と表示タブの削除のマウスオーバーに出す。
// 2文の間は改行する（補足_ステータス別の表 2 No.5・表 5 No.5 の記載のとおり）
export const evidenceUnarrivedResolvedReason = (verb: '登録' | '削除') =>
  `正式証憑格納済のため、根拠資料を${verb}できません。\n未着に戻した後、${verb}をしてください。`;

// ─── アップロードタブの活性とタブの初期選択（2026-11-10 Q07・お客さまと合意済みの初期選択） ───

// アップロードタブの活性の判定に使う、支払回数の状態。
// 正式証憑格納済かどうかは活性に関わらない（決定 No.4：完了のあり・なしに関わらず、代替証憑があれば活性）
export interface UploadTabContext {
  // 請求書の代替証憑が登録済みか（検印済の承認者が正式な請求書を登録できる条件）
  hasInvoiceSubstitute: boolean;
}

// 登録できる資料区分が1つでもあるか。
// 未着請求書（検印済の承認者）は、請求書の代替証憑が登録済みのときだけ登録できる
const hasRegistrableOperation = (
  allowed: ReadonlySet<EvidenceOperationType>,
  hasInvoiceSubstitute: boolean
) => [...allowed].some((op) => op !== '未着請求書' || hasInvoiceSubstitute);

// アップロードタブを非活性にする理由（タブのマウスオーバー）。登録できる資料区分があれば undefined。
//  ・検印済の承認者 … 代替証憑が1件でもあれば活性（正式証憑格納済でも活性。請求書タブの中で未着に戻せる。決定 No.4）
//  ・それ以外 … 〔支払のステータス〕のため、根拠資料を登録できません。
// 一部の資料区分だけ登録できるとき（検印済の承認者など）は活性のまま（evidencePartialNotice で案内し、
// 請求書以外の資料区分のタブを非活性にする）
export const uploadTabBlockedReason = (
  status: PaymentStatus,
  role: EvidenceUserRole,
  { hasInvoiceSubstitute }: UploadTabContext
): string | undefined => {
  const allowed = allowedEvidenceOperations(status, role);
  // 表 2 No.6（検印済の承認者）
  if (isLateFormalRegistrant(status, role))
    return hasInvoiceSubstitute
      ? undefined
      : '代替証憑が無いため、根拠資料を登録できません。';
  if (!hasRegistrableOperation(allowed, hasInvoiceSubstitute))
    return evidenceRoleLockedReason(status, role, '登録');
  return undefined;
};

// ペインを開いたときに選ぶタブ（お客さまと合意済み）
//  ・未申請・承認差戻し・検印差戻し … アップロードタブ（タブの値は「登録」）
//  ・承認待ち・検印待ち・検印済など  … 表示タブ
//  ・アップロードタブが非活性なら表示タブ
export const initialEvidenceTabOf = (
  status: PaymentStatus,
  isUploadTabEnabled: boolean
): EvidenceTab => {
  if (!isUploadTabEnabled) return '表示';
  return status === '未申請' || status === '差戻し' || status === '検印差戻し'
    ? '登録'
    : '表示';
};
