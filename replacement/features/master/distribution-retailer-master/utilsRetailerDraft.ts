// 商流販売店関連マスタ：登録・編集ペインの入力値と連動の判定（React に依存しない）。
// ・計画単位を判定できるだけの入力がそろったか（チャネルは要らない）、入力値が自販機か（チャネルから判定）
// ・チャネルの正（プライベートコード変換マスタ）、営業担当の初期値と連動（計画単位でそろえる。部署で候補を絞る）
// ・未来開始の商流販売店の計画開始月の変更の可否
// ・登録・編集ペインの初期値、入力の連動（applyDraftChange。組織の連動を含む）
//   （2026-11-29 の統合で utils.ts の行数を上限に収めるため utils.ts から移した。中身は変えていない。
//   2026-11-30 に商流販売店代表〔代表フラグ〕の初期値と入れ直しを消した。Q-03）
// 入力チェック（validateRetailerDraft）は utils.ts。utils.ts の中身は読まない（import を循環させない）

import type {
  DistributionRetailer,
  MasterState,
  RetailerDraft,
} from './distributionRetailer.types';
import { ENTITY_LABEL, OPERATION_MONTH } from './constants';
import {
  DEPARTMENT_OPTIONS,
  TERMINAL_ORG_OPTIONS,
  departmentCodeOfTerminalOrg,
  isOperatorRetailer,
  isOtherRetailer,
  officeCodeOfTerminalOrg,
  parentCodeOf,
  salesRepOptionsOf,
  salesRepOrgOf,
  tradeRouteCandidates,
} from './masterOptions';
import { INDEFINITE_END_MONTH } from './utilsMonthRanges';
import {
  findPlanUnitByKey,
  isVendingChannel,
  membersOfPlanUnit,
  planUnitKeyOf,
  planUnitOfRetailer,
  salesRepOfPlanUnit,
} from './utilsPlanUnit';

/** 販売店のチャネル（プライベートコード変換マスタ。登録されていなければ空） */
export const privateCodeChannelOf = (
  state: Pick<MasterState, 'privateCodeChannels'>,
  retailerCode: string
): string => state.privateCodeChannels[retailerCode] ?? '';

// 営業担当の連動（next を直す。修正仕様 B の B8・B9）
export const applySalesRepChange = (
  next: RetailerDraft,
  before: RetailerDraft,
  patch: Partial<RetailerDraft>,
  state: Pick<MasterState, 'retailers' | 'planUnits'>,
  original: DistributionRetailer | undefined
): void => {
  if (patch.salesRepCode !== undefined) {
    // 営業担当を先に選んだら、その社員の所属から空の組織を入れる（入れた後の連動は事業場 → 部署 → 末端組織と同じ）
    const org = salesRepOrgOf(patch.salesRepCode);
    if (!next.officeCode) next.officeCode = org.officeCode;
    if (!next.departmentCode && org.officeCode === next.officeCode)
      next.departmentCode = org.departmentCode;
    if (!next.terminalOrgCode && org.departmentCode === next.departmentCode)
      next.terminalOrgCode = org.terminalOrgCode;
    return;
  }
  // 利用者が営業担当を触っていなければ（空か、変える前の入力の初期値のまま）、計画単位の営業担当（無ければ初期値）を入れ直す
  if (
    before.salesRepCode === '' ||
    before.salesRepCode === salesRepDefaultOf(state, before, original)
  ) {
    next.salesRepCode = salesRepDefaultOf(state, next, original);
    return;
  }
  // 事業場・部署を変えて、選んでいた営業担当が候補から外れたら消す
  const isOrgChanged =
    patch.officeCode !== undefined ||
    patch.departmentCode !== undefined ||
    patch.terminalOrgCode !== undefined;
  if (
    isOrgChanged &&
    next.salesRepCode &&
    !salesRepOptionsOf(next.officeCode, next.departmentCode).some(
      (o) => o.code === next.salesRepCode
    )
  )
    next.salesRepCode = '';
};

/**
 * 入力値が自販機か（チャネルの 手売り／自販機 の区分で判定する）
 */
export const isVendingDraft = (
  draft: Pick<RetailerDraft, 'channelCode'>
): boolean => isVendingChannel(draft.channelCode);

/**
 * 計画単位を判定できるだけの入力がそろったか（「登録したときに起きること」「更新したときに起きること」を出せるか）。
 * 手売りは販売店・部署（その他販売店は三次店も）が要る。チャネルは要らない（計画単位のキーではないため）。
 * チャネルが自販機なら、部署が無くても判定する（対象外）。
 * チャネルが空のとき、販売店がオペレータでなければ手売りとして判定し、オペレータなら判定しない
 */
export const canJudgePlanUnit = (draft: RetailerDraft): boolean => {
  if (!draft.retailerCode) return false;
  if (isVendingChannel(draft.channelCode)) return true;
  if (!draft.channelCode && isOperatorRetailer(draft.retailerCode))
    return false;
  if (!draft.departmentCode) return false;
  return !isOtherRetailer(draft.retailerCode) || !!draft.tertiaryWholesalerCode;
};

/**
 * 営業担当の初期値（修正仕様 B の B9）。
 * ・登録で既存の計画単位に入る：その計画単位の営業担当（一覧の並び順〔販売店コード・三次店コード・一次店コードの昇順〕で
 *   最初の商流販売店の営業担当）
 * ・編集で計画単位が変わらない・新しい計画単位へ移る：保存済みの値。既存の計画単位へ移る：移動先の計画単位の営業担当
 * ・登録で新しい計画単位・自販機・計画単位を判定できないとき：空（編集は保存済みの値）
 */
export const salesRepDefaultOf = (
  state: Pick<MasterState, 'retailers' | 'planUnits'>,
  draft: RetailerDraft,
  original: DistributionRetailer | undefined
): string => {
  const fallback = original?.salesRepCode ?? '';
  if (isVendingDraft(draft) || !canJudgePlanUnit(draft)) return fallback;
  const targetUnit = findPlanUnitByKey(state.planUnits, planUnitKeyOf(draft));
  if (!targetUnit) return fallback;
  if (original && planUnitOfRetailer(state.planUnits, original) === targetUnit)
    return fallback;
  return (
    salesRepOfPlanUnit(
      membersOfPlanUnit(state.retailers, targetUnit).filter(
        (r) => r.id !== original?.id
      )
    ) || fallback
  );
};

// 登録で既存の計画単位に入るとき、営業担当がその計画単位の営業担当と違えばエラーの文（MSG-E-003 の言い方。無ければ空）
export const planUnitSalesRepError = (
  state: Pick<MasterState, 'retailers' | 'planUnits'>,
  draft: RetailerDraft
): string => {
  if (!draft.salesRepCode || !canJudgePlanUnit(draft)) return '';
  const unit = findPlanUnitByKey(state.planUnits, planUnitKeyOf(draft));
  const unitSalesRep = unit
    ? salesRepOfPlanUnit(membersOfPlanUnit(state.retailers, unit))
    : '';
  return unitSalesRep && unitSalesRep !== draft.salesRepCode
    ? '同じ計画単位の商流販売店と営業担当が違うため、登録できません。'
    : '';
};

/** 編集で計画開始月を変えられるか（保存済みの計画開始月が操作時点の年月より後＝未来開始の商流販売店だけ） */
export const isPlanStartEditable = (
  retailer: Pick<DistributionRetailer, 'planStartMonth'>
): boolean => retailer.planStartMonth > OPERATION_MONTH;

// 計画開始月が操作時点の年月以前の商流販売店の、計画開始月を変えられない理由（MSG-E-003 の言い方）
export const planStartLockedMessage = (operation: string): string =>
  `計画開始月が操作時点の年月以前の${ENTITY_LABEL}のため、${operation}できません。`;

/** 登録ペインの初期値（計画終了月は 4000/12、追加口請求は無、センターフィは対象外、重点顧客は通常） */
export const emptyRetailerDraft = (): RetailerDraft => ({
  retailerCode: '',
  channelCode: '',
  tertiaryWholesalerCode: '',
  primaryWholesalerCode: '',
  tradeRouteCode: '',
  officeCode: '',
  departmentCode: '',
  terminalOrgCode: '',
  salesRepCode: '',
  branchNumberCode: '',
  hasAdditionalBilling: false,
  isCenterFeeTarget: false,
  isKeyCustomer: false,
  beverageBusiness: '',
  planStartMonth: '',
  planEndMonth: INDEFINITE_END_MONTH,
  newTradeSystem: '',
});

/**
 * 編集ペインの初期値（対象の商流販売店の値）。
 * 事業場・部署は、保存済みの末端組織から採算組織マスタの階層をたどって入れる（組織マスタに無いときは保存済みの値）。
 * チャネルは、state を渡せばプライベートコード変換マスタの値（変換マスタが正。商流販売店マスタの列は写し）を入れ、
 * 変換マスタに無い販売店・state を渡さないときは商流販売店マスタの値
 */
export const draftFromRetailer = (
  retailer: DistributionRetailer,
  state?: Pick<MasterState, 'privateCodeChannels'>
): RetailerDraft => ({
  retailerCode: retailer.retailerCode,
  channelCode:
    (state && privateCodeChannelOf(state, retailer.retailerCode)) ||
    retailer.channelCode,
  tertiaryWholesalerCode: retailer.tertiaryWholesalerCode,
  primaryWholesalerCode: retailer.primaryWholesalerCode,
  tradeRouteCode: retailer.tradeRouteCode,
  officeCode:
    officeCodeOfTerminalOrg(retailer.terminalOrgCode) || retailer.officeCode,
  departmentCode:
    departmentCodeOfTerminalOrg(retailer.terminalOrgCode) ||
    retailer.departmentCode,
  terminalOrgCode: retailer.terminalOrgCode,
  salesRepCode: retailer.salesRepCode,
  branchNumberCode: retailer.branchNumberCode,
  hasAdditionalBilling: retailer.hasAdditionalBilling,
  isCenterFeeTarget: retailer.isCenterFeeTarget,
  isKeyCustomer: retailer.isKeyCustomer,
  beverageBusiness: retailer.beverageBusiness,
  planStartMonth: retailer.planStartMonth,
  planEndMonth: retailer.planEndMonth,
  newTradeSystem: '',
});

/** 入力値が同じか（未保存の入力の判定） */
export const isSameDraft = (a: RetailerDraft, b: RetailerDraft): boolean =>
  (Object.keys(a) as (keyof RetailerDraft)[]).every((key) => a[key] === b[key]);

// 親を選んだときの子の候補（親が未選択なら全件）
const childrenOf = <T extends { parentCode: string }>(
  options: T[],
  parentCode: string
): T[] =>
  parentCode ? options.filter((o) => o.parentCode === parentCode) : options;

/** 事業場を選んだときの部署の候補 */
export const departmentOptionsOf = (officeCode: string) =>
  childrenOf(DEPARTMENT_OPTIONS, officeCode);

/** 部署を選んだときの末端組織の候補 */
export const terminalOrgOptionsOf = (departmentCode: string) =>
  childrenOf(TERMINAL_ORG_OPTIONS, departmentCode);

/**
 * 登録・編集ペインの入力を変えたときの連動を当てた入力値を返す。
 * ・販売店：プライベートコード変換マスタのチャネルを自動で設定する（登録されていない販売店は空にして選ばせる）
 * ・一次店・三次店：二次店の候補が 1 件なら自動で決め、2 件以上なら選び直す
 * ・事業場 → 部署 → 末端組織：上を変えたら配下でなくなった下を消し、下を選んだら上を自動で設定する。
 *   候補が 1 件になった下の項目は自動で選ぶ
 * ・営業担当：先に選んだら、その社員の所属から空の事業場・部署・末端組織を入れる。事業場・部署を変えて候補から外れたら消す。
 *   利用者が営業担当を触っていなければ（いまの値が、変える前の入力の初期値のままなら）、計画単位の営業担当を入れ直す
 * ・自販機：手売りだけの項目（枝番・追加口請求有無・センターフィ対象・取引制度区分）を初期値に戻す
 */
export const applyDraftChange = (
  draft: RetailerDraft,
  patch: Partial<RetailerDraft>,
  state: Pick<MasterState, 'retailers' | 'planUnits' | 'privateCodeChannels'>,
  original: DistributionRetailer | undefined
): RetailerDraft => {
  const next: RetailerDraft = { ...draft, ...patch };

  if (patch.retailerCode !== undefined)
    next.channelCode = privateCodeChannelOf(state, patch.retailerCode);

  if (
    patch.primaryWholesalerCode !== undefined ||
    patch.tertiaryWholesalerCode !== undefined
  ) {
    const routes = tradeRouteCandidates(
      next.primaryWholesalerCode,
      next.tertiaryWholesalerCode
    );
    next.tradeRouteCode = routes.length === 1 ? routes[0].code : '';
  }

  applyOrgCascade(next, patch);
  applySalesRepChange(next, draft, patch, state, original);

  if (isVendingDraft(next)) {
    next.branchNumberCode = '';
    next.hasAdditionalBilling = false;
    next.isCenterFeeTarget = false;
    next.newTradeSystem = '';
  }
  return next;
};

// 事業場 → 部署 → 末端組織の連動（next を直す）
const applyOrgCascade = (
  next: RetailerDraft,
  patch: Partial<RetailerDraft>
): void => {
  if (patch.terminalOrgCode) {
    next.departmentCode = parentCodeOf(
      TERMINAL_ORG_OPTIONS,
      patch.terminalOrgCode
    );
    next.officeCode = parentCodeOf(DEPARTMENT_OPTIONS, next.departmentCode);
  } else if (patch.departmentCode) {
    next.officeCode = parentCodeOf(DEPARTMENT_OPTIONS, patch.departmentCode);
  }
  if (patch.officeCode !== undefined || patch.departmentCode !== undefined) {
    // 配下でなくなった部署・末端組織を消し、候補が 1 件なら自動で選ぶ
    const departments = departmentOptionsOf(next.officeCode);
    if (!departments.some((o) => o.code === next.departmentCode))
      next.departmentCode =
        next.officeCode && departments.length === 1 ? departments[0].code : '';
    const terminalOrgs = terminalOrgOptionsOf(next.departmentCode);
    if (!terminalOrgs.some((o) => o.code === next.terminalOrgCode))
      next.terminalOrgCode =
        next.departmentCode && terminalOrgs.length === 1
          ? terminalOrgs[0].code
          : '';
  }
};
