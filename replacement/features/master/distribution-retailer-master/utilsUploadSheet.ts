// 商流販売店関連マスタ：アップロード用シート（一括アップロード画面で取り込む Excel）。React に依存しない。
// ・決定 Q-17：一覧に出ている行（検索条件・全期間表示・列フィルタ・並べ替えを当てた後）を、現在の値を入れて出す。0 件は見出し行だけ
// ・取引制度区分は表示基準月の時点の値（一覧の行が表示基準月の時点で作られている）
// ・更新できない列（editable: false）は、実装では Excel のシートの保護で変えられないようにする（パスワードなし）。
//   モックの Excel の部品（SheetJS 0.18.5）は列ごとの保護の解除を書けないため、モックでは保護をかけない（仮-13）
// ・値の書き方は一括アップロード画面の取り込みの形が決まっていないため、一覧の表示と同じ文字にする（要確認）
// 範囲 A の修正（2026-11-29。T-097）で utils.ts の見出し行だけの版から作り直した

import * as XLSX from 'xlsx';
import type {
  DistributionRetailer,
  ListRow,
} from './distributionRetailer.types';
import { ENTITY_LABEL } from './constants';

/** シートの 1 行の元（一覧の行と、一覧に出していない値を持つ商流販売店） */
export interface UploadSheetSource {
  row: ListRow;
  retailer: DistributionRetailer;
}

/** シートの列（設計書の EV-03 の表と 1 対 1。並び・見出しは今までの 17 列のまま） */
export interface UploadSheetColumn {
  header: string;
  /** アップロードで更新できるか（false の列は実装でシートの保護をかける） */
  editable: boolean;
  value: (source: UploadSheetSource) => string;
}

export const UPLOAD_SHEET_COLUMNS: UploadSheetColumn[] = [
  // 業務キー（変更できない）
  { header: '販売店コード', editable: false, value: (s) => s.row.retailerCode },
  { header: 'チャネルコード', editable: true, value: (s) => s.row.channelCode },
  {
    header: '三次店コード',
    editable: false,
    value: (s) => s.row.tertiaryWholesalerCode,
  },
  {
    header: '一次店コード',
    editable: false,
    value: (s) => s.row.primaryWholesalerCode,
  },
  // 商流は編集ペインでも変更できない
  {
    header: '商流コード',
    editable: false,
    value: (s) => s.retailer.tradeRouteCode,
  },
  // 事業場・部署は末端組織から求める（Q-12）ため参照だけ
  { header: '事業場コード', editable: false, value: (s) => s.row.officeCode },
  { header: '部署コード', editable: false, value: (s) => s.row.departmentCode },
  {
    header: '末端組織コード',
    editable: true,
    value: (s) => s.row.terminalOrgCode,
  },
  {
    header: '営業担当コード',
    editable: true,
    value: (s) => s.row.salesRepCode,
  },
  // 枝番なしは空
  {
    header: '枝番コード',
    editable: true,
    value: (s) => s.retailer.branchNumberCode,
  },
  {
    header: '追加口請求有無',
    editable: true,
    value: (s) => s.row.additionalBillingLabel,
  },
  {
    header: 'センターフィ対象',
    editable: true,
    value: (s) => s.row.centerFeeLabel,
  },
  { header: '重点顧客', editable: true, value: (s) => s.row.keyCustomerLabel },
  {
    header: '飲料事業区分',
    editable: true,
    value: (s) => s.row.beverageBusinessLabel,
  },
  // 計画開始月は未来に始まる行でも参照だけ（変えるのは画面だけ。Q-17）
  { header: '計画開始月', editable: false, value: (s) => s.row.planStartMonth },
  { header: '計画終了月', editable: true, value: (s) => s.row.planEndMonth },
  // 表示基準月の時点の値。自販機は「対象外」
  {
    header: '取引制度区分',
    editable: false,
    value: (s) => s.row.tradeSystemLabel,
  },
];

/** シートの中身（見出し行＋一覧の行。商流販売店が見つからない行は出さない） */
export const uploadSheetRows = (
  rows: ListRow[],
  retailers: DistributionRetailer[]
): string[][] => {
  const retailerById = new Map(retailers.map((r) => [r.id, r]));
  const body = rows.flatMap((row) => {
    const retailer = retailerById.get(row.id);
    return retailer
      ? [UPLOAD_SHEET_COLUMNS.map((column) => column.value({ row, retailer }))]
      : [];
  });
  return [UPLOAD_SHEET_COLUMNS.map((column) => column.header), ...body];
};

/** アップロード用シートのファイル名（画面名_アップロード用シート_年月日時分.xlsx） */
export const uploadSheetFileName = (screenTitle: string, stamp: string) =>
  `${screenTitle}_アップロード用シート_${stamp}.xlsx`;

/**
 * アップロード用シートをダウンロードする（シート名は「商流販売店」）。出したファイル名を返す。
 * 一括アップロードは一括アップロード画面で行い、この画面ではシートの取得だけを行う
 */
export const downloadUploadSheet = (
  rows: ListRow[],
  retailers: DistributionRetailer[],
  screenTitle: string,
  stamp: string
): string => {
  const sheet = XLSX.utils.aoa_to_sheet(uploadSheetRows(rows, retailers));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, ENTITY_LABEL);
  const fileName = uploadSheetFileName(screenTitle, stamp);
  XLSX.writeFile(book, fileName);
  return fileName;
};
