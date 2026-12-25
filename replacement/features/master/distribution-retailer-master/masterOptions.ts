// 商流販売店マスタ画面で使う候補（コード・名称）と、その引き当て（モック）。
// 販売店・三次店・一次店は、共通の候補（constants/masterCodeNameOptions。業務シナリオ 1〜5 の行が使う）と、
// 現行 A-FRAME の実データから写した候補（aframeSample.ts）を合わせて使う。チャネル・商流も実データから写した。
// 組織（事業場→部署→末端組織→営業担当）は検索条件の連動と同じ組織マスタ（constants/orgHierarchy）を使う
// （実データの組織・営業担当は、組織マスタの後ろに足してある）。

import {
  PRIMARY_STORE_CODE_NAME,
  RETAILER_CODE_NAME,
  TERTIARY_STORE_CODE_NAME,
} from '@/constants/masterCodeNameOptions';
import { ORG_ITEMS } from '@/constants/orgHierarchy';
import type { OrgLevel } from '@/types/organization';
import {
  AFRAME_CHANNEL_OPTIONS,
  AFRAME_OPERATOR_RETAILER_CODES,
  AFRAME_PRIMARY_WHOLESALER_OPTIONS,
  AFRAME_RETAILER_OPTIONS,
  AFRAME_TERTIARY_COMPANY_BY_TERTIARY,
  AFRAME_TERTIARY_COMPANY_OPTIONS,
  AFRAME_TERTIARY_WHOLESALER_OPTIONS,
  AFRAME_TRADE_ROUTES,
} from '@/mocks/master/distribution-retailer-master/aframeSample';
import type { CodeName, SalesType } from './distributionRetailer.types';

/** 候補を足す（すでにあるコードは足さない。共通の候補と実データで同じコードがあるため） */
const appendNew = (base: CodeName[], extra: CodeName[]): CodeName[] => {
  const codes = new Set(base.map((o) => o.code));
  return [...base, ...extra.filter((o) => !codes.has(o.code))];
};

/**
 * 「その他販売店」の販売店コード（この販売店だけ、三次店企業が計画単位のキーに入る）。
 * 99999999（Q-31。新システムのコードは移行チームに確認中。設計書の表記は「99999999_その他販売店」）
 */
export const OTHER_RETAILER_CODE = '99999999';

/** この画面で足す販売店（その他販売店・自販機のオペレータ。名称は仮） */
const LOCAL_RETAILERS: (CodeName & { isOperator: boolean })[] = [
  { code: OTHER_RETAILER_CODE, name: 'その他販売店', isOperator: false },
  { code: '27000011', name: '自販機オペレータＡ', isOperator: true },
  { code: '27000012', name: '自販機オペレータＢ', isOperator: true },
];

/** 販売店 */
export const RETAILER_OPTIONS: CodeName[] = appendNew(
  [
    ...RETAILER_CODE_NAME,
    ...LOCAL_RETAILERS.map(({ code, name }) => ({ code, name })),
  ],
  AFRAME_RETAILER_OPTIONS
);

const OPERATOR_RETAILER_CODES = new Set([
  ...LOCAL_RETAILERS.filter((r) => r.isOperator).map((r) => r.code),
  ...AFRAME_OPERATOR_RETAILER_CODES,
]);

/** 販売店が「その他販売店」か */
export const isOtherRetailer = (retailerCode: string): boolean =>
  retailerCode === OTHER_RETAILER_CODE;

/** 販売店がオペレータ（自販機の販売店）か */
export const isOperatorRetailer = (retailerCode: string): boolean =>
  OPERATOR_RETAILER_CODES.has(retailerCode);

/** 三次店（共通の候補＋その他販売店・自販機のモック用〔名称は仮〕＋実データから写した候補） */
export const TERTIARY_WHOLESALER_OPTIONS: CodeName[] = appendNew(
  [
    ...TERTIARY_STORE_CODE_NAME,
    { code: '10870011', name: '三次店Ａ　札幌支店' },
    { code: '10870012', name: '三次店Ａ　旭川支店' },
    { code: '10870021', name: '三次店Ｂ　本店' },
  ],
  AFRAME_TERTIARY_WHOLESALER_OPTIONS
);

/** 一次店（共通の候補＋その他販売店・自販機のモック用〔名称は仮〕＋実データから写した候補。同じコードは共通の候補の名称） */
export const PRIMARY_WHOLESALER_OPTIONS: CodeName[] = appendNew(
  [
    ...PRIMARY_STORE_CODE_NAME,
    { code: '10890011', name: '一次店甲' },
    { code: '10890012', name: '一次店乙' },
  ],
  AFRAME_PRIMARY_WHOLESALER_OPTIONS
);

/** 三次店企業（30000001〜は業務シナリオ用で名称は仮。31000001〜は実データの三次店の名称から作ったもの） */
export const TERTIARY_COMPANY_OPTIONS: CodeName[] = [
  { code: '30000001', name: '三次店企業Ａ' },
  { code: '30000002', name: '三次店企業Ｂ' },
  { code: '30000003', name: '三次店企業Ｃ' },
  { code: '30000004', name: '三次店企業Ｄ' },
  { code: '30000005', name: '三次店企業Ｅ' },
  ...AFRAME_TERTIARY_COMPANY_OPTIONS,
];

/** 三次店コード → 三次店企業コード（三次店企業は三次店から自動で決まる） */
const TERTIARY_COMPANY_CODE_BY_TERTIARY: Record<string, string> = {
  '10870011': '30000001',
  '10870012': '30000001',
  '10870021': '30000002',
  '10863223': '30000003',
  '10863241': '30000003',
  '10863258': '30000004',
  '10863264': '30000004',
  '10863277': '30000005',
  ...AFRAME_TERTIARY_COMPANY_BY_TERTIARY,
};

/** 三次店から決まる三次店企業のコード（決まらないときは空） */
export const tertiaryCompanyCodeOf = (tertiaryWholesalerCode: string): string =>
  TERTIARY_COMPANY_CODE_BY_TERTIARY[tertiaryWholesalerCode] ?? '';

/**
 * チャネル（現行 A-FRAME の営業用飲料チャネルマスタの第3階層。名称は「第2階層／第3階層」）。
 * チャネルごとに 手売り／自販機 の区分を持つ（DB の商流販売店には持たず、チャネルから判定する。
 * 区分はチャネルマスタの属性の想定で、定義書の担当に確認中）。
 * モックでは、現行と同じ対応（オペレータ・引当調整(オペレータ）のチャネルが自販機）を初期データとして持たせている
 */
export const CHANNEL_OPTIONS: (CodeName & { salesType: SalesType })[] =
  AFRAME_CHANNEL_OPTIONS.map(({ code, name, salesType }) => ({
    code,
    name,
    salesType,
  }));

/** チャネルの 手売り／自販機 の区分（チャネルが未選択・候補に無いときは空） */
export const salesTypeOfChannel = (channelCode: string): SalesType | '' =>
  CHANNEL_OPTIONS.find((o) => o.code === channelCode)?.salesType ?? '';

/**
 * 販売店に選べるチャネル（販売店の種別で絞る。オペレータは自販機のチャネル、それ以外は手売りのチャネル。
 * 販売店が未選択なら全件）
 */
export const channelOptionsForRetailer = (retailerCode: string): CodeName[] => {
  const salesType: SalesType | '' = !retailerCode
    ? ''
    : isOperatorRetailer(retailerCode)
      ? 'vending'
      : 'direct';
  return CHANNEL_OPTIONS.filter(
    (o) => !salesType || o.salesType === salesType
  ).map(({ code, name }) => ({ code, name }));
};

/**
 * 商流マスタ（モック。TR01xx の名称は仮。後ろに実データから写した商流を足す）。一次店・三次店に当たる商流を、二次店で見分ける。
 * 同じ一次店・二次店・三次店で、四次店・五次店（と三次店担当者）だけが違う商流が複数あることがある
 */
const TRADE_ROUTES: {
  /** 直送店商流内部コード（モックの値） */
  code: string;
  primaryWholesalerCode: string;
  tertiaryWholesalerCode: string;
  /** 二次店の名称（候補の表示に使う。空＝二次店なし） */
  secondaryName: string;
  /**
   * 三次店担当者（商流マスタの３次店担当者社員コード＝自社の社員）の氏名。候補の表示には使わない（二次店だけで選ぶ。C13）。
   * 実データから写した商流の生成物（aframeSample.ts）に残る項目。モックでは共通の組織マスタ〔モック〕の架空の社員の氏名
   */
  tertiaryRepName: string;
}[] = [
  {
    code: 'TR0101',
    primaryWholesalerCode: '10888062',
    tertiaryWholesalerCode: '10863223',
    secondaryName: '二次店Ａ',
    tertiaryRepName: '中村 優子',
  },
  {
    code: 'TR0102',
    primaryWholesalerCode: '10888062',
    tertiaryWholesalerCode: '10863223',
    secondaryName: '二次店Ｂ',
    tertiaryRepName: '伊藤 誠',
  },
  // 二次店Ａ で四次店だけが違う商流（候補には出さない。コードが小さい TR0101 を使う）
  {
    code: 'TR0103',
    primaryWholesalerCode: '10888062',
    tertiaryWholesalerCode: '10863223',
    secondaryName: '二次店Ａ',
    tertiaryRepName: '中村 優子',
  },
  // 二次店Ａ で三次店担当者が違う商流（二次店が同じなので、候補には出さない。コードが小さい TR0101 を使う）
  {
    code: 'TR0104',
    primaryWholesalerCode: '10888062',
    tertiaryWholesalerCode: '10863223',
    secondaryName: '二次店Ａ',
    tertiaryRepName: '佐藤 花子',
  },
  // 現行 A-FRAME の実データから写した商流（三次店担当者は架空の社員の氏名を割り当てたもの）
  ...AFRAME_TRADE_ROUTES,
];

/** 二次店を持たない商流の、候補の表示 */
const NO_SECONDARY_LABEL = '（二次店なし）';

/**
 * 一次店・三次店に当たる商流の候補（商流マスタの商流。商流販売店＝一次店・三次店・販売店の組 のことではない）。
 * ・候補は、一次店・三次店が一致する商流を、二次店ごとに 1 つにまとめたもの。名称は二次店の名称（二次店の無い商流は「（二次店なし）」）
 * ・同じ二次店で商流が複数あるとき（四次店・五次店が違うとき）は、直送店商流内部コードが最も小さい商流を使う（Q-24）
 * ・候補が 1 つに決まるときは自動で設定し、2 つ以上あるときだけ利用者が選ぶ
 * ・モックでは、登録の無い組合せは「（二次店なし）」の 1 件が決まるものとする
 */
export const tradeRouteCandidates = (
  primaryWholesalerCode: string,
  tertiaryWholesalerCode: string
): CodeName[] => {
  if (!primaryWholesalerCode || !tertiaryWholesalerCode) return [];
  const listed = TRADE_ROUTES.filter(
    (r) =>
      r.primaryWholesalerCode === primaryWholesalerCode &&
      r.tertiaryWholesalerCode === tertiaryWholesalerCode
  );
  if (listed.length === 0)
    return [
      {
        code: `TR-${primaryWholesalerCode}-${tertiaryWholesalerCode}`,
        name: NO_SECONDARY_LABEL,
      },
    ];
  // 二次店ごとに、直送店商流内部コードが最も小さい商流を 1 つ選ぶ
  const bySecondary = new Map<string, string>();
  listed.forEach((r) => {
    const label = r.secondaryName || NO_SECONDARY_LABEL;
    const current = bySecondary.get(label);
    if (current === undefined || r.code < current)
      bySecondary.set(label, r.code);
  });
  return [...bySecondary.entries()]
    .map(([name, code]) => ({ code, name }))
    .sort((a, b) => a.code.localeCompare(b.code));
};

// 組織マスタの項目（value で親をたどる）を、コード・名称と親のコードにする
const orgOptionsOf = (
  level: OrgLevel,
  parentLevel?: OrgLevel
): (CodeName & { parentCode: string })[] =>
  ORG_ITEMS[level].map((item) => ({
    code: item.code,
    name: item.name,
    parentCode: parentLevel
      ? (ORG_ITEMS[parentLevel].find((p) => p.value === item.parent)?.code ??
        '')
      : '',
  }));

/** 事業場 */
export const OFFICE_OPTIONS = orgOptionsOf('office');
/** 部署（採算組織の第5階層。計画単位のキー。parentCode＝事業場） */
export const DEPARTMENT_OPTIONS = orgOptionsOf('department', 'office');
/** 末端組織（parentCode＝部署） */
export const TERMINAL_ORG_OPTIONS = orgOptionsOf('terminalOrg', 'department');
/** 営業担当（parentCode＝末端組織。右ペインの候補は salesRepOptionsOf で部署・事業場で絞る） */
export const SALES_REP_OPTIONS = orgOptionsOf('salesRep', 'terminalOrg');

// 子のコード → 親のコード（末端組織 → 部署、部署 → 事業場、営業担当 → 末端組織。一覧の行ごとに引くため Map にする）
const parentMapOf = (options: (CodeName & { parentCode: string })[]) =>
  new Map(options.map((o) => [o.code, o.parentCode]));
const DEPARTMENT_OF_TERMINAL_ORG = parentMapOf(TERMINAL_ORG_OPTIONS);
const OFFICE_OF_DEPARTMENT = parentMapOf(DEPARTMENT_OPTIONS);
const TERMINAL_ORG_OF_SALES_REP = parentMapOf(SALES_REP_OPTIONS);

/** 末端組織（第 6 階層）の上の部署（第 5 階層）。採算組織マスタの階層をたどる（見つからなければ空） */
export const departmentCodeOfTerminalOrg = (terminalOrgCode: string): string =>
  DEPARTMENT_OF_TERMINAL_ORG.get(terminalOrgCode) ?? '';

/** 部署（第 5 階層）の上の事業場（第 4 階層。見つからなければ空） */
export const officeCodeOfDepartment = (departmentCode: string): string =>
  OFFICE_OF_DEPARTMENT.get(departmentCode) ?? '';

/** 末端組織（第 6 階層）の上の事業場（第 4 階層。見つからなければ空） */
export const officeCodeOfTerminalOrg = (terminalOrgCode: string): string =>
  officeCodeOfDepartment(departmentCodeOfTerminalOrg(terminalOrgCode));

/** 営業担当（社員）が所属する末端組織・部署・事業場（見つからなければ空） */
export const salesRepOrgOf = (
  salesRepCode: string
): { terminalOrgCode: string; departmentCode: string; officeCode: string } => {
  const terminalOrgCode = TERMINAL_ORG_OF_SALES_REP.get(salesRepCode) ?? '';
  const departmentCode = departmentCodeOfTerminalOrg(terminalOrgCode);
  return {
    terminalOrgCode,
    departmentCode,
    officeCode: officeCodeOfDepartment(departmentCode),
  };
};

/**
 * 登録・編集ペインの営業担当の候補：選んだ部署（部署が未選択なら事業場、どちらも未選択なら全件）の配下の組織に所属する社員。
 * 末端組織では絞らない（営業担当は計画単位〔キーは部署〕でそろえるため）
 */
export const salesRepOptionsOf = (
  officeCode: string,
  departmentCode: string
): CodeName[] =>
  SALES_REP_OPTIONS.filter((o) => {
    const org = salesRepOrgOf(o.code);
    if (departmentCode) return org.departmentCode === departmentCode;
    if (officeCode) return org.officeCode === officeCode;
    return true;
  }).map(({ code, name }) => ({ code, name }));

/** 検索条件の組織項目の値（組織マスタの value）を、その階層のコードにする */
export const orgCodesOf = (level: OrgLevel, values: string[]): string[] =>
  values
    .map((value) => ORG_ITEMS[level].find((o) => o.value === value)?.code)
    .filter((code): code is string => code !== undefined);

/** 候補から名称を引く（無ければ空） */
export const nameOf = (options: CodeName[], code: string): string =>
  options.find((o) => o.code === code)?.name ?? '';

/** 親のコードを引く（無ければ空） */
export const parentCodeOf = (
  options: (CodeName & { parentCode: string })[],
  code: string
): string => options.find((o) => o.code === code)?.parentCode ?? '';
