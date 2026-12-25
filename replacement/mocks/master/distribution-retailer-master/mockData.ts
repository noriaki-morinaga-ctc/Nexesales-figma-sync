// 商流販売店マスタ画面のモックデータ（業務シナリオを通すための初期データ。操作時点の年月は 2026/11）。
// ・P00001：既存の計画単位への登録・帳合変更に使う（3 件。商品分類をすべて割り当て済み）
// ・P00002：取引制度区分を前もって登録した例（2027/01 から NET入力）と、計画終了月が入っている商流販売店
// ・P00003：取引制度区分が未設定の月がある計画単位
// ・P00004〜P00006：同じ販売店・部署で、枝番①・②・枝番なしに分かれた計画単位（P00006 から枝番③へ移す）
// ・P00007：取引終了（計画終了月を入れる）に使う。取引制度区分に閾値がある（計画終了月を延ばすと閾値も同じ値で続く）
// ・P00008・P00009：販売店が「その他販売店」で、三次店企業がキーに入る計画単位
// ・自販機 3 件（計画単位なし）、登録したばかりで削除できる 1 件
// 販売店・三次店・一次店・組織は共通の候補のコードを使う（名称は masterOptions から引く）。
// 上の業務シナリオ用の行（dr-001〜dr-025、P00001〜P00009）の後ろに、現行 A-FRAME の実データから写した行
// （dr-101〜、P00010〜。mockDataGenerator.ts で作る）を足す。

import type {
  BranchNumber,
  DistributionRetailer,
  PlanUnit,
  PrivateCodeChannels,
  ProductClassOwnersByPlanUnit,
} from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import { MOCK_USER_NAME } from '@/features/master/shared';
import { BRANCH_NUMBER_CODE_DIGITS } from '@/features/master/distribution-retailer-master/constants';
import { OTHER_RETAILER_CODE } from '@/features/master/distribution-retailer-master/masterOptions';
import { INDEFINITE_END_MONTH } from '@/features/master/distribution-retailer-master/utilsMonthRanges';
import { generateAframeMasterData } from './mockDataGenerator';

/** 初期データの作成者・作成日時 */
const CREATED_BY = '営戦 花子';
const CREATED_AT = '2026/03/20 10:00';

// 組織の組（事業場・部署・末端組織・営業担当のコード）
type OrgCodes = Pick<
  DistributionRetailer,
  'officeCode' | 'departmentCode' | 'terminalOrgCode' | 'salesRepCode'
>;
/** 首都圏支社・首都圏営業一部・東京第一営業所 */
const ORG_CAPITAL: OrgCodes = {
  officeCode: '10000623',
  departmentCode: '10002986',
  terminalOrgCode: '10005004',
  salesRepCode: '5172736',
};
/** 東北支社・東北営業一部・仙台営業所 */
const ORG_NORTHEAST: OrgCodes = {
  officeCode: '10000622',
  departmentCode: '10002985',
  terminalOrgCode: '10005003',
  salesRepCode: '5172735',
};
/** 近畿圏支社・近畿圏営業一部・大阪営業所 */
const ORG_WEST: OrgCodes = {
  officeCode: '10000624',
  departmentCode: '10002987',
  terminalOrgCode: '10005005',
  salesRepCode: '5172737',
};
/** 北海道支社・北海道営業一部・札幌第一営業所 */
const ORG_NORTH: OrgCodes = {
  officeCode: '10000621',
  departmentCode: '10002984',
  terminalOrgCode: '10005001',
  salesRepCode: '5172733',
};
/** 北海道支社・北海道営業一部・札幌第二営業所 */
const ORG_NORTH_SECOND: OrgCodes = {
  officeCode: '10000621',
  departmentCode: '10002984',
  terminalOrgCode: '10005002',
  salesRepCode: '5172734',
};
/** 九州支社・九州営業一部・福岡営業所 */
const ORG_SOUTH: OrgCodes = {
  officeCode: '10000626',
  departmentCode: '10002989',
  terminalOrgCode: '10005008',
  salesRepCode: '5172740',
};

/** チャネル（ＳＭ／全国・ＳＭ／特定・その他／その他販売店・オペ／全国。現行のチャネルのコード） */
const CHANNEL_NATIONAL = '10101';
const CHANNEL_REGIONAL = '12102';
const CHANNEL_OTHER = '3ZZ09';
const CHANNEL_VENDING = '70401';

/** 計画開始月（初期データは 2026/04 から） */
const START_MONTH = '2026/04';

// 初期データの 1 件を作る（指定しない項目は既定の値）
const retailerOf = (
  id: string,
  values: Pick<
    DistributionRetailer,
    | 'retailerCode'
    | 'tertiaryWholesalerCode'
    | 'primaryWholesalerCode'
    | 'channelCode'
  > &
    OrgCodes &
    Partial<DistributionRetailer>
): DistributionRetailer => ({
  id,
  tradeRouteCode: `TR-${values.primaryWholesalerCode}-${values.tertiaryWholesalerCode}`,
  branchNumberCode: '',
  hasAdditionalBilling: false,
  isCenterFeeTarget: false,
  isKeyCustomer: false,
  beverageBusiness: 'common',
  planStartMonth: START_MONTH,
  planEndMonth: INDEFINITE_END_MONTH,
  isInUse: true,
  createdBy: CREATED_BY,
  createdAt: CREATED_AT,
  updatedBy: CREATED_BY,
  updatedAt: CREATED_AT,
  ...values,
});

/** 業務シナリオ用の商流販売店 */
export const SCENARIO_RETAILERS: DistributionRetailer[] = [
  // P00001：イオンリテール関東 × 首都圏営業一部 × 枝番なし
  retailerOf('dr-001', {
    retailerCode: '21100684',
    tertiaryWholesalerCode: '10863241',
    primaryWholesalerCode: '10888030',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_CAPITAL,
    isKeyCustomer: true,
  }),
  retailerOf('dr-002', {
    retailerCode: '21100684',
    tertiaryWholesalerCode: '10863258',
    primaryWholesalerCode: '10888045',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_CAPITAL,
    isKeyCustomer: true,
  }),
  retailerOf('dr-003', {
    retailerCode: '21100684',
    tertiaryWholesalerCode: '10863277',
    primaryWholesalerCode: '10888062',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_CAPITAL,
    isKeyCustomer: true,
    hasAdditionalBilling: true,
    beverageBusiness: 'calpis',
  }),
  // P00002：イトーヨーカ堂 × 首都圏営業一部 × 枝番なし（dr-006 は計画終了月が入っている）
  retailerOf('dr-004', {
    retailerCode: '21100695',
    tertiaryWholesalerCode: '10863258',
    primaryWholesalerCode: '10888045',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_CAPITAL,
    isCenterFeeTarget: true,
  }),
  retailerOf('dr-005', {
    retailerCode: '21100695',
    tertiaryWholesalerCode: '10863277',
    primaryWholesalerCode: '10888062',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_CAPITAL,
    isCenterFeeTarget: true,
  }),
  retailerOf('dr-006', {
    retailerCode: '21100695',
    tertiaryWholesalerCode: '10863241',
    primaryWholesalerCode: '10888030',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_CAPITAL,
    planEndMonth: '2026/09',
  }),
  // P00003：ヨークベニマル × 東北営業一部 × 枝番なし
  retailerOf('dr-007', {
    retailerCode: '21100758',
    tertiaryWholesalerCode: '10863223',
    primaryWholesalerCode: '10888030',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_NORTHEAST,
  }),
  retailerOf('dr-008', {
    retailerCode: '21100758',
    tertiaryWholesalerCode: '10863258',
    primaryWholesalerCode: '10888045',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_NORTHEAST,
    beverageBusiness: 'asahi',
  }),
  // P00004：ライフコーポレーション × 近畿圏営業一部 × 枝番①
  retailerOf('dr-009', {
    retailerCode: '21100703',
    tertiaryWholesalerCode: '10863264',
    primaryWholesalerCode: '10888045',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_WEST,
    branchNumberCode: '001',
  }),
  retailerOf('dr-010', {
    retailerCode: '21100703',
    tertiaryWholesalerCode: '10863258',
    primaryWholesalerCode: '10888045',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_WEST,
    branchNumberCode: '001',
  }),
  // P00005：ライフコーポレーション × 近畿圏営業一部 × 枝番②（dr-025 は登録したばかりで削除できる）
  retailerOf('dr-011', {
    retailerCode: '21100703',
    tertiaryWholesalerCode: '10863277',
    primaryWholesalerCode: '10888062',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_WEST,
    branchNumberCode: '002',
  }),
  // P00006：ライフコーポレーション × 近畿圏営業一部 × 枝番なし（4 件。2 件を枝番③へ移す）
  retailerOf('dr-012', {
    retailerCode: '21100703',
    tertiaryWholesalerCode: '10863223',
    primaryWholesalerCode: '10888030',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_WEST,
  }),
  retailerOf('dr-013', {
    retailerCode: '21100703',
    tertiaryWholesalerCode: '10863241',
    primaryWholesalerCode: '10888030',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_WEST,
  }),
  retailerOf('dr-014', {
    retailerCode: '21100703',
    tertiaryWholesalerCode: '10863223',
    primaryWholesalerCode: '10888045',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_WEST,
  }),
  retailerOf('dr-015', {
    retailerCode: '21100703',
    tertiaryWholesalerCode: '10863241',
    primaryWholesalerCode: '10888062',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_WEST,
  }),
  // P00007：サミット × 首都圏営業一部 × 枝番なし（dr-017 は計画終了月が入っている）
  retailerOf('dr-016', {
    retailerCode: '21100718',
    tertiaryWholesalerCode: '10863277',
    primaryWholesalerCode: '10888062',
    channelCode: CHANNEL_REGIONAL,
    ...ORG_CAPITAL,
  }),
  retailerOf('dr-017', {
    retailerCode: '21100718',
    tertiaryWholesalerCode: '10863258',
    primaryWholesalerCode: '10888045',
    channelCode: CHANNEL_REGIONAL,
    ...ORG_CAPITAL,
    planEndMonth: '2026/06',
  }),
  // P00008：その他販売店 × 三次店企業Ａ × 北海道営業一部 × 枝番なし
  retailerOf('dr-018', {
    retailerCode: OTHER_RETAILER_CODE,
    tertiaryWholesalerCode: '10870011',
    primaryWholesalerCode: '10890011',
    channelCode: CHANNEL_OTHER,
    ...ORG_NORTH,
  }),
  retailerOf('dr-019', {
    retailerCode: OTHER_RETAILER_CODE,
    tertiaryWholesalerCode: '10870012',
    primaryWholesalerCode: '10890011',
    channelCode: CHANNEL_OTHER,
    ...ORG_NORTH,
  }),
  // P00009：その他販売店 × 三次店企業Ｂ × 北海道営業一部 × 枝番なし
  retailerOf('dr-020', {
    retailerCode: OTHER_RETAILER_CODE,
    tertiaryWholesalerCode: '10870021',
    primaryWholesalerCode: '10890012',
    channelCode: CHANNEL_OTHER,
    ...ORG_NORTH,
  }),
  // 自販機（チャネルコードの先頭が 7。計画単位を持たない）
  retailerOf('dr-021', {
    retailerCode: '27000011',
    tertiaryWholesalerCode: '10870011',
    primaryWholesalerCode: '10890011',
    channelCode: CHANNEL_VENDING,
    ...ORG_NORTH,
  }),
  retailerOf('dr-022', {
    retailerCode: '27000011',
    tertiaryWholesalerCode: '10870012',
    primaryWholesalerCode: '10890011',
    channelCode: CHANNEL_VENDING,
    ...ORG_NORTH_SECOND,
  }),
  retailerOf('dr-023', {
    retailerCode: '27000012',
    tertiaryWholesalerCode: '10870021',
    primaryWholesalerCode: '10890012',
    channelCode: CHANNEL_VENDING,
    ...ORG_SOUTH,
  }),
  // 登録したばかりで、まだ計画・支払で使われていない（削除できる）
  retailerOf('dr-025', {
    retailerCode: '21100703',
    tertiaryWholesalerCode: '10863264',
    primaryWholesalerCode: '10888062',
    channelCode: CHANNEL_NATIONAL,
    ...ORG_WEST,
    branchNumberCode: '002',
    planStartMonth: '2026/11',
    isInUse: false,
    createdBy: MOCK_USER_NAME,
    createdAt: '2026/11/17 15:30',
    updatedBy: MOCK_USER_NAME,
    updatedAt: '2026/11/17 15:30',
  }),
];

/** 業務シナリオ用の計画単位（キーと取引制度区分の期間） */
export const SCENARIO_PLAN_UNITS: PlanUnit[] = [
  {
    code: 'P00001',
    retailerCode: '21100684',
    tertiaryCompanyCode: '',
    departmentCode: ORG_CAPITAL.departmentCode,
    branchNumberCode: '',
    isDeleted: false,
    tradeSystemPeriods: [
      {
        startMonth: START_MONTH,
        endMonth: INDEFINITE_END_MONTH,
        tradeSystem: 'marginRateFixed',
        threshold: '',
      },
    ],
  },
  {
    code: 'P00002',
    retailerCode: '21100695',
    tertiaryCompanyCode: '',
    departmentCode: ORG_CAPITAL.departmentCode,
    branchNumberCode: '',
    isDeleted: false,
    tradeSystemPeriods: [
      // 閾値はマージン率固定の期間だけに持つ（始まっている期間なので、取引制度・閾値設定ペインでは表示だけ）
      {
        startMonth: START_MONTH,
        endMonth: '2026/12',
        tradeSystem: 'marginRateFixed',
        threshold: '1.00',
      },
      {
        startMonth: '2027/01',
        endMonth: INDEFINITE_END_MONTH,
        tradeSystem: 'netInput',
        threshold: '',
      },
    ],
  },
  {
    code: 'P00003',
    retailerCode: '21100758',
    tertiaryCompanyCode: '',
    departmentCode: ORG_NORTHEAST.departmentCode,
    branchNumberCode: '',
    isDeleted: false,
    tradeSystemPeriods: [
      {
        startMonth: START_MONTH,
        endMonth: '2026/09',
        tradeSystem: 'netFixed',
        threshold: '',
      },
      {
        startMonth: '2027/04',
        endMonth: INDEFINITE_END_MONTH,
        tradeSystem: 'netInput',
        threshold: '',
      },
    ],
  },
  {
    code: 'P00004',
    retailerCode: '21100703',
    tertiaryCompanyCode: '',
    departmentCode: ORG_WEST.departmentCode,
    branchNumberCode: '001',
    isDeleted: false,
    tradeSystemPeriods: [
      {
        startMonth: START_MONTH,
        endMonth: INDEFINITE_END_MONTH,
        tradeSystem: 'netInput',
        threshold: '',
      },
    ],
  },
  {
    code: 'P00005',
    retailerCode: '21100703',
    tertiaryCompanyCode: '',
    departmentCode: ORG_WEST.departmentCode,
    branchNumberCode: '002',
    isDeleted: false,
    tradeSystemPeriods: [
      {
        startMonth: START_MONTH,
        endMonth: INDEFINITE_END_MONTH,
        tradeSystem: 'netFixed',
        threshold: '',
      },
    ],
  },
  {
    code: 'P00006',
    retailerCode: '21100703',
    tertiaryCompanyCode: '',
    departmentCode: ORG_WEST.departmentCode,
    branchNumberCode: '',
    isDeleted: false,
    tradeSystemPeriods: [
      {
        startMonth: START_MONTH,
        endMonth: INDEFINITE_END_MONTH,
        tradeSystem: 'marginRateFixed',
        threshold: '',
      },
    ],
  },
  {
    code: 'P00007',
    retailerCode: '21100718',
    tertiaryCompanyCode: '',
    departmentCode: ORG_CAPITAL.departmentCode,
    branchNumberCode: '',
    isDeleted: false,
    tradeSystemPeriods: [
      // 閾値つき（計画終了月を早めた後に延ばすと、延ばした期間も同じ閾値で続く例。修正仕様 B の B2 例2）
      {
        startMonth: START_MONTH,
        endMonth: INDEFINITE_END_MONTH,
        tradeSystem: 'marginRateFixed',
        threshold: '0.50',
      },
    ],
  },
  {
    code: 'P00008',
    retailerCode: OTHER_RETAILER_CODE,
    tertiaryCompanyCode: '30000001',
    departmentCode: ORG_NORTH.departmentCode,
    branchNumberCode: '',
    isDeleted: false,
    tradeSystemPeriods: [
      {
        startMonth: START_MONTH,
        endMonth: INDEFINITE_END_MONTH,
        tradeSystem: 'netFixed',
        threshold: '',
      },
    ],
  },
  {
    code: 'P00009',
    retailerCode: OTHER_RETAILER_CODE,
    tertiaryCompanyCode: '30000002',
    departmentCode: ORG_NORTH.departmentCode,
    branchNumberCode: '',
    isDeleted: false,
    tradeSystemPeriods: [
      {
        startMonth: START_MONTH,
        endMonth: INDEFINITE_END_MONTH,
        tradeSystem: 'netInput',
        threshold: '',
      },
    ],
  },
];

// 商品分類コードの並び（from〜to）を、同じ担当の対応にする
const ownersOf = (
  retailerId: string,
  from: number,
  to: number
): Record<string, string> =>
  Object.fromEntries(
    Array.from({ length: to - from + 1 }, (_, i) => [
      String(from + i).padStart(2, '0'),
      retailerId,
    ])
  );

/** 業務シナリオ用の商品分類の担当（計画単位コード → 商品分類コード → 商流販売店の ID） */
export const SCENARIO_OWNERS: ProductClassOwnersByPlanUnit = {
  // P00001 は 16 分類をすべて割り当て済み
  P00001: {
    ...ownersOf('dr-001', 1, 7),
    ...ownersOf('dr-002', 8, 10),
    ...ownersOf('dr-003', 11, 16),
  },
  P00002: { ...ownersOf('dr-004', 1, 8), ...ownersOf('dr-005', 10, 16) },
  P00003: { ...ownersOf('dr-007', 1, 7), ...ownersOf('dr-008', 11, 13) },
  P00004: { ...ownersOf('dr-009', 1, 5), ...ownersOf('dr-010', 11, 12) },
  P00005: { ...ownersOf('dr-011', 1, 3), ...ownersOf('dr-011', 11, 11) },
  P00006: {
    ...ownersOf('dr-012', 1, 4),
    ...ownersOf('dr-013', 5, 7),
    ...ownersOf('dr-014', 8, 10),
    ...ownersOf('dr-015', 11, 16),
  },
  P00007: { ...ownersOf('dr-016', 1, 7), ...ownersOf('dr-016', 11, 16) },
  P00008: { ...ownersOf('dr-018', 1, 2), ...ownersOf('dr-019', 11, 11) },
  P00009: { ...ownersOf('dr-020', 1, 1) },
};

/** 現行 A-FRAME の実データから写した行（固定の乱数の種で作る。毎回同じ） */
const AFRAME_DATA = generateAframeMasterData();

/** 商流販売店の初期データ（業務シナリオ用の行＋実データから写した行） */
export const INITIAL_RETAILERS: DistributionRetailer[] = [
  ...SCENARIO_RETAILERS,
  ...AFRAME_DATA.retailers,
];

/** 計画単位の初期データ */
export const INITIAL_PLAN_UNITS: PlanUnit[] = [
  ...SCENARIO_PLAN_UNITS,
  ...AFRAME_DATA.planUnits,
];

/** 商品分類の担当の初期データ */
export const INITIAL_OWNERS: ProductClassOwnersByPlanUnit = {
  ...SCENARIO_OWNERS,
  ...AFRAME_DATA.owners,
};

/**
 * プライベートコード変換マスタのチャネルの初期データ（販売店コード → チャネルコード）。
 * 商流販売店の販売店ごとのチャネルから作る（同じ販売店の商流販売店はすべて同じチャネル。mockDataGenerator.test.ts で確かめる）。
 * 商流販売店が 1 件も無い販売店（候補にだけある販売店）は入れない（本画面で初めて登録するときにチャネルを入力する）
 */
export const INITIAL_PRIVATE_CODE_CHANNELS: PrivateCodeChannels =
  INITIAL_RETAILERS.reduce<PrivateCodeChannels>(
    (channels, r) =>
      r.retailerCode in channels
        ? channels
        : { ...channels, [r.retailerCode]: r.channelCode },
    {}
  );

/** 枝番の初期データ（①〜⑩ を登録済み。枝番コードは 3 桁の連番。999 件まで） */
export const INITIAL_BRANCH_NUMBERS: BranchNumber[] = [
  '①',
  '②',
  '③',
  '④',
  '⑤',
  '⑥',
  '⑦',
  '⑧',
  '⑨',
  '⑩',
].map((name, i) => ({
  code: String(i + 1).padStart(BRANCH_NUMBER_CODE_DIGITS, '0'),
  name,
}));
