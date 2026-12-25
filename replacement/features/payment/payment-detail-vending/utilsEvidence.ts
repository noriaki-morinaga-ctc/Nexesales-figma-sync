// 支払詳細(自販機)：支払根拠資料の確定と、サンプルの支払回の組み立て（画面 page.tsx から呼ぶ純粋な処理）。
import type { EvidenceCommit } from './components/EvidenceUploadPane';
import type {
  EvidenceFile,
  EvidenceUserRole,
  PaymentStatus,
} from './components/EvidenceViewerPane';
import type { PaymentRoundData } from './paymentDetailVending.types';
import { copyRows } from './utilsRows';

interface ApplyEvidenceCommitOptions {
  // 確定した日（YYYY/MM/DD）。足した資料の登録日にする
  stamp: string;
  // 足した資料の id の元にする値（同じ確定で足した資料の id が重ならないよう、番号を後ろに付ける）
  idBase: number;
  // 検印済の支払で確定したか（検印後に足した資料として記録する）
  isAfterSeal: boolean;
}

// 根拠資料の確定（2026-11-20 共通セッション 決定 No.6・7）。支払回数 1 回分の資料の一覧に、確定の中身を当てる。
// 消した資料を除き、足した資料を続けて NO. を振る（欠番を作らない）。
// 代替証憑側の未着（notReceived）は変更しない（正式証憑格納済は支払回数単位で別に持つ）
export const applyEvidenceCommit = (
  prev: EvidenceFile[],
  change: EvidenceCommit,
  { stamp, idBase, isAfterSeal }: ApplyEvidenceCommitOptions
): EvidenceFile[] => {
  const deleted = new Set(change.deletedIds);
  const kept = prev.filter((f) => !deleted.has(f.id));
  return [
    ...kept,
    ...change.added.map(
      (r, i): EvidenceFile => ({
        id: `e-new-${idBase}-${i}`,
        no: kept.length + i + 1,
        kind: r.kind,
        fileName: r.fileName,
        updatedAt: stamp,
        memo: r.memo || undefined,
        // D1: プレビュー（変換後PDF）とDL（原本）はアップロードタブから引き継ぐ
        originalUrl: r.originalUrl,
        pdfPreviewUrl: r.pdfPreviewUrl,
        convertStatus: r.convertStatus,
        receiptFormat: r.receiptFormat,
        issueDate: r.issueDate,
        // 未着（代替資料）と回収予定日は資料単位で持つ（修正指示1・2、回答A-6）
        notReceived: r.notReceived,
        collectionDate: r.collectionDate,
        // 流用元のキー（流用した資料だけ。同じ資料の再流用を防ぐ。決定 No.11・12）
        reuseSourceId: r.reuseSourceId,
        // 検印済のステータスで足した資料は「検印後」として記録する（要件）。
        // 承認者が検印後に登録した、未着に対応する正式な資料がこれに当たる。
        afterSeal: isAfterSeal,
        // タイムスタンプは検印完了を契機に付与する（検印前は未付与。検印後の登録は付与待ち）
        timestampStatus: isAfterSeal ? '待ち' : '未付与',
      })
    ),
  ].map((f, i) => ({ ...f, no: i + 1 }));
};

// 2 回目以降のサンプルの支払回（回番号→1回分データ）。支払情報・明細は元の回と同じ内容で、ステータスだけ変える。
// 明細は回ごとにコピーを持つ（同じ行オブジェクトを共有すると、ある回の編集が他の回へ及ぶため）。
// 未申請の回は申請していないため、申請日を空にする。1 回目は画面が持つ回（一覧から開いた状態）を使うため含めない
export const buildSampleRounds = (
  base: PaymentRoundData,
  settings: Record<string, { status: PaymentStatus; role: EvidenceUserRole }>
): Record<string, PaymentRoundData> =>
  Object.fromEntries(
    Object.entries(settings)
      .filter(([round]) => round !== '1')
      .map(([round, { status }]) => [
        round,
        {
          ...base,
          expenseData: copyRows(base.expenseData),
          prepaymentData: copyRows(base.prepaymentData),
          status,
          ...(status === '未申請' && { applicationDate: '' }),
        },
      ])
  );
