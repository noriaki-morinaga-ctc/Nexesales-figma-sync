// 一般卸メッシュマスタ：画面定義（型1 マスタメンテCRUD型）。一覧のモック行は src/mocks/master/general-wholesale-mesh-master.ts。
// tools/master-gen/new-master.mjs が生成（定義: tools/master-gen/defs/general-wholesale-mesh-master.json）。項目はエンティティ定義に合わせる。
// 一般卸メッシュマスタ（型1・世代管理・一括UL）。項目はエンティティ一覧表・定義書（2026-11-16 18:35 版）「一般卸メッシュマスタ」シートに合わせる
// （PK＝一般卸メッシュコード・適用開始。メタブランドコード・容器容量Ｇコード・希望小売価格・商品函バラ入数は適用開始と組でユニーク制約）。業務キーは一般卸メッシュコード（登録時に自動採番、変更不可）。
// 2026-11-25 修正依頼 SR-029〜SR-036 で画面定義 JSON にした（それまでは手書きの constants.ts）。一般卸メッシュ名称は一般卸メッシュコードの直後（SR-029）、
// 表示名は「売上原価」「基準NET」（SR-030・SR-031）、一般卸メッシュ名称は 40 文字まで（定義書の説明・Q&A QM-021。右ペインは広い幅＝SR-034）、
// 一般卸メッシュコードは 8 桁の数字のシーケンス（SR-035。モックは「0000」＋4 桁の連番）、適用期間は月単位（SR-036）。
// 2026-11-25 修正依頼 SR-028（Q&A QC-025 の回答＝(a) 画面ごとの指定）：一般卸メッシュ名称の検索欄は一般卸メッシュコードも部分一致で探すため、検索条件だけのラベルを「一般卸メッシュコード・名称」、プレースホルダーを「コード または 名称（部分一致）」にした（searchLabel・searchPlaceholder）。
// 修正依頼 SR-037（Q&A QC-035 の回答＝型1 の標準ではなく画面ごとの指定）：メタブランド・容器容量グループ・希望小売価格・商品函バラ入数（ユニーク制約）は、コピー登録・更新では値を表示したまま変更不可（lockOnEdit）。
// 修正依頼 SR-038・SR-039（Q&A QC-036・QC-037。型1 の共通部品）：コピー登録の適用開始年月は最新世代より後、ユニーク制約は同じ 4 項目で適用期間が重なるデータ（コード違いを含む）が無いこと。

import {
  CONTAINER_GROUP_CODE_NAME,
  META_BRAND_CODE_NAME,
  SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY,
} from '@/constants/masterCodeNameOptions';
import type { MasterScreenDef } from '@/features/master/shared';

export const GENERAL_WHOLESALE_MESH_DEF: MasterScreenDef = {
  routeId: 'general-wholesale-mesh-master',
  title: '一般卸メッシュマスタ',
  entityLabel: '一般卸メッシュ',
  fields: [
    {
      key: 'meshCode',
      label: '一般卸メッシュコード',
      kind: 'text',
      pk: true,
      readOnly: true,
    },
    {
      key: 'meshName',
      label: '一般卸メッシュ名称',
      kind: 'text',
      headerLabel: '一般卸メッシュ',
      required: true,
      maxLength: 40,
      placeholder: '例：三ツ矢サイダー500mL24本',
      searchAlsoKeys: ['meshCode'],
      searchLabel: '一般卸メッシュコード・名称',
      searchPlaceholder: 'コード または 名称（部分一致）',
    },
    {
      key: 'startDate',
      label: '適用開始年月',
      kind: 'month',
      pk: true,
      required: true,
    },
    {
      key: 'endDate',
      label: '適用終了年月',
      kind: 'month',
      required: true,
    },
    {
      key: 'metaBrand',
      label: 'メタブランド',
      kind: 'combo',
      required: true,
      unique: true,
      lockOnEdit: true,
      options: META_BRAND_CODE_NAME,
    },
    {
      key: 'containerGroup',
      label: '容器容量グループ',
      kind: 'combo',
      required: true,
      unique: true,
      lockOnEdit: true,
      options: CONTAINER_GROUP_CODE_NAME,
      codeLabel: '容器容量Gコード',
      nameLabel: '容器容量G',
    },
    {
      key: 'retailPrice',
      label: '希望小売価格',
      kind: 'number',
      required: true,
      unique: true,
      lockOnEdit: true,
      format: 'integer',
      unit: '円',
    },
    {
      key: 'caseQuantity',
      label: '商品函バラ入数',
      kind: 'number',
      required: true,
      unique: true,
      lockOnEdit: true,
      format: 'integer',
      unit: '本',
    },
    {
      key: 'summaryProduct',
      label: '代表サマリ商品',
      kind: 'combo',
      required: true,
      options: SUMMARY_PRODUCT_CODE_NAME_NO_DUMMY,
    },
    {
      key: 'costOfSales',
      label: '売上原価',
      kind: 'number',
      required: true,
      format: 'decimal2',
      unit: '円',
    },
    {
      key: 'baseNet',
      label: '基準NET',
      kind: 'number',
      required: true,
      format: 'decimal2',
      unit: '円',
    },
  ],
  searchKeys: [
    'meshName',
    'metaBrand',
    'containerGroup',
    'summaryProduct',
    'startDate',
  ],
  generation: { startKey: 'startDate', endKey: 'endDate' },
  copyAction: true,
  bulkUpload: true,
  autoNumberKey: 'meshCode',
  autoNumberPrefix: '0000',
};
