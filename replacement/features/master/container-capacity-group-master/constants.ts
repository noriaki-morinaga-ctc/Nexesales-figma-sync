// 容器容量グループマスタ：画面定義（型1 マスタメンテCRUD型）。一覧のモック行は src/mocks/master/container-capacity-group-master.ts。
// tools/master-gen/new-master.mjs が生成（定義: tools/master-gen/defs/container-capacity-group-master.json）。項目はエンティティ定義に合わせる。
// 容器容量グループマスタ（型1・無効化フラグ型）。標準化資料 p.19 の代表パターン①（容器容量グループ／担当エリア／商品分類導出）の代表。
// 項目はエンティティ一覧表・定義書（2026-11-06 17:52 版。2026-11-16 15:05 版も本マスタは同じ）「容器容量グループマスタ」シートに合わせる
// （PK＝容器容量Ｇコード。容器容量Ｇ全角２３文字名称・容器容量Ｇ代表容器容量コード・容器容量Ｇ共通会社コード・無効化フラグ。代表容器容量コードは画面で扱わない）。
// 容器容量Ｇコードは現行どおり数字2桁（Q&A No.36）。無効化と論理削除（標準）の両方を持つ（Q&A No.35②）。
// 共通会社：一覧はコード・名称の2列、登録・更新ではアサヒ飲料（0093）に固定（Q&A No.35①）。名称は汎用コード値明細マスタの区分「会社コード」（KBN-027。アサヒ飲料のみ）から取る（Q&A QM-022。会社マスタは作らない）。
// 代表容器容量：エンティティ定義では「ToBeでは廃止する」。Q&A QM-030 の回答（11/19 のセッションで NEXT セールスでは使わないと決定）により、2026-11-25 修正依頼 SR-040 で画面から外した。
// 2026-11-16 修正依頼 SR-015：検索条件から共通会社を外した（登録・更新ともアサヒ飲料に固定で、絞り込む値が 1 つしかないため。Q&A QM-048、型1 ルール R-07）。
// あわせて、手書きだった画面定義を本 JSON に起こした（項目・属性は 2026-11-06 の版と同じ。モック行は末尾2件が無効化済み＝利用停止の見え方の確認用）。
// 2026-11-20 修正依頼 SR-021：共通会社を一覧（コード・名称の2列）と右ペインから外した（hideInGrid・hideInForm）。
// 値は今までどおり登録時にアサヒ飲料（0093）を設定して保存する（fixedValue。エンティティ定義では必須）。型1 ルール R-35（固定値の項目は表示する）のこの画面だけの例外で、Q&A に起票した。
// 2026-11-25 修正依頼 SR-020（Q&A QC-025 の回答＝(a) 画面ごとの指定）：容器容量Gコードの検索欄は容器容量G名称も部分一致で探すため、検索条件だけのラベルを「容器容量Gコード・名称」、プレースホルダーを「コード または 名称（部分一致）」にした（searchLabel・searchPlaceholder。右ペインは今までどおり）。

import { COMPANY_CODE_NAME } from '@/constants/masterCodeNameOptions';
import type { MasterScreenDef } from '@/features/master/shared';

export const CONTAINER_CAPACITY_GROUP_DEF: MasterScreenDef = {
  routeId: 'container-capacity-group-master',
  title: '容器容量グループマスタ',
  entityLabel: '容器容量グループ',
  fields: [
    {
      key: 'groupCode',
      label: '容器容量Gコード',
      kind: 'text',
      pk: true,
      required: true,
      placeholder: '例：05',
      searchAlsoKeys: ['groupName'],
      searchLabel: '容器容量Gコード・名称',
      searchPlaceholder: 'コード または 名称（部分一致）',
    },
    {
      key: 'groupName',
      label: '容器容量G名称',
      kind: 'text',
      headerLabel: '容器容量G',
      required: true,
      placeholder: '全角23文字以内',
    },
    {
      key: 'company',
      label: '共通会社',
      kind: 'combo',
      required: true,
      options: COMPANY_CODE_NAME,
      codeLabel: '共通会社コード',
      hideInGrid: true,
      hideInForm: true,
      fixedValue: '0093',
    },
  ],
  searchKeys: ['groupCode'],
  inactivation: true,
};
