// 管理対象商品マスタ：画面定義（型1・世代管理・一括UL）。一覧のモック行は src/mocks/master/managed-product-master.ts。
// 自販機の「管理対象商品一覧」（master/managed-product-list、要件書 No.28）を型1の標準に寄せた版。
// 項目はエンティティ一覧表・定義書（2026-10-22 版）「管理対象商品マスタ」シートに合わせる
// （PK＝サマリ商品コード・管理対象開始年月・管理対象終了年月・管理対象エリアコード。管理対象期間は年月。
// 商品取り扱い区分は汎用コード、参考商品コードはサマリ商品から選ぶ）。
// 名称は「管理対象商品マスタ」で確定（2026-11-02 朝比奈。WBS・成果物台帳の「実原価管理マスタ」は本画面を指す。
// 権限一覧の「実原価管理マスタメンテ」（サマリ商品毎の実原価登録）は別機能で、本画面とは関係しない）。
// 2026-11-17 修正依頼 SR-016（Q&A QC-016・QC-017 の回答）：管理対象エリアは登録・コピー登録で複数選択（multiCreate）。
// 管理対象終了年月は主キーに含まれるが、更新ペインで変更できる（型1 の共通部品が世代管理の終了として扱う）。
// 2026-11-17 修正依頼 SR-018（Q&A QM-051 の回答）：管理対象エリアは「全国」／「エリア指定」のラジオボタンで選ぶ（radio）。
// 全国は全国を表す 1 件（管理対象エリアコード 999）で登録し、一覧にも 1 件で出す。エリア指定は各エリアを選ぶ（登録・コピー登録は複数選択）。
// 同 ③（Q&A QM-052 の回答）：システム日付（年月）＞管理対象終了年月の行は編集できない（lockExpired）。
// 2026-11-25 修正依頼 SR-022（Q&A QC-026 の回答＝想定案）：一覧の既定の並び順は、管理対象開始年月（降順）→ 管理対象エリアコード（昇順）
// → 商品取り扱い区分（昇順）→ サマリ商品コード（昇順）（defaultSort。世代は最新世代の行の値で並べる。並べるのはデータの取得側で、AG Grid のソートは使わない）。
// 向きは依頼に無いため、それまでの設計書 5 と同じ（管理対象開始年月は降順、ほかは昇順）

import {
  PRODUCT_HANDLING_KBN,
  SUMMARY_PRODUCT_CODE_NAME,
  TARGET_AREA_CODE_NAME,
  TARGET_AREA_NATIONWIDE_CODE,
} from '@/constants/masterCodeNameOptions';
import type { MasterScreenDef } from '@/features/master/shared';

export const MANAGED_PRODUCT_DEF: MasterScreenDef = {
  routeId: 'managed-product-master',
  title: '管理対象商品マスタ',
  entityLabel: '管理対象商品',
  fields: [
    {
      key: 'summaryProduct',
      label: 'サマリ商品',
      kind: 'combo',
      pk: true,
      required: true,
      options: SUMMARY_PRODUCT_CODE_NAME,
    },
    {
      key: 'startDate',
      label: '管理対象開始年月',
      kind: 'month',
      pk: true,
      required: true,
    },
    {
      key: 'endDate',
      label: '管理対象終了年月',
      kind: 'month',
      pk: true,
      required: true,
    },
    {
      // 「全国」（全国を表す 1 件）か、採算組織の第4階層（支社レベル）。
      // 右ペインでは「全国」／「エリア指定」のラジオボタンで選び、エリア指定を選んだときだけ各エリアを選ぶ
      // （修正依頼 SR-018 ①、Q&A QM-051 の回答 2026-11-17。見た目は要件定義フェーズの管理対象商品一覧と同じ）。
      // エリア指定は、登録・コピー登録では複数選択でき、選んだエリアごとに 1 件ずつ登録する（1 件が保持するエリアは 1 つ。
      // 修正依頼 SR-016 ①、Q&A QC-016 の回答 2026-11-16。更新ペインは単一選択）
      key: 'targetArea',
      label: '管理対象エリア',
      kind: 'combo',
      pk: true,
      required: true,
      options: TARGET_AREA_CODE_NAME,
      codeLabel: '管理対象エリアコード',
      multiCreate: true,
      radio: {
        choices: [TARGET_AREA_NATIONWIDE_CODE],
        restLabel: 'エリア指定',
      },
    },
    {
      key: 'handlingKbn',
      label: '商品取り扱い区分',
      kind: 'select',
      required: true,
      options: PRODUCT_HANDLING_KBN,
    },
    {
      key: 'referenceProduct',
      label: '参考商品',
      kind: 'combo',
      required: true,
      options: SUMMARY_PRODUCT_CODE_NAME,
    },
  ],
  searchKeys: ['summaryProduct', 'targetArea', 'handlingKbn', 'startDate'],
  generation: {
    startKey: 'startDate',
    endKey: 'endDate',
  },
  // システム日付（年月）＞管理対象終了年月の行は編集できない（修正依頼 SR-018 ③、Q&A QM-052 の回答 2026-11-17。
  // 要件定義フェーズの管理対象商品一覧 4.レイアウトの記載）
  lockExpired: true,
  copyAction: true,
  bulkUpload: true,
  // 一覧の既定の並び順（修正依頼 SR-022、Q&A QC-026）
  defaultSort: [
    { key: 'startDate', dir: 'desc' },
    { key: 'targetArea', dir: 'asc' },
    { key: 'handlingKbn', dir: 'asc' },
    { key: 'summaryProduct', dir: 'asc' },
  ],
};
