// 商流販売店変換マスタ：画面定義（型1 マスタメンテCRUD型）。一覧のモック行は src/mocks/master/distribution-retailer-conversion-master.ts。
// tools/master-gen/new-master.mjs が生成（定義: tools/master-gen/defs/distribution-retailer-conversion-master.json）。項目はエンティティ定義に合わせる。
// 商流販売店変換マスタ（型1・更新有・世代管理・一括アップロード対象）。2026-11-16 修正依頼 SR-017（新規作成）。
// 項目はエンティティ一覧表・定義書（2026-11-16 18:35 版。改訂履歴 0.07）「商流販売店変換マスタ」シート（一覧 No.168）に合わせる
// （PK＝請求元企業コード・請求元企業事業所コード・得意先コード・適用開始年月日。適用終了年月日・商流販売店内部コード（必須）・請求元企業名・請求元企業事業所名・得意先名）。
// EDI で受信した請求元企業コード・請求元企業事業所コード・得意先コードを、商流販売店内部コードへ変換するための参照マスタ。
// 商流販売店内部コードはサロゲートキーのため画面には出さず（10/2 決定2）、業務キーの一次店・三次店・販売店（10/2 決定7）で表示・入力する（個別NETマスタと同じ）。
// 検索条件の請求元企業コード・請求元企業事業所コード・得意先コードは、それぞれの名称でも探せる（コード・名称の部分一致）。
// 2026-11-30 修正依頼 SR-044（型1 ルール R-70＝Q&A QC-025 の回答の画面ごとの指定）：この 3 つの検索欄は、検索条件だけのラベルを「請求元企業コード・名称」「請求元企業事業所コード・名称」「得意先コード・名称」、プレースホルダーを「コード または 名称（部分一致）」にした（searchLabel・searchPlaceholder。右ペイン・一覧の見出しは今までどおり）。
// 定義書で空欄の型・桁は置いていない（入力の上限桁は未定義）。モック行のコード・名称は仮の値。

import {
  PRIMARY_STORE_CODE_NAME,
  RETAILER_CODE_NAME,
  TERTIARY_STORE_CODE_NAME,
} from '@/constants/masterCodeNameOptions';
import type { MasterScreenDef } from '@/features/master/shared';

export const DISTRIBUTION_RETAILER_CONVERSION_DEF: MasterScreenDef = {
  routeId: 'distribution-retailer-conversion-master',
  title: '商流販売店変換マスタ',
  entityLabel: '商流販売店変換',
  fields: [
    {
      key: 'billingCompanyCode',
      label: '請求元企業コード',
      kind: 'text',
      pk: true,
      required: true,
      searchAlsoKeys: ['billingCompanyName'],
      searchLabel: '請求元企業コード・名称',
      searchPlaceholder: 'コード または 名称（部分一致）',
    },
    {
      key: 'billingCompanyName',
      label: '請求元企業名',
      kind: 'text',
      headerLabel: '請求元企業',
    },
    {
      key: 'billingOfficeCode',
      label: '請求元企業事業所コード',
      kind: 'text',
      pk: true,
      required: true,
      searchAlsoKeys: ['billingOfficeName'],
      searchLabel: '請求元企業事業所コード・名称',
      searchPlaceholder: 'コード または 名称（部分一致）',
    },
    {
      key: 'billingOfficeName',
      label: '請求元企業事業所名',
      kind: 'text',
      headerLabel: '請求元企業事業所',
    },
    {
      key: 'customerCode',
      label: '得意先コード',
      kind: 'text',
      pk: true,
      required: true,
      searchAlsoKeys: ['customerName'],
      searchLabel: '得意先コード・名称',
      searchPlaceholder: 'コード または 名称（部分一致）',
    },
    {
      key: 'customerName',
      label: '得意先名',
      kind: 'text',
      headerLabel: '得意先',
    },
    {
      key: 'startDate',
      label: '適用開始年月日',
      kind: 'date',
      pk: true,
      required: true,
    },
    {
      key: 'endDate',
      label: '適用終了年月日',
      kind: 'date',
      required: true,
    },
    {
      key: 'primaryStore',
      label: '一次店',
      kind: 'combo',
      required: true,
      options: PRIMARY_STORE_CODE_NAME,
    },
    {
      key: 'tertiaryStore',
      label: '三次店',
      kind: 'combo',
      required: true,
      options: TERTIARY_STORE_CODE_NAME,
    },
    {
      key: 'retailer',
      label: '販売店',
      kind: 'combo',
      required: true,
      options: RETAILER_CODE_NAME,
    },
  ],
  searchKeys: [
    'billingCompanyCode',
    'billingOfficeCode',
    'customerCode',
    'primaryStore',
    'tertiaryStore',
    'retailer',
    'startDate',
  ],
  generation: { startKey: 'startDate', endKey: 'endDate' },
  copyAction: true,
  bulkUpload: true,
};
