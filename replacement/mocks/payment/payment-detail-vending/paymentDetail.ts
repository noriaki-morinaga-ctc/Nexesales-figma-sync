// 支払詳細(自販機)：基本情報の値・支払明細の初期データ・支払根拠資料の初期ファイル・引用元のデータなど（モック。バックエンドをつないだら消す → 04 §画面ディレクトリ構成「モックデータ」）。
// 画面は src/features/payment/payment-detail-vending/page.tsx。
import { format } from 'date-fns';
import {
  type EvidenceFile,
  type EvidenceUserRole,
  type PaymentStatus,
} from '@/features/payment/payment-detail-vending/components/EvidenceViewerPane';
import {
  INVOICE_LANDSCAPE_PAGES,
  INVOICE_PORTRAIT,
  QUOTATION_LOCATION_OPERATION,
  QUOTATION_LOCATION_CONTRACT,
  APPROVAL_LOCATION_CONTRACT,
  APPROVAL_LOCATION_OPERATION,
  GENERIC_DOCUMENT,
} from './evidenceImages';
import type {
  ExpenseItemData,
  PaymentRoundData,
  QuoteSourceData,
} from '@/features/payment/payment-detail-vending/paymentDetailVending.types';

// ===== 基本情報カードの参照専用の項目値（モック）。他の支払詳細画面と表記・構成を揃える =====
export const BASIC_INFO_APPLICATION_DATE = '2025/06/15'; // 申請日（対象年月の翌月）

// 申請時に確定する組織情報（モック）。申請事業場・申請部署＝実際に伝票を入力した組織。
export const BASIC_INFO_APPLICANT_OFFICE = '10002012:近畿圏本部'; // 申請事業場

export const BASIC_INFO_APPLICANT_DEPT = '10000121:近畿圏本部営業一部'; // 申請部署

// 分割・振替有無。本支払は分割・振替とも発生していない。
export const BASIC_INFO_IS_SPLIT = false;

export const BASIC_INFO_IS_TRANSFER = false;

// 自部門の費用負担部署（画面ヘッダー表示・明細/分割先の既定値で共用）
export const OWN_COST_BEARING_DEPT = '10000328:近畿圏本部営業一部';

// 基本情報カード（画面ヘッダー）の表示値。明細の初期データ・分割先の新規行初期値でも
// 参照するため、それらより前に定義する。
export const BASIC_INFO_CREATOR = '5172733:アサヒ太郎'; // 営業担当者

export const BASIC_INFO_SALES_STORE = '30200743:イオン'; // 販売店

export const BASIC_INFO_TERTIARY_STORE =
  '10754885:日本アクセス株式会社首都圏支社'; // 三次店

export const BASIC_INFO_PRIMARY_STORE = '10010078:日本アクセス仙台営業所'; // 一次店

export const INITIAL_DATA: ExpenseItemData[] = [
  {
    id: '1',
    expenseItem: 'ロケ運転費',
    managementCategory: '33S:ロケ運転費（売上非連動）',
    managementCode: '99999:ロケ運転費（売上非連動）',
    amount: '500,000',
    taxCategory: '1:課税10%',
    measureCategory: '',
    measureCode: '',
    invoiceNumber: '',
    note1: '',
    note2: '',
  },
  {
    id: '2',
    expenseItem: 'オペ協力金',
    managementCategory: '69D:オペ協力金',
    managementCode: '10020:支社Ａ　自販機部門',
    amount: '30,000',
    taxCategory: '1:課税10%',
    measureCategory: '',
    measureCode: '',
    invoiceNumber: '',
    note1: '',
    note2: '',
    splitRole: 'source',
    splitGroupId: '2',
  },
  // オペ協力金の分割先1（分割元 id:2 の直下に表示）。金額以外は分割元の情報を表示し非活性。
  {
    id: '2-1',
    expenseItem: 'オペ協力金',
    managementCategory: '69D:オペ協力金',
    managementCode: '10020:支社Ａ　自販機部門',
    amount: '',
    taxCategory: '1:課税10%',
    measureCategory: '',
    measureCode: '',
    invoiceNumber: '',
    note1: '',
    note2: '',
    splitRole: 'dest',
    splitGroupId: '2',
    splitDestName: 'ユカ',
    splitDestDept: '10000219:本社共通',
    splitAmount: '12,500',
    splitDestMgmtCategory: '69D:オペ協力金',
    splitDestMgmtCode: '10180:支社Ｂ自販機（共通）',
  },
  // オペ協力金の分割先2
  {
    id: '2-2',
    expenseItem: 'オペ協力金',
    managementCategory: '69D:オペ協力金',
    managementCode: '10210:支社Ｂ開発（開拓）',
    amount: '',
    taxCategory: '1:課税10%',
    measureCategory: '',
    measureCode: '',
    invoiceNumber: '',
    note1: '',
    note2: '',
    splitRole: 'dest',
    splitGroupId: '2',
    splitDestName: '八洋',
    splitDestDept: '10001938:首都圏本部営業二部',
    splitAmount: '12,500',
    splitDestMgmtCategory: '69F:その他一時費用',
    splitDestMgmtCode: '10210:支社Ｂ開発（開拓）',
  },
  {
    id: '3',
    expenseItem: 'その他一時費用',
    managementCategory: '69F:その他一時費用',
    managementCode: '10010:本社',
    amount: '120,000',
    taxCategory: '2:課税8%',
    measureCategory: '',
    measureCode: '',
    invoiceNumber: '',
    note1: '',
    note2: '',
  },
  {
    id: '4',
    expenseItem: '自販機コラム料',
    managementCategory: 'V7P:自販機コラム料',
    managementCode: '99999:自販機コラム料',
    amount: '80,000',
    taxCategory: '1:課税10%',
    measureCategory: '',
    measureCode: '',
    invoiceNumber: '',
    note1: '',
    note2: '',
  },
];

// 明細行の既定値。費用負担部署は自部門、販売店・三次店・一次店は基本情報の値、
// 営業担当者は基本情報の値とする。
// 分割先行は自身が持つ値を使うため、この既定値は分割元・通常行にのみ適用する
// （行ごとの値があればそちらを優先）。
export const withRowDefaults = (row: ExpenseItemData): ExpenseItemData =>
  row.splitRole === 'dest'
    ? { costBearingDept: OWN_COST_BEARING_DEPT, ...row }
    : {
        costBearingDept: OWN_COST_BEARING_DEPT,
        splitDestName: BASIC_INFO_SALES_STORE,
        splitTertiaryStore: BASIC_INFO_TERTIARY_STORE,
        splitPrimaryStore: BASIC_INFO_PRIMARY_STORE,
        splitDestManager: BASIC_INFO_CREATOR,
        ...row,
      };

// 経費明細グリッドの初期データ（INITIAL_DATA の全行）。
export const PAYMENT_DETAIL_INITIAL_DATA: ExpenseItemData[] =
  INITIAL_DATA.map(withRowDefaults);

// 「ロケ契約料前払金」グリッドの初期データ（支払明細とは独立したコピーとして保持する）。
export const PREPAYMENT_EXCLUDED_IDS = ['2-1', '2-2', '3', '4'];

export const PREPAYMENT_INITIAL_DATA: ExpenseItemData[] = INITIAL_DATA.filter(
  (row) => !PREPAYMENT_EXCLUDED_IDS.includes(row.id)
).map(withRowDefaults);

// ===== 画面固有の定数（基本情報カードの表示値・レイアウト値） =====

export const PAYMENT_NO = 'C2400NTO2'; // 支払No

export const SALES_PLAN_NO = 'D2420TK08'; // 販売計画書No（計画詳細(自販機)へのリンク元）

// ===== 支払根拠資料（モックデータ） =====

// 根拠資料のダミーデータ（支払回数ごと）。
// 根拠資料は支払回数単位で持つため、回をキーにして保持する。
// NO. は登録した順に振る（登録日の昇順＝サムネの並び順の初期値）。
// タイムスタンプはアマノ社の定額プラン（1TS/30秒）の制約で順次付与されるため、
// 最後に登録した2件を「待ち」にして、順に付与されていく様子を見せる。
// 支払回数の並び（2026-11-26 内田さんの指示で並べ替えた）
// 1回目：まっさらな登録画面（未申請・申請者。根拠資料は置かない＝0件）
// 2回目：検印済・未着なし（承認者として見る。開くと表示タブ。資料は旧 1 回目から代替証憑を除いたもの）
// 3回目：検印済・未着あり・正式証憑格納済（承認者として見る。INITIAL_UNARRIVED_RESOLVED_BY_ROUND）
// 4回目：検印済・未着あり・未着のまま（承認者として見る）
// 5回目：未申請・未着が複数のサンプル（申請者として見る）
// 6〜9回目：案内エリア（登録不可案内）の確認用。資料は2件ずつ（SAMPLE_ROUND_SETTINGS）
// 追加した回（10回目以降）：未登録（0件表示の確認用）
// 既存のモックデータは原本ファイル（アップロードされた実体）を持たない。
// プレビューはページ画像（pageUrls）で見せるが、原本DLはできない状態として初期化する
// （指示書 D5・T4：DLボタンは disabled ＋「モックデータのため原本ファイルなし」）。
export const asMockWithoutOriginal = (files: EvidenceFile[]): EvidenceFile[] =>
  files.map((f) => ({
    ...f,
    originalUrl: undefined,
    pdfPreviewUrl: undefined,
    convertStatus: 'failed' as const,
  }));

export const INITIAL_EVIDENCE_FILES_BY_ROUND: Record<string, EvidenceFile[]> = {
  // 1回目はまっさらな登録画面（根拠資料 0 件）
  '1': [],
  '2': asMockWithoutOriginal([
    {
      id: 'e1',
      no: 1,
      kind: '請求書',
      fileName: '請求書_サンプルベンディング東_202206.pdf',
      updatedAt: '2026/07/10',
      memo: '6月分のロケ運転費。紙の原本は営業所で保管し、電子データは先方の請求システムからダウンロードしたものを添付。請求金額は見積と同額、振込手数料は先方負担で合意済み。',
      // 横長（A4横）の請求書。3ページあるためプレビュー内を縦スクロールして送る
      thumbnailUrl: INVOICE_LANDSCAPE_PAGES[0],
      pageUrls: INVOICE_LANDSCAPE_PAGES,
      receiptFormat: '紙と電子' as const,
      issueDate: '2026/07/01',
      timestampStatus: '付与済',
      timestampedAt: '2026/07/10',
    },
    {
      id: 'e2',
      no: 2,
      kind: '見積書',
      fileName: '見積書_ロケ運転費_サンプルベンディング東_202507.pdf',
      updatedAt: '2026/07/10',
      thumbnailUrl: QUOTATION_LOCATION_OPERATION,
      memo: '請求金額が見積と一部異なるため、差額の内訳を別紙（その他資料）に添付。',
      timestampStatus: '付与済',
      timestampedAt: '2026/07/10',
    },
    {
      id: 'e3',
      no: 3,
      kind: '稟議書',
      fileName: '稟議書_ロケ契約_RG-2025-0713.pdf',
      updatedAt: '2026/07/10',
      memo: 'ロケ契約の稟議（RG-2025-0713）。決裁済み。',
      thumbnailUrl: APPROVAL_LOCATION_CONTRACT,
      timestampStatus: '付与済',
      timestampedAt: '2026/07/10',
    },
    {
      id: 'e4',
      no: 4,
      kind: 'その他の資料',
      fileName: 'ロケ運転費台帳_202206.xlsx',
      updatedAt: '2026/07/11',
      memo: '台帳の6月分シートで売上本数と運転費の算定根拠を確認。',
      timestampStatus: '付与済',
      timestampedAt: '2026/07/11',
    },
    {
      // 覚書・契約書（2026-09-08 修正指示3 で区分追加）。ロケ契約の覚書。
      id: 'e5c',
      no: 5,
      kind: '覚書・契約書',
      fileName: '覚書_ロケ契約_サンプルベンディング東_2025年度.pdf',
      updatedAt: '2026/07/10',
      thumbnailUrl: GENERIC_DOCUMENT,
      memo: '2025年度ロケ契約の覚書（契約料改定分）。',
      // 前月支払の支払回数1から流用した資料（流用元のキー。流用の一覧で流用済みになる。決定 No.11）
      reuseSourceId: 'prev-r1-c1',
      timestampStatus: '付与済',
      timestampedAt: '2026/07/10',
    },
    {
      id: 'e6',
      no: 6,
      // 未着の請求書（代替請求書＝支払通知書を登録したもの）。
      // 表示タブでは区分「請求書」＋未着バッジ＋回収予定日を出す（回答A-3・修正指示8）。
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング中央_202206.pdf',
      updatedAt: '2026/07/11',
      memo: '先方の締め処理が遅れているため、支払通知書を代替として添付。請求書は7月中旬に郵送予定。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2026/07/25',
      receiptFormat: 'PDF電子' as const,
      issueDate: '2026/07/05',
      timestampStatus: '付与済',
      timestampedAt: '2026/07/11',
    },
    {
      id: 'e7b',
      no: 6,
      kind: '稟議書',
      fileName: '稟議書_ロケ運転費_RG-2025-0689.pdf',
      updatedAt: '2026/07/11',
      memo: 'ロケ運転費の稟議（RG-2025-0689）。決裁済み。',
      thumbnailUrl: APPROVAL_LOCATION_OPERATION,
      timestampStatus: '付与済',
      timestampedAt: '2026/07/11',
    },
    {
      id: 'e8',
      no: 7,
      kind: '見積書',
      fileName: '見積書_ロケ契約料他前払金_ダミーストア本部.pdf',
      updatedAt: '2026/07/12',
      memo: '前払金の対象期間は2025/04〜2026/03。',
      thumbnailUrl: QUOTATION_LOCATION_CONTRACT,
      // 付与待ち。開くと30秒間隔（モックは5秒）で順に付与されていく
      timestampStatus: '待ち',
    },
    {
      // 縦長（A4縦）の請求書。検印後に APM が登録した正式な請求書の想定。
      //  ・afterSeal … 表示タブで「正式証憑」バッジが出る。検印済の伝票を開いたときの見え方を確認できる
      //  ・付与待ち … 1件付与された後も「済」と「待ち」が画面に並んで残るようにする
      //    （差が見えないと状態表示の意味が伝わらない）
      id: 'e5',
      no: 8,
      kind: '請求書',
      fileName: '請求書_サンプルベンディング中央_202206_検印後追加.pdf',
      updatedAt: '2026/07/18',
      memo: '検印後に請求書の原本が届いたため追加。支払通知書と金額一致を確認済み。',
      thumbnailUrl: INVOICE_PORTRAIT,
      afterSeal: true,
      timestampStatus: '待ち',
    },
    {
      // 未着の請求書 2件目（別事業所分の支払通知書）。
      // 正式証憑格納済にしていない代替証憑があるため、支払情報カードの根拠資料のボタンに「未着」のバッジが出る（UX-227）。
      id: 'e6b',
      no: 9,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング東_202206.pdf',
      updatedAt: '2026/07/12',
      memo: '請求書は先方経理の確認待ち。回収予定日までに届かない場合は営業担当から催促。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2026/07/28',
      timestampStatus: '付与済',
      timestampedAt: '2026/07/12',
    },
    // 新しい 2 回目は検印済・未着なし。旧 1 回目の資料から代替証憑（未着）を除いて使う（11/26 内田さんの指示）
  ])
    .filter((f) => !f.notReceived)
    .map((f, i) => ({ ...f, no: i + 1 })),
  // 3〜5回目は未着が複数のサンプル。支払のステータスと資料の状態が矛盾しない組み合わせにする
  //  ・正式証憑格納済・検印後に登録した資料は、検印済の回だけに置く
  //  ・日付は支払情報に合わせる（申請前に登録 2025/06/10、検印後に登録 2025/07/15）
  // 4回目（旧 2 回目）は検印済・未着のサンプル。承認者として、正式な請求書の登録・検印後に登録した請求書の削除・
  // 正式証憑格納（請求書タブの見出しの行のボタン）を試せるようにする。
  //  ・r2-e1・r2-e2・r2-e6 … 代替証憑
  //  ・r2-e3 … 検印後に登録した正式な請求書
  // 追加した回（10回目以降）は根拠資料が未登録で、開くと0件メッセージが出る。
  '4': asMockWithoutOriginal([
    {
      id: 'r2-e1',
      no: 1,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '請求書の発行が遅れるとの連絡あり（先方経理より）。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2025/06/30',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r2-e2',
      no: 2,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング中央_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '支払通知書で金額を確認。請求書は後日郵送。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2025/06/30',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r2-e3',
      no: 3,
      kind: '請求書',
      fileName: '請求書_サンプルベンディング中央_202506_検印後追加.pdf',
      updatedAt: '2025/07/15',
      memo: '検印後に請求書が届いたため追加。',
      thumbnailUrl: INVOICE_PORTRAIT,
      receiptFormat: 'PDF電子' as const,
      issueDate: '2025/07/10',
      afterSeal: true,
      timestampStatus: '付与済',
      timestampedAt: '2025/07/15',
    },
    {
      id: 'r2-e4',
      no: 4,
      kind: '見積書',
      fileName: '見積書_ロケ運転費_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '6月分の見積。前月から単価の変更なし。',
      thumbnailUrl: QUOTATION_LOCATION_OPERATION,
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r2-e5',
      no: 5,
      kind: '稟議書',
      fileName: '稟議書_ロケ運転費_RG-2025-0610.pdf',
      updatedAt: '2025/06/10',
      memo: 'ロケ運転費の稟議（RG-2025-0610）。決裁済み。',
      thumbnailUrl: APPROVAL_LOCATION_OPERATION,
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r2-e6',
      no: 6,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング西_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '西エリア分。請求書は月末締め後に発行予定。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2025/07/18',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
  ]),
  // 3回目は検印済・正式証憑格納済のサンプル。正式証憑格納済の間は登録・削除できず、
  // 「未着に戻す」を押してから登録・削除できることを試せる。
  //  ・r3-e1・r3-e2・r3-e3 … 代替証憑
  //  ・r3-e4 … 検印後に登録した正式な請求書
  '3': asMockWithoutOriginal([
    {
      id: 'r3-e1',
      no: 1,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '東エリア分。請求書は郵送中。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2025/06/30',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r3-e2',
      no: 2,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング中央_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '中央エリア分。請求書は先方の承認待ち。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2025/06/30',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r3-e3',
      no: 3,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング西_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '西エリア分。請求書は月末締め後に発行予定。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2025/07/18',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r3-e4',
      no: 4,
      kind: '請求書',
      fileName: '請求書_サンプルベンディング東中央_202506_検印後追加.pdf',
      updatedAt: '2025/07/15',
      memo: '東・中央エリアの請求書をまとめて受領したため1ファイルで登録。',
      thumbnailUrl: INVOICE_PORTRAIT,
      receiptFormat: 'PDF電子' as const,
      issueDate: '2025/07/10',
      afterSeal: true,
      timestampStatus: '付与済',
      timestampedAt: '2025/07/15',
    },
    {
      id: 'r3-e5',
      no: 5,
      kind: '見積書',
      fileName: '見積書_ロケ運転費_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '6月分の見積。前月から単価の変更なし。',
      thumbnailUrl: QUOTATION_LOCATION_OPERATION,
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
  ]),
  // 5回目（旧 4 回目）は未申請・未着が複数のサンプル。申請者として、未着の請求書の回収予定日の編集・削除と、
  // 検印前は「対応する代替証憑」が折り畳みで紐付けできないことを確かめられる。
  //  ・r4-e1〜r4-e3 … 未着（紐付けなし）。検印前のため、正式証憑格納済・検印後の資料は置かない
  '5': asMockWithoutOriginal([
    {
      id: 'r4-e1',
      no: 1,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '東エリア分。請求書は郵送中。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2025/06/30',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r4-e2',
      no: 2,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング中央_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '中央エリア分。請求書は先方の承認待ち。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2025/07/10',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r4-e3',
      no: 3,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング西_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '西エリア分。請求書は月末締め後に発行予定。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2025/07/18',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r4-e4',
      no: 4,
      kind: '見積書',
      fileName: '見積書_ロケ運転費_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '6月分の見積。前月から単価の変更なし。',
      thumbnailUrl: QUOTATION_LOCATION_OPERATION,
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      // 前月支払の支払回数1から流用した覚書（流用元のキー）。流用の一覧で流用済み（チェックボックスが非活性）になり、
      // 表示タブで削除すると再び流用できる（決定 No.11・12）
      id: 'r4-e5',
      no: 5,
      kind: '覚書・契約書',
      fileName: '覚書_ロケ契約_サンプルベンディング東_2025年度.pdf',
      updatedAt: '2025/06/10',
      thumbnailUrl: GENERIC_DOCUMENT,
      memo: '前月から流用した2025年度ロケ契約の覚書。',
      reuseSourceId: 'prev-r1-c1',
      timestampStatus: '未付与',
    },
  ]),
  // 6〜9回目（旧 5〜8 回目）は案内エリア（登録不可案内）の確認用。資料は2件ずつ置く（請求書と見積書）。
  // 検印済の回（9回目）は、案内の「未着の請求書に対応する正式な資料は承認者が登録します」に合わせて未着の請求書にする
  '6': asMockWithoutOriginal([
    {
      // 付与期限超過と付与済が重なるときの確認用（表示 5.項目一覧 No.20）。
      // 「タイムスタンプ 付与期限超過」と表示し、付与日はマウスオーバーで出す
      id: 'r5-e1',
      no: 1,
      kind: '請求書',
      fileName: '請求書_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '電子で受領。紙の原本はなし。',
      thumbnailUrl: INVOICE_PORTRAIT,
      receiptFormat: 'PDF電子' as const,
      issueDate: '2025/06/05',
      timestampStatus: '付与済',
      timestampedAt: '2025/08/20',
      timestampOverdue: true,
    },
    {
      id: 'r5-e2',
      no: 2,
      kind: '見積書',
      fileName: '見積書_ロケ運転費_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '6月分の見積。前月から単価の変更なし。',
      thumbnailUrl: QUOTATION_LOCATION_OPERATION,
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
  ]),
  '7': asMockWithoutOriginal([
    {
      // 付与期限超過と付与エラーが重なるときの確認用（表示 5.項目一覧 No.20）。
      // 「タイムスタンプ 付与期限超過」と表示し、付与エラーはマウスオーバーで出す
      id: 'r6-e1',
      no: 1,
      kind: '請求書',
      fileName: '請求書_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '電子で受領。紙の原本はなし。',
      thumbnailUrl: INVOICE_PORTRAIT,
      receiptFormat: 'PDF電子' as const,
      issueDate: '2025/06/05',
      timestampStatus: 'エラー',
      timestampOverdue: true,
    },
    {
      id: 'r6-e2',
      no: 2,
      kind: '見積書',
      fileName: '見積書_ロケ運転費_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '6月分の見積。前月から単価の変更なし。',
      thumbnailUrl: QUOTATION_LOCATION_OPERATION,
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
  ]),
  '8': asMockWithoutOriginal([
    {
      id: 'r7-e1',
      no: 1,
      kind: '請求書',
      fileName: '請求書_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '電子で受領。紙の原本はなし。',
      thumbnailUrl: INVOICE_PORTRAIT,
      receiptFormat: 'PDF電子' as const,
      issueDate: '2025/06/05',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r7-e2',
      no: 2,
      kind: '見積書',
      fileName: '見積書_ロケ運転費_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '6月分の見積。前月から単価の変更なし。',
      thumbnailUrl: QUOTATION_LOCATION_OPERATION,
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
  ]),
  '9': asMockWithoutOriginal([
    {
      id: 'r8-e1',
      no: 1,
      kind: '請求書',
      fileName: '支払通知書_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '請求書は先方の締め処理後に発行予定。支払通知書で金額を確認済み。',
      thumbnailUrl: INVOICE_PORTRAIT,
      notReceived: true,
      collectionDate: '2025/06/30',
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
    {
      id: 'r8-e2',
      no: 2,
      kind: '見積書',
      fileName: '見積書_ロケ運転費_サンプルベンディング東_202506.pdf',
      updatedAt: '2025/06/10',
      memo: '6月分の見積。前月から単価の変更なし。',
      thumbnailUrl: QUOTATION_LOCATION_OPERATION,
      timestampStatus: '付与済',
      timestampedAt: '2025/06/10',
    },
  ]),
};

// 正式証憑格納済にした支払回数（支払回数単位。上司・承認者が手で切り替える。2026-11-05 共通セッション）。
// 3回目は正式証憑格納済にしておき、「未着に戻す」を押すまで登録・削除できない見え方を確認できるようにする
export const INITIAL_UNARRIVED_RESOLVED_BY_ROUND: Record<string, boolean> = {
  '3': true,
};

// ログインしている利用者の実施者（基本設計 7「登録」・7「編集」の権限チェック）。本番は認証情報から決まる値であり、
// 画面側で選ぶものではない。モックは申請者に固定する。他の実施者の見え方を確かめる場合は
// ここを '承認者'／'検印者（APM）'／'営業企画部' に書き換える。
export const EVIDENCE_USER_ROLE: EvidenceUserRole = '申請者';
// サンプルの回（支払のステータスと、根拠資料ペインで見せる実施者）。
//  1回目   … まっさらな登録画面（未申請・申請者）
//  2〜5回目 … 検印済・未着なし／未着あり（格納済・未着のまま）、未申請・未着の確認用。検印済の回は承認者として見せる
//             （検印後の登録・削除・正式証憑格納済は承認者の操作のため）
//  6〜9回目 … 案内エリア（登録不可案内）の確認用。登録できない実施者として見せる
export const SAMPLE_ROUND_SETTINGS: Record<
  string,
  { status: PaymentStatus; role: EvidenceUserRole }
> = {
  // まっさらな登録画面の確認用（未申請・申請者。根拠資料は 0 件で、代替証憑・正式証憑格納済もなし）
  '1': { status: '未申請', role: '申請者' },
  // 検印済・未着なし（開くと表示タブ）
  '2': { status: '検印済', role: '承認者' },
  // 検印済・未着あり・正式証憑格納済
  '3': { status: '検印済', role: '承認者' },
  // 検印済・未着あり・未着のまま
  '4': { status: '検印済', role: '承認者' },
  // 未申請・未着
  '5': { status: '未申請', role: '申請者' },
  // 「未申請のため、根拠資料を登録できません。申請者が登録します。」
  '6': { status: '未申請', role: '承認者' },
  // 「差戻しのため、根拠資料を登録できません。申請者が登録します。」
  '7': { status: '差戻し', role: '承認者' },
  // 「検印差戻しのため、根拠資料を登録できません。申請者が登録します。」
  '8': { status: '検印差戻し', role: '承認者' },
  // 「検印済のため、根拠資料を登録できません。未着の請求書に対応する正式な資料は承認者が登録します。」
  '9': { status: '検印済', role: '申請者' },
};

// 支払回数追加（引用）ペインの表示値。対象年月は引用元が固定のため入力不可で表示する。
export const QUOTE_SOURCE_TARGET_MONTH = '2025/04';

export const QUOTE_SOURCE_PAYMENT_NO = 'C2400NTO1';

export const QUOTE_SOURCE_ROUND_OPTIONS = ['1', '2'];

// 引用で追加する回の計上月・支払予定日（引用元の日付ではなく当月分の値を設定する）。
export const QUOTED_ACCOUNTING_MONTH = '2025/06';

export const QUOTED_PAYMENT_SCHEDULE_DATE = '2025/07/31';

// 支払回数=2 の引用元では持たない明細の id（分割先2件と その他一時費用）。
export const QUOTE_SOURCE_ROUND2_EXCLUDED_IDS = ['2-1', '2-2', '3'];

// 支払回数=2 の引用元で id を振り直す明細（除外により空いた番号を詰める）。
export const QUOTE_SOURCE_ROUND2_RENUMBERED_IDS: Record<string, string> = {
  '4': '3', // コラム料：id:3 が除外されたため繰り上げる
};

// 引用元の支払情報・経費明細（モック・参照専用）。支払回数の選択で切り替える。
// 支払回数追加（引用）ペインでの表示と、引用時のコピー元で共用する
// （ロケ契約料前払金は引用対象外のため持たない）。
export const QUOTE_SOURCE_BY_ROUND: Record<string, QuoteSourceData> = {
  '1': {
    destination: '1001584:AAA営業本部商品部',
    occurrenceDate: '2025/04/15',
    scheduledDate: '2025/06/30',
    note: '4月分の支払情報',
    expenseData: PAYMENT_DETAIL_INITIAL_DATA,
  },
  '2': {
    destination: '1001586:CCC営業本部商品部',
    occurrenceDate: '2025/04/15',
    scheduledDate: '2025/06/30',
    note: '4月分の支払情報',
    expenseData: PAYMENT_DETAIL_INITIAL_DATA.filter(
      (row) => !QUOTE_SOURCE_ROUND2_EXCLUDED_IDS.includes(row.id)
    ).map((row) => ({
      ...row,
      id: QUOTE_SOURCE_ROUND2_RENUMBERED_IDS[row.id] ?? row.id,
    })),
  },
};

// 分割先行のドロップダウン選択肢（販売店・三次店・一次店）。
// 費用負担部署は共通マスタ（constants/costBearingDeptMaster.ts）の全部署をそのまま使う。
export const SALES_STORE_OPTIONS = ['21100677:XXX九州', 'ユカ', '八洋'];

export const TERTIARY_STORE_OPTIONS = ['10863223:YYY九州', '10863224:YYY関東'];

export const PRIMARY_STORE_OPTIONS = [
  '10888030:ZZZ九州支店',
  '10888031:ZZZ関東支店',
];

export const SALES_REP_OPTIONS = [
  BASIC_INFO_CREATOR, // 基本情報の営業担当者
  '5172734:サッポロ花子',
  '5172735:キリン一郎',
];

// 「分割（IN）」タブ（他部門から分割された経費明細）の初期データ（列構成は経費明細グリッドの列を流用する）。
export const SPLIT_FROM_OTHER_INITIAL_DATA: ExpenseItemData[] = [
  {
    id: 'o1',
    expenseItem: 'オペ協力金',
    managementCategory: '69D:オペ協力金',
    managementCode: '10010:本社',
    amount: '40,000',
    taxCategory: '1:課税10%',
    measureCategory: '',
    measureCode: '',
    invoiceNumber: '',
    note1: '東日本支社より分割',
    note2: '',
  },
  {
    id: 'o2',
    expenseItem: 'その他一時費用',
    managementCategory: '69F:その他一時費用',
    managementCode: '10020:支社Ａ　自販機部門',
    amount: '18,000',
    taxCategory: '2:課税8%',
    measureCategory: '',
    measureCode: '',
    invoiceNumber: '',
    note1: '中部支社より分割',
    note2: '',
  },
];

// 「振替（IN）」タブの初期データ。分割（IN）と同じ内容を写し、摘要を振替にする
// （グリッドを別々に持つため行データも別にし、一方の変更が他方へ波及しないようにする → UI/UX UX-185）。
export const TRANSFER_FROM_OTHER_INITIAL_DATA: ExpenseItemData[] =
  SPLIT_FROM_OTHER_INITIAL_DATA.map((row, index) => ({
    ...row,
    id: `t${index + 1}`,
    note1: row.note1.replace('より分割', 'より振替'),
  }));

// 支払回数=1（初期表示）の内容。各 state の初期値と、回を戻したときの復元元に使う。
export const INITIAL_ROUND: PaymentRoundData = {
  paymentDestination: '1001584:AAA営業本部商品部',
  note: '',
  status: '承認待ち',
  applicantOffice: BASIC_INFO_APPLICANT_OFFICE,
  applicantDept: BASIC_INFO_APPLICANT_DEPT,
  applicant: BASIC_INFO_CREATOR,
  applicationDate: BASIC_INFO_APPLICATION_DATE,
  occurrenceDate: new Date(2025, 4, 15),
  occurrenceDateInput: format(new Date(2025, 4, 15), 'yyyy/MM/dd'),
  accountingDateInput: format(new Date(2025, 5, 1), 'yyyy/MM'),
  paymentScheduleDate: new Date(2025, 6, 31),
  paymentScheduleDateInput: format(new Date(2025, 6, 31), 'yyyy/MM/dd'),
  expenseData: PAYMENT_DETAIL_INITIAL_DATA,
  prepaymentData: PREPAYMENT_INITIAL_DATA,
};
