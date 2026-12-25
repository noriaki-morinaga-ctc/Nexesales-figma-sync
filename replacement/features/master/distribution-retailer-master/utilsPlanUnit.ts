// 計画単位の判定（React に依存しない）。商流販売店を保存・削除したときの自動処理は utilsRetailerSave.ts。
// ・計画単位のキー：販売店・部署・枝番。販売店が「その他販売店」のときだけ三次店企業も入る。
//   部署は、保存した商流販売店では末端組織の上の階層（保存のときに求めて入れる）、入力中は選んだ部署。
//   自販機（チャネルの 手売り／自販機 の区分が自販機）は計画単位を持たない
// ・計画単位コードはキーに 1 つ。構成する商流販売店が 0 件になった計画単位は論理削除し、判定・画面・候補に出さない。
//   同じキーで登録し直したら新しい計画単位として採番する（論理削除した計画単位のコードは使い回さない）
// ・計画単位の営業担当は、一覧の並び順（販売店コード・三次店コード・一次店コードの昇順）で最初の商流販売店の営業担当

import type {
  DistributionRetailer,
  MonthRange,
  PlanUnit,
  PlanUnitKey,
  RetailerPaneMode,
  SalesType,
  TradeSystemPeriod,
} from './distributionRetailer.types';
import {
  OPERATION_MONTH,
  PLAN_UNIT_CODE_DIGITS,
  PLAN_UNIT_CODE_PREFIX,
} from './constants';
import {
  isOtherRetailer,
  salesTypeOfChannel,
  tertiaryCompanyCodeOf,
} from './masterOptions';
import {
  isMonthInRange,
  spanOfRanges,
  subtractRanges,
} from './utilsMonthRanges';

/** チャネルが自販機か（チャネルごとの 手売り／自販機 の区分で判定する。区分はチャネルマスタの属性の想定） */
export const isVendingChannel = (channelCode: string): boolean =>
  salesTypeOfChannel(channelCode) === 'vending';

/** 手売り／自販機 */
export const salesTypeOf = (channelCode: string): SalesType =>
  isVendingChannel(channelCode) ? 'vending' : 'direct';

/** 計画単位のキーの判定に使う項目 */
type PlanUnitSource = Pick<
  DistributionRetailer,
  | 'retailerCode'
  | 'tertiaryWholesalerCode'
  | 'channelCode'
  | 'departmentCode'
  | 'branchNumberCode'
>;

/** 計画単位のキー（自販機は計画単位を持たないので null） */
export const planUnitKeyOf = (source: PlanUnitSource): PlanUnitKey | null => {
  if (isVendingChannel(source.channelCode)) return null;
  return {
    retailerCode: source.retailerCode,
    // 三次店企業は、販売店が「その他販売店」のときだけキーに入る
    tertiaryCompanyCode: isOtherRetailer(source.retailerCode)
      ? tertiaryCompanyCodeOf(source.tertiaryWholesalerCode)
      : '',
    departmentCode: source.departmentCode,
    branchNumberCode: source.branchNumberCode,
  };
};

/** 2 つのキーが同じ計画単位を指すか */
export const isSamePlanUnitKey = (a: PlanUnitKey, b: PlanUnitKey): boolean =>
  a.retailerCode === b.retailerCode &&
  a.tertiaryCompanyCode === b.tertiaryCompanyCode &&
  a.departmentCode === b.departmentCode &&
  a.branchNumberCode === b.branchNumberCode;

/** 論理削除していない計画単位（画面・候補・判定に出す計画単位） */
export const activePlanUnitsOf = (planUnits: PlanUnit[]): PlanUnit[] =>
  planUnits.filter((unit) => !unit.isDeleted);

/** キーに当たる計画単位（論理削除した計画単位は探さない。無ければ undefined） */
export const findPlanUnitByKey = (
  planUnits: PlanUnit[],
  key: PlanUnitKey | null
): PlanUnit | undefined =>
  key
    ? activePlanUnitsOf(planUnits).find((unit) => isSamePlanUnitKey(unit, key))
    : undefined;

/** 商流販売店が入っている計画単位（自販機は undefined） */
export const planUnitOfRetailer = (
  planUnits: PlanUnit[],
  retailer: PlanUnitSource
): PlanUnit | undefined =>
  findPlanUnitByKey(planUnits, planUnitKeyOf(retailer));

/**
 * 計画単位を構成する商流販売店。
 * 論理削除した計画単位は 0 件（同じキーで作り直した新しい計画単位の商流販売店を数えないため）
 */
export const membersOfPlanUnit = (
  retailers: DistributionRetailer[],
  planUnit: PlanUnitKey & { isDeleted?: boolean }
): DistributionRetailer[] =>
  planUnit.isDeleted
    ? []
    : retailers.filter((retailer) => {
        const key = planUnitKeyOf(retailer);
        return key !== null && isSamePlanUnitKey(key, planUnit);
      });

/**
 * 計画単位の営業担当（計画単位を構成する商流販売店でそろえる）。
 * 一覧の並び順（販売店コード・三次店コード・一次店コードの昇順）で最初の商流販売店の営業担当。0 件なら空
 */
export const salesRepOfPlanUnit = (members: DistributionRetailer[]): string => {
  const [first] = [...members].sort(
    (a, b) =>
      a.retailerCode.localeCompare(b.retailerCode) ||
      a.tertiaryWholesalerCode.localeCompare(b.tertiaryWholesalerCode) ||
      a.primaryWholesalerCode.localeCompare(b.primaryWholesalerCode)
  );
  return first?.salesRepCode ?? '';
};

/** 商流販売店の計画期間 */
export const planPeriodOf = (
  retailer: Pick<DistributionRetailer, 'planStartMonth' | 'planEndMonth'>
): MonthRange => ({
  startMonth: retailer.planStartMonth,
  endMonth: retailer.planEndMonth,
});

/**
 * 計画終了済みか（計画終了月が操作時点の年月より前。例：操作時点 2026/11 なら 2026/10 以前）。
 * 計画単位ビューの商品分類の非活性（T-063）と、編集で新しい計画単位に移すときの期間の判定で同じ関数を使う（調整メモ §2・B-07）
 */
export const isPlanEnded = (
  member: Pick<DistributionRetailer, 'planEndMonth'>,
  operationMonth: string
): boolean => member.planEndMonth < operationMonth;

/** 計画単位の計画期間（構成する商流販売店の、いちばん早い計画開始月〜いちばん遅い計画終了月。0 件なら null） */
export const planUnitRangeOf = (
  members: Pick<DistributionRetailer, 'planStartMonth' | 'planEndMonth'>[]
): MonthRange | null => spanOfRanges(members.map(planPeriodOf));

/** 取引制度区分の期間を適用開始月の順に並べる */
export const sortPeriods = <T extends MonthRange>(periods: T[]): T[] =>
  [...periods].sort((a, b) => (a.startMonth < b.startMonth ? -1 : 1));

/** その月の取引制度区分の期間（設定が無ければ undefined） */
export const tradeSystemPeriodAt = (
  periods: TradeSystemPeriod[],
  month: string
): TradeSystemPeriod | undefined =>
  periods.find((period) => isMonthInRange(month, period));

/** 計画期間の中で、取引制度区分が未設定の期間 */
export const unsetRangesOf = (
  range: MonthRange | null,
  periods: MonthRange[]
): MonthRange[] => (range ? subtractRanges([range], periods) : []);

/** 次に採番する計画単位コード（例：P00012。論理削除した計画単位も数え、コードを使い回さない） */
export const nextPlanUnitCode = (planUnits: PlanUnit[]): string => {
  const max = planUnits.reduce((current, unit) => {
    const n = Number(unit.code.slice(PLAN_UNIT_CODE_PREFIX.length));
    return Number.isFinite(n) && n > current ? n : current;
  }, 0);
  return `${PLAN_UNIT_CODE_PREFIX}${String(max + 1).padStart(PLAN_UNIT_CODE_DIGITS, '0')}`;
};

/**
 * 新しい計画単位に登録する取引制度区分の期間。
 * 登録は計画開始月〜計画終了月。編集（計画単位の移動）は操作時点の年月〜計画終了月
 * （計画開始月が先の月ならその月から）。期間が取れないときは null
 */
export const newPlanUnitPeriodRange = (
  mode: RetailerPaneMode,
  retailer: Pick<DistributionRetailer, 'planStartMonth' | 'planEndMonth'>
): MonthRange | null => {
  if (!retailer.planStartMonth || !retailer.planEndMonth) return null;
  // 編集で、計画終了済みの商流販売店を移すときは、登録する期間が取れない
  if (mode === 'update' && isPlanEnded(retailer, OPERATION_MONTH)) return null;
  const startMonth =
    mode === 'update' && retailer.planStartMonth < OPERATION_MONTH
      ? OPERATION_MONTH
      : retailer.planStartMonth;
  return startMonth <= retailer.planEndMonth
    ? { startMonth, endMonth: retailer.planEndMonth }
    : null;
};
