// 役職承認者設定マスタ：画面定義（型1 マスタメンテCRUD型）。一覧のモック行は src/mocks/master/position-approver-setting-master.ts。
// tools/master-gen/new-master.mjs が生成（定義: tools/master-gen/defs/position-approver-setting-master.json）。項目はエンティティ定義に合わせる。
// 役職承認者設定マスタ（型1・無効化フラグ型）。エンティティ一覧表・定義書 2026-11-06 17:52 版（改訂履歴 0.06）「役職承認者設定マスタ」（役職コード＝主キー、役職区分コード、無効化フラグ）に合わせる。採算組織コードは同版で定義書から削除されたため、画面からも外した（修正依頼 SR-002、2026-11-09）。
// 役職コードは社員マスタの社員共通役職コード（半角 3 桁）で、名称は汎用コード値明細マスタの区分「役職コード」（KBN-028。値は仮）から取る（QM-037）。役職区分の候補は役職区分マスタ（区分値は未定義のため仮）。
// 権限一覧の機能名は「役職区分設定マスタメンテ」。

import {
  POSITION_CLASS_CODE_NAME,
  POSITION_CODE_NAME,
} from '@/constants/masterCodeNameOptions';
import type { MasterScreenDef } from '@/features/master/shared';

export const POSITION_APPROVER_SETTING_DEF: MasterScreenDef = {
  routeId: 'position-approver-setting-master',
  title: '役職承認者設定マスタ',
  entityLabel: '役職承認者',
  fields: [
    {
      key: 'position',
      label: '役職',
      kind: 'combo',
      pk: true,
      required: true,
      options: POSITION_CODE_NAME,
      codeLabel: '役職コード',
    },
    {
      key: 'positionClass',
      label: '役職区分',
      kind: 'combo',
      required: true,
      options: POSITION_CLASS_CODE_NAME,
      codeLabel: '役職区分コード',
      nameLabel: '役職区分名称',
    },
  ],
  searchKeys: ['position', 'positionClass'],
  inactivation: true,
};
