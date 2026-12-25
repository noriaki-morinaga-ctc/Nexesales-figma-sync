// 実原価管理マスタ：画面定義（型1 マスタメンテCRUD型）。一覧のモック行は src/mocks/master/actual-cost-management-master.ts。
// tools/master-gen/new-master.mjs が生成（定義: tools/master-gen/defs/actual-cost-management-master.json）。項目はエンティティ定義に合わせる。
// 実原価管理マスタ（型1・更新有・一括アップロード対象。世代管理・無効化フラグなし）。修正依頼 SR-003（2026-11-09 新規作成）。
// エンティティ一覧表・定義書 2026-11-06 17:52 版（改訂履歴 0.06。Box 最新 2026-11-09 13:30 版も項目は同じ）「実原価管理マスタ」（一覧 No.167）＝対象年度・サマリ商品コード（主キー）、実原価（必須）。型・桁は定義書で空欄。
// 管理対象商品マスタ（WBS・成果物台帳 N013 の行名「実原価管理マスタ」）とは別の画面。権限一覧の機能名は「実原価管理マスタメンテ」。
// 仮置き：対象年度は西暦 4 桁の年度を候補から選ぶ（候補 2025〜2028 は仮）。実原価は整数 9 桁・小数 2 桁・単位 円（型1 ルール R-65 の原価の桁）。サマリ商品は正式なサマリ商品だけを候補にする。

import { SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY } from '@/constants/masterCodeNameOptions';
import type { MasterScreenDef } from '@/features/master/shared';

export const ACTUAL_COST_MANAGEMENT_DEF: MasterScreenDef = {
  routeId: 'actual-cost-management-master',
  title: '実原価管理マスタ',
  entityLabel: '実原価',
  fields: [
    {
      key: 'fiscalYear',
      label: '対象年度',
      kind: 'select',
      pk: true,
      required: true,
      options: [
        { code: '2025', name: '2025' },
        { code: '2026', name: '2026' },
        { code: '2027', name: '2027' },
        { code: '2028', name: '2028' },
      ],
    },
    {
      key: 'summaryProduct',
      label: 'サマリ商品',
      kind: 'combo',
      pk: true,
      required: true,
      options: SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY,
      codeLabel: 'サマリ商品コード',
    },
    {
      key: 'actualCost',
      label: '実原価',
      kind: 'number',
      required: true,
      format: 'decimal2',
      maxDigits: 9,
      unit: '円',
    },
  ],
  searchKeys: ['fiscalYear', 'summaryProduct'],
  bulkUpload: true,
};
