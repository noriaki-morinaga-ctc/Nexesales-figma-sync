// 商流販売店を保存・削除したときの自動処理（React に依存しない）。計画単位の判定そのものは utilsPlanUnit.ts。
// ・登録：既存の計画単位に当たれば取引制度区分を引き継ぎ、無ければ計画単位を作る（計画開始月〜計画終了月で登録）。
//   新しい計画単位は、商品分類をすべてこの商流販売店の担当にした状態で始める（Q-26）
// ・編集で部署・枝番を変える＝計画単位の移動：その商流販売店の商品分類は外れる。移動先が無ければ計画単位を作る
//   （操作時点の年月〜計画終了月で登録。過去の月に設定を作らないため）
// ・構成する商流販売店が 0 件になった計画単位（移動元・削除）は論理削除する（取引制度区分の期間は消さない。Q-14）
// ・計画単位の計画期間が変わったら、取引制度区分の期間を合わせる（utilsTradeSystemAlign.ts）
// ・チャネルの正はプライベートコード変換マスタ（販売店ごと）。登録で変換マスタに無い販売店は行を作り、
//   編集でチャネルを変えたら変換マスタを更新して、同じ販売店のすべての商流販売店のチャネルの列に写す（Q-10）
// ・組織は末端組織（第 6 階層）だけを保存する。事業場・部署は末端組織から求めて入れ直す（Q-12）
// ・営業担当は計画単位でそろえる。編集で営業担当を変える・計画単位を移ると、同じ計画単位のほかの商流販売店の営業担当も変える
//   （Q-07。営業担当を変えずに更新したときは変えない。調整メモ 7-1）

import type {
  DistributionRetailer,
  MasterState,
  MonthRange,
  PlanUnit,
  ProductClassOwnersByPlanUnit,
  RetailerDraft,
  RetailerPaneMode,
  SaveImpact,
  SaveSimulation,
  TradeSystemAlignment,
} from './distributionRetailer.types';
import { OPERATION_MONTH, PRODUCT_CLASS_OPTIONS } from './constants';
import {
  departmentCodeOfTerminalOrg,
  officeCodeOfTerminalOrg,
} from './masterOptions';
import {
  INDEFINITE_END_MONTH,
  clipRanges,
  subtractRanges,
} from './utilsMonthRanges';
import {
  findPlanUnitByKey,
  isVendingChannel,
  membersOfPlanUnit,
  newPlanUnitPeriodRange,
  nextPlanUnitCode,
  planUnitKeyOf,
  planUnitOfRetailer,
  planUnitRangeOf,
  salesRepOfPlanUnit,
  sortPeriods,
  unsetRangesOf,
} from './utilsPlanUnit';
import { releaseOwnerships } from './utilsProductClassOwners';
import { alignPeriodsToRange } from './utilsTradeSystemAlign';

/**
 * 計画単位の取引制度区分の期間を、計画単位の計画期間（構成する商流販売店の期間）の変化に合わせる。
 * 前の計画期間は retailersBefore（保存・削除の前）、後は retailersAfter から求める。
 * 構成する商流販売店が前・後のどちらかで 0 件の計画単位は変えない。変わった計画単位は alignments に足す
 */
const alignTradeSystemsToRange = (
  planUnits: PlanUnit[],
  retailersBefore: DistributionRetailer[],
  retailersAfter: DistributionRetailer[],
  planUnitCodes: string[],
  operationMonth: string,
  alignments: TradeSystemAlignment[]
): PlanUnit[] =>
  planUnits.map((unit) => {
    if (!planUnitCodes.includes(unit.code)) return unit;
    const before = planUnitRangeOf(membersOfPlanUnit(retailersBefore, unit));
    const after = planUnitRangeOf(membersOfPlanUnit(retailersAfter, unit));
    if (!before || !after) return unit;
    const result = alignPeriodsToRange(
      unit.tradeSystemPeriods,
      before,
      after,
      operationMonth
    );
    if (result.changes.length === 0) return unit;
    alignments.push({
      planUnitCode: unit.code,
      before: sortPeriods(unit.tradeSystemPeriods),
      after: result.periods,
      changes: result.changes,
      extendedThresholds: result.extendedThresholds,
    });
    return { ...unit, tradeSystemPeriods: result.periods };
  });

/** 計画単位を論理削除する（構成する商流販売店が 0 件になった計画単位。取引制度区分の期間は消さない） */
const markPlanUnitDeleted = (
  planUnits: PlanUnit[],
  planUnitCode: string
): PlanUnit[] =>
  planUnits.map((unit) =>
    unit.code === planUnitCode ? { ...unit, isDeleted: true } : unit
  );

/** 保存の依頼（登録は新しい ID、編集は対象の ID を渡す） */
export interface SaveRequest {
  mode: RetailerPaneMode;
  id: string;
  draft: RetailerDraft;
  user: string;
  now: string;
}

/**
 * 入力値から保存する商流販売店を作る（編集で変えられない項目〔業務キー・二次店〕は元の値を使う）。
 * チャネルはプライベートコード変換マスタの値（channelCode）を写す。
 * 組織は末端組織だけを保存し、事業場・部署は末端組織から求める（組織マスタに無い末端組織のときは入力した値のまま）
 */
const retailerFromDraft = (
  request: SaveRequest,
  original: DistributionRetailer | undefined,
  channelCode: string
): DistributionRetailer => {
  const { draft, id, user, now } = request;
  const base: DistributionRetailer = original ?? {
    id,
    retailerCode: draft.retailerCode,
    tertiaryWholesalerCode: draft.tertiaryWholesalerCode,
    primaryWholesalerCode: draft.primaryWholesalerCode,
    channelCode,
    tradeRouteCode: draft.tradeRouteCode,
    officeCode: '',
    departmentCode: '',
    terminalOrgCode: '',
    salesRepCode: '',
    branchNumberCode: '',
    hasAdditionalBilling: false,
    isCenterFeeTarget: false,
    isKeyCustomer: false,
    beverageBusiness: 'common',
    planStartMonth: draft.planStartMonth,
    planEndMonth: draft.planEndMonth,
    isInUse: false,
    createdBy: user,
    createdAt: now,
    updatedBy: user,
    updatedAt: now,
  };
  const isVending = isVendingChannel(channelCode);
  // 枝番・追加口請求有無・センターフィ対象は手売りだけの項目（自販機は入力不可）
  return {
    ...base,
    channelCode,
    officeCode:
      officeCodeOfTerminalOrg(draft.terminalOrgCode) || draft.officeCode,
    departmentCode:
      departmentCodeOfTerminalOrg(draft.terminalOrgCode) ||
      draft.departmentCode,
    terminalOrgCode: draft.terminalOrgCode,
    salesRepCode: draft.salesRepCode,
    branchNumberCode: !isVending ? draft.branchNumberCode : '',
    hasAdditionalBilling: !isVending && draft.hasAdditionalBilling,
    isCenterFeeTarget: !isVending && draft.isCenterFeeTarget,
    isKeyCustomer: draft.isKeyCustomer,
    beverageBusiness: draft.beverageBusiness || base.beverageBusiness,
    // 計画開始月は、編集でも未来開始の商流販売店なら変えられる（変えられるかは画面と入力チェックで決める）
    planStartMonth: draft.planStartMonth,
    planEndMonth: draft.planEndMonth,
    updatedBy: user,
    updatedAt: now,
  };
};

/**
 * 保存したときのプライベートコード変換マスタのチャネル。
 * 登録で変換マスタにある販売店は変換マスタのチャネル（画面では入力不可）、それ以外は入力したチャネル。
 * 変換マスタに無い販売店は行を足し、編集でチャネルを変えたら（変換マスタの値と違えば）変換マスタを更新する
 */
const privateCodeChannelOnSave = (
  state: MasterState,
  mode: RetailerPaneMode,
  retailerCode: string,
  draftChannelCode: string
): Pick<SaveImpact, 'channelChange' | 'newPrivateCodeEntry'> & {
  channelCode: string;
  privateCodeChannels: MasterState['privateCodeChannels'];
} => {
  const before = state.privateCodeChannels[retailerCode] ?? '';
  const channelCode = mode === 'create' && before ? before : draftChannelCode;
  const isChanged = channelCode !== '' && channelCode !== before;
  return {
    channelCode,
    privateCodeChannels: isChanged
      ? { ...state.privateCodeChannels, [retailerCode]: channelCode }
      : state.privateCodeChannels,
    newPrivateCodeEntry:
      isChanged && before === '' && retailerCode !== ''
        ? { retailerCode, channelCode }
        : null,
    channelChange:
      isChanged && before !== '' && mode === 'update'
        ? { retailerCode, before, after: channelCode }
        : null,
  };
};

/** 入る計画単位で、この保存によって新しく未設定になる期間（操作時点の年月以降。期間が 1 行も無い計画単位で起きる） */
const newUnsetRangesOf = (
  existingTarget: PlanUnit | undefined,
  targetAfter: PlanUnit | undefined,
  retailersBefore: DistributionRetailer[],
  retailersAfter: DistributionRetailer[]
): MonthRange[] => {
  if (!targetAfter) return [];
  const unsetBefore = existingTarget
    ? unsetRangesOf(
        planUnitRangeOf(membersOfPlanUnit(retailersBefore, existingTarget)),
        existingTarget.tradeSystemPeriods
      )
    : [];
  const unsetAfter = unsetRangesOf(
    planUnitRangeOf(membersOfPlanUnit(retailersAfter, targetAfter)),
    targetAfter.tradeSystemPeriods
  );
  return clipRanges(subtractRanges(unsetAfter, unsetBefore), {
    startMonth: OPERATION_MONTH,
    endMonth: INDEFINITE_END_MONTH,
  });
};

/** 商流販売店を保存したときの、保存後の状態と起きること（ペインの下部の表示にも、実際の保存にも使う） */
export const simulateRetailerSave = (
  state: MasterState,
  request: SaveRequest
): SaveSimulation => {
  const { mode, draft, user, now } = request;
  const original =
    mode === 'update'
      ? state.retailers.find((r) => r.id === request.id)
      : undefined;
  const channel = privateCodeChannelOnSave(
    state,
    mode,
    original?.retailerCode ?? draft.retailerCode,
    draft.channelCode
  );
  const saved = retailerFromDraft(request, original, channel.channelCode);
  const stamp = { updatedBy: user, updatedAt: now };

  // チャネルを変えたら、同じ販売店のすべての商流販売店のチャネルの列に写す（列が変わるものだけ数える）
  let channelChangeCount = 0;
  let retailers = original
    ? state.retailers.map((r) => {
        if (r.id === saved.id) return saved;
        if (
          channel.channelChange &&
          r.retailerCode === saved.retailerCode &&
          r.channelCode !== saved.channelCode
        ) {
          channelChangeCount += 1;
          return { ...r, channelCode: saved.channelCode, ...stamp };
        }
        return r;
      })
    : [...state.retailers, saved];

  let planUnits = state.planUnits;
  let ownersByPlanUnit: ProductClassOwnersByPlanUnit = state.ownersByPlanUnit;
  const sourceUnit = original
    ? planUnitOfRetailer(state.planUnits, original)
    : undefined;
  const targetKey = planUnitKeyOf(saved);
  const existingTarget = findPlanUnitByKey(state.planUnits, targetKey);
  const isNewPlanUnit = targetKey !== null && !existingTarget;
  const targetPlanUnitCode = targetKey
    ? (existingTarget?.code ?? nextPlanUnitCode(state.planUnits))
    : '';
  const isMoved =
    sourceUnit !== undefined && sourceUnit.code !== targetPlanUnitCode;
  const targetOthersBefore = existingTarget
    ? membersOfPlanUnit(state.retailers, existingTarget).filter(
        (r) => r.id !== saved.id
      )
    : [];

  // 営業担当：編集で、営業担当を変えたとき（保存済みの値と違うとき）と、計画単位を移るときだけ、
  // 保存の後に同じ計画単位になるほかの商流販売店の営業担当を、この商流販売店の営業担当にそろえる。
  // 営業担当を変えずにほかの項目だけを更新したときは、まちまちの計画単位でもそろえない（調整メモ 7-1）
  const isSalesRepAligned =
    original !== undefined &&
    (saved.salesRepCode !== original.salesRepCode ||
      sourceUnit?.code !== targetPlanUnitCode);
  const salesRepTargets =
    mode === 'update' && targetKey && saved.salesRepCode && isSalesRepAligned
      ? membersOfPlanUnit(retailers, targetKey).filter(
          (r) => r.id !== saved.id && r.salesRepCode !== saved.salesRepCode
        )
      : [];
  if (salesRepTargets.length > 0) {
    const ids = salesRepTargets.map((r) => r.id);
    retailers = retailers.map((r) =>
      ids.includes(r.id)
        ? { ...r, salesRepCode: saved.salesRepCode, ...stamp }
        : r
    );
  }

  // 新しい計画単位：計画単位を作り、選んだ取引制度区分を登録する。商品分類はすべてこの商流販売店の担当にする
  const createdPeriodRange = isNewPlanUnit
    ? newPlanUnitPeriodRange(mode, saved)
    : null;
  if (targetKey && isNewPlanUnit) {
    planUnits = [
      ...planUnits,
      {
        code: targetPlanUnitCode,
        ...targetKey,
        tradeSystemPeriods:
          createdPeriodRange && draft.newTradeSystem
            ? [
                {
                  ...createdPeriodRange,
                  tradeSystem: draft.newTradeSystem,
                  threshold: '',
                },
              ]
            : [],
        isDeleted: false,
      },
    ];
    ownersByPlanUnit = {
      ...ownersByPlanUnit,
      [targetPlanUnitCode]: Object.fromEntries(
        PRODUCT_CLASS_OPTIONS.map((o) => [o.code, saved.id])
      ),
    };
  }

  // 計画単位の移動：この商流販売店の商品分類は外れる（移動先で付け直す）
  let releasedProductClassCodes: string[] = [];
  if (isMoved && sourceUnit) {
    const released = releaseOwnerships(
      ownersByPlanUnit[sourceUnit.code] ?? {},
      saved.id
    );
    releasedProductClassCodes = PRODUCT_CLASS_OPTIONS.map((o) => o.code).filter(
      (code) => released.releasedCodes.includes(code)
    );
    ownersByPlanUnit = {
      ...ownersByPlanUnit,
      [sourceUnit.code]: released.owners,
    };
  }

  // 移動元・入る既存の計画単位の取引制度区分を、計画単位の計画期間に合わせる（延ばす・短くする・縮める）
  const alignments: TradeSystemAlignment[] = [];
  const fitTargets = [
    isMoved && sourceUnit ? sourceUnit.code : '',
    existingTarget ? existingTarget.code : '',
  ].filter((code) => code !== '');
  planUnits = alignTradeSystemsToRange(
    planUnits,
    state.retailers,
    retailers,
    fitTargets,
    OPERATION_MONTH,
    alignments
  );

  // 移動元の構成する商流販売店が 0 件になったら、移動元の計画単位を論理削除する
  const deletedPlanUnitCode =
    isMoved &&
    sourceUnit &&
    membersOfPlanUnit(retailers, sourceUnit).length === 0
      ? sourceUnit.code
      : '';
  if (deletedPlanUnitCode)
    planUnits = markPlanUnitDeleted(planUnits, deletedPlanUnitCode);

  const newUnsetRanges = newUnsetRangesOf(
    existingTarget,
    planUnits.find((u) => u.code === targetPlanUnitCode),
    state.retailers,
    retailers
  );

  return {
    nextState: {
      retailers,
      planUnits,
      ownersByPlanUnit,
      privateCodeChannels: channel.privateCodeChannels,
    },
    impact: {
      hasPlanUnit: targetKey !== null,
      targetPlanUnitCode,
      isNewPlanUnit,
      targetMemberCount: targetOthersBefore.length,
      inheritedPeriods: existingTarget
        ? sortPeriods(existingTarget.tradeSystemPeriods)
        : [],
      isPlanPeriodEntered:
        saved.planStartMonth !== '' && saved.planEndMonth !== '',
      createdPeriodRange,
      isMoved,
      sourcePlanUnitCode: isMoved && sourceUnit ? sourceUnit.code : '',
      releasedProductClassCodes,
      // 同じ計画単位で 1 つの商品分類を担当するのは 1 件までなので、外れた商品分類は移動元で担当が決まっていない状態になる
      sourceUnownedProductClassCodes: deletedPlanUnitCode
        ? []
        : releasedProductClassCodes,
      deletedPlanUnitCode,
      alignments,
      // 新しい計画単位は、選んだ取引制度区分を計画期間で登録するので、未設定の期間は出さない
      // （取引制度区分を選ぶ前に、採番していない計画単位コードで未設定の期間を知らせてしまうため）
      unsetTradeSystems:
        newUnsetRanges.length > 0 && !isNewPlanUnit
          ? [{ planUnitCode: targetPlanUnitCode, ranges: newUnsetRanges }]
          : [],
      channelChangeCount,
      channelChange: channel.channelChange,
      newPrivateCodeEntry: channel.newPrivateCodeEntry,
      planUnitSalesRepCode: salesRepOfPlanUnit(targetOthersBefore),
      salesRepChange:
        salesRepTargets.length > 0
          ? {
              planUnitCode: targetPlanUnitCode,
              count: salesRepTargets.length,
              salesRepCode: saved.salesRepCode,
            }
          : null,
    },
  };
};

/** 削除の計算結果（削除後の状態と、起きること） */
export interface DeleteSimulation {
  nextState: MasterState;
  /** 計画期間に合わせて取引制度区分の期間を変えた計画単位（削除で計画期間が縮むとき） */
  alignments: TradeSystemAlignment[];
  /** この削除で構成する商流販売店が 0 件になり、論理削除する計画単位のコード（無ければ空） */
  deletedPlanUnitCode: string;
}

/** 商流販売店を削除したときの、削除後の状態と、期間を合わせる取引制度区分・論理削除する計画単位 */
export const simulateRetailerDelete = (
  state: MasterState,
  retailerId: string
): DeleteSimulation => {
  const empty = { alignments: [], deletedPlanUnitCode: '' };
  const target = state.retailers.find((r) => r.id === retailerId);
  if (!target) return { nextState: state, ...empty };
  const unit = planUnitOfRetailer(state.planUnits, target);
  const retailers = state.retailers.filter((r) => r.id !== retailerId);
  if (!unit) return { nextState: { ...state, retailers }, ...empty };
  // 削除した商流販売店が担当していた商品分類は、担当なしになる
  const ownersByPlanUnit = {
    ...state.ownersByPlanUnit,
    [unit.code]: releaseOwnerships(
      state.ownersByPlanUnit[unit.code] ?? {},
      retailerId
    ).owners,
  };
  const alignments: TradeSystemAlignment[] = [];
  let planUnits = alignTradeSystemsToRange(
    state.planUnits,
    state.retailers,
    retailers,
    [unit.code],
    OPERATION_MONTH,
    alignments
  );
  // 構成する商流販売店が 0 件になったら、計画単位を論理削除する
  const isUnitDeleted = membersOfPlanUnit(retailers, unit).length === 0;
  if (isUnitDeleted) planUnits = markPlanUnitDeleted(planUnits, unit.code);
  return {
    nextState: { ...state, retailers, planUnits, ownersByPlanUnit },
    alignments,
    deletedPlanUnitCode: isUnitDeleted ? unit.code : '',
  };
};
