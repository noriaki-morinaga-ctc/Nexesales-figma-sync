// 商流販売店マスタのモックの初期データのうち、現行 A-FRAME の実データから写した行（aframeSample.ts）を、
// 画面のデータ（商流販売店・計画単位・商品分類の担当）にする生成の関数。
// ・実データにある項目（販売店・一次店・三次店・チャネル・組織・営業担当・飲料事業区分・センターフィ対象・計画期間）はそのまま使う
// ・新システムにしかない項目（枝番・計画単位・取引制度区分とその期間・閾値・商品分類の担当・追加口請求・重点顧客・
//   使用中の印・作成／更新）は、固定の乱数の種で作る（毎回同じデータになる）
// ・実データで営業担当・末端組織が空の行は、同じ部署の値で補う（新システムでは必須のため）

import type {
  DistributionRetailer,
  PlanUnit,
  ProductClassOwners,
  ProductClassOwnersByPlanUnit,
  TradeSystemCode,
  TradeSystemPeriod,
} from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import { AFRAME_SAMPLE_ROWS, type AframeSampleRow } from './aframeSample';
import {
  OPERATION_MONTH,
  PLAN_UNIT_CODE_DIGITS,
  PLAN_UNIT_CODE_PREFIX,
  PRODUCT_CLASS_OPTIONS,
} from '@/features/master/distribution-retailer-master/constants';
import {
  OTHER_RETAILER_CODE,
  tradeRouteCandidates,
} from '@/features/master/distribution-retailer-master/masterOptions';
import {
  INDEFINITE_END_MONTH,
  isMonthInRange,
} from '@/features/master/distribution-retailer-master/utilsMonthRanges';
import {
  isSamePlanUnitKey,
  planUnitKeyOf,
  planUnitRangeOf,
} from '@/features/master/distribution-retailer-master/utilsPlanUnit';

/** 乱数の種（変えると生成されるデータが変わる） */
export const GENERATOR_SEED = 20261120;

/** 生成する商流販売店の ID の始まり（業務シナリオの dr-001〜dr-025 と重ねない） */
const FIRST_RETAILER_NUMBER = 101;
/** 生成する計画単位コードの始まり（業務シナリオの P00001〜P00009 と重ねない） */
const FIRST_PLAN_UNIT_NUMBER = 10;

/** 初期データの作成者（業務シナリオの行と同じ） */
const CREATED_BY = '営戦 花子';

/** 世代を分ける月の候補（取引制度区分の変更は、年度の始まり・下期の始まりに多い想定） */
const SECOND_GENERATION_MONTHS = ['2025/04', '2025/10', '2026/04', '2027/04'];
const THIRD_GENERATION_MONTHS: [string, string][] = [
  ['2025/04', '2026/10'],
  ['2025/10', '2027/01'],
];
/** 未設定の期間を作るときの、未設定の範囲（前もって登録した次の世代までの間） */
const UNSET_GAP: [string, string] = ['2026/03', '2026/10'];
/** 実販EDI実績・納価閾値の候補（片側の幅の円。現行の 1 円〔上下 0.5 円ずつ〕は 0.50） */
const THRESHOLD_VALUES = ['0.50', '1.00', '1.50', '2.00'];
/** 一括更新の時期（現行は 3〜4 月と 9〜10 月にまとめて更新が入る） */
const UPDATE_STAMPS = [
  '2025/04/03 19:10',
  '2025/09/30 18:45',
  '2026/04/02 20:05',
  '2026/10/01 19:30',
];

/** 固定の種の乱数（mulberry32） */
const createRandom = (seed: number) => {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = <T>(items: readonly T[]): T =>
    items[Math.floor(next() * items.length)];
  return { next, pick };
};

/** 年月の大小（YYYY/MM の文字列はそのまま比べられる） */
const maxMonth = (a: string, b: string): string => (a > b ? a : b);

/** 実データの 1 行を、新システムの項目を既定の値にした商流販売店にする */
const retailerFromSample = (
  row: AframeSampleRow,
  index: number
): DistributionRetailer => {
  const retailerCode =
    row.kind === 'other' ? OTHER_RETAILER_CODE : row.retailerCode;
  const routes = tradeRouteCandidates(
    row.primaryWholesalerCode,
    row.tertiaryWholesalerCode
  );
  const createdMonth = maxMonth(row.planStartMonth, '2015/04');
  return {
    id: `dr-${String(FIRST_RETAILER_NUMBER + index).padStart(3, '0')}`,
    retailerCode,
    tertiaryWholesalerCode: row.tertiaryWholesalerCode,
    primaryWholesalerCode: row.primaryWholesalerCode,
    channelCode: row.channelCode,
    tradeRouteCode: routes[0]?.code ?? '',
    officeCode: row.officeCode,
    departmentCode: row.departmentCode,
    terminalOrgCode: row.terminalOrgCode,
    salesRepCode: row.salesRepCode,
    branchNumberCode: '',
    hasAdditionalBilling: false,
    isCenterFeeTarget: row.isCenterFeeTarget,
    isKeyCustomer: false,
    beverageBusiness: row.beverageBusiness,
    planStartMonth: row.planStartMonth,
    planEndMonth: row.planEndMonth,
    isInUse: true,
    createdBy: CREATED_BY,
    createdAt: `${createdMonth}/01 10:00`,
    updatedBy: CREATED_BY,
    updatedAt: `${createdMonth}/01 10:00`,
  };
};

/** 営業担当・末端組織が空の行を、同じ部署で多い値で補う（新システムでは必須） */
const fillRequiredOrg = (
  retailers: DistributionRetailer[],
  random: ReturnType<typeof createRandom>
): void => {
  const repsByDepartment = new Map<string, string[]>();
  const terminalsByDepartment = new Map<string, string[]>();
  retailers.forEach((r) => {
    if (r.salesRepCode)
      repsByDepartment.set(r.departmentCode, [
        ...(repsByDepartment.get(r.departmentCode) ?? []),
        r.salesRepCode,
      ]);
    if (r.terminalOrgCode)
      terminalsByDepartment.set(r.departmentCode, [
        ...(terminalsByDepartment.get(r.departmentCode) ?? []),
        r.terminalOrgCode,
      ]);
  });
  retailers.forEach((r) => {
    if (!r.terminalOrgCode)
      r.terminalOrgCode = random.pick(
        terminalsByDepartment.get(r.departmentCode) ?? ['']
      );
    if (!r.salesRepCode)
      r.salesRepCode = random.pick(
        repsByDepartment.get(r.departmentCode) ?? ['']
      );
  });
};

/** 手売りの個別の販売店で、1 つの部署にある行（販売店×部署ごと） */
const handRowsByRetailerDepartment = (
  retailers: DistributionRetailer[]
): DistributionRetailer[][] => {
  const groups = new Map<string, DistributionRetailer[]>();
  retailers.forEach((r) => {
    if (r.retailerCode === OTHER_RETAILER_CODE || !planUnitKeyOf(r)) return;
    const key = `${r.retailerCode}|${r.departmentCode}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  });
  return [...groups.values()];
};

/**
 * 枝番を付ける（現行には枝番が無いので作る）。
 * ・行がいちばん多い販売店×部署は、枝番なし＋枝番①〜⑤ の 6 パターンに分ける
 * ・行が 3〜10 件の販売店×部署のうち 5 つを、枝番なし／①／② に分ける（同じ枝番を別の販売店でも使う）
 */
const assignBranchNumbers = (
  retailers: DistributionRetailer[],
  random: ReturnType<typeof createRandom>
): void => {
  const groups = handRowsByRetailerDepartment(retailers).sort(
    (a, b) => b.length - a.length
  );
  const [largest, ...rest] = groups;
  if (largest && largest.length >= 6) {
    const codes = ['', '001', '002', '003', '004', '005'];
    largest.forEach((r, i) => {
      // 半分ほどを枝番なしに残し、残りを ①〜⑤ に分ける
      r.branchNumberCode =
        i < Math.ceil(largest.length / 2)
          ? ''
          : codes[1 + ((i - Math.ceil(largest.length / 2)) % 5)];
    });
  }
  const middle = rest.filter((g) => g.length >= 3 && g.length <= 10);
  const chosen = new Set<DistributionRetailer[]>();
  while (chosen.size < Math.min(5, middle.length))
    chosen.add(random.pick(middle));
  [...chosen].forEach((group, n) => {
    group.forEach((r, i) => {
      if (i === 0) return;
      r.branchNumberCode = n % 2 === 0 ? '001' : i % 2 === 0 ? '002' : '001';
    });
  });
};

/** 取引制度区分の 3 区分から、前の世代と違うものを選ぶ */
const TRADE_SYSTEMS: TradeSystemCode[] = [
  'marginRateFixed',
  'marginRateFixed',
  'netInput',
  'netInput',
  'netFixed',
];
const nextTradeSystem = (
  random: ReturnType<typeof createRandom>,
  previous?: TradeSystemCode
): TradeSystemCode => {
  const candidates = TRADE_SYSTEMS.filter((t) => t !== previous);
  return random.pick(candidates);
};

/** 取引制度区分の期間を作る（世代 1〜3、まれに未設定の期間を含む） */
const createTradeSystemPeriods = (
  startMonth: string,
  endMonth: string,
  random: ReturnType<typeof createRandom>,
  thresholdRandom: ReturnType<typeof createRandom>
): TradeSystemPeriod[] => {
  const period = (
    start: string,
    end: string,
    previous?: TradeSystemCode
  ): TradeSystemPeriod => {
    const tradeSystem = nextTradeSystem(random, previous);
    // 11/27 までは NET入力の行に閾値を作っていた。ほかの項目のデータを変えないよう、同じ所で乱数を引いておく
    if (tradeSystem === 'netInput' && random.next() < 0.35)
      random.pick(THRESHOLD_VALUES);
    return {
      startMonth: start,
      endMonth: end,
      tradeSystem,
      // 閾値はマージン率固定の行だけに持つ（Q-20）
      threshold:
        tradeSystem === 'marginRateFixed' && thresholdRandom.next() < 0.35
          ? thresholdRandom.pick(THRESHOLD_VALUES)
          : '',
    };
  };
  const roll = random.next();
  const isOpenEnded = endMonth === INDEFINITE_END_MONTH;
  // 世代 3
  if (roll >= 0.9 && roll < 0.96 && isOpenEnded) {
    const [second, third] = random.pick(THIRD_GENERATION_MONTHS);
    if (startMonth < second) {
      const p1 = period(startMonth, prevMonth(second));
      const p2 = period(second, prevMonth(third), p1.tradeSystem);
      const p3 = period(third, endMonth, p2.tradeSystem);
      return [p1, p2, p3];
    }
  }
  // 未設定の期間がある（次の世代を前もって登録したが、その間が抜けている）
  if (roll >= 0.96 && isOpenEnded && startMonth <= UNSET_GAP[0]) {
    const p1 = period(startMonth, UNSET_GAP[0]);
    const p2 = period(UNSET_GAP[1], endMonth, p1.tradeSystem);
    return [p1, p2];
  }
  // 世代 2
  if (roll >= 0.68 && roll < 0.96 && isOpenEnded) {
    const second = random.pick(SECOND_GENERATION_MONTHS);
    if (startMonth < second) {
      const p1 = period(startMonth, prevMonth(second));
      return [p1, period(second, endMonth, p1.tradeSystem)];
    }
  }
  return [period(startMonth, endMonth)];
};

/** 前の月 */
const prevMonth = (month: string): string => {
  const [y, m] = month.split('/').map(Number);
  const n = y * 12 + (m - 1) - 1;
  return `${String(Math.floor(n / 12)).padStart(4, '0')}/${String((n % 12) + 1).padStart(2, '0')}`;
};

/** 飲料事業区分で担当できる商品分類（アサヒ＝AS の分類、カルピス＝CA の分類、共通＝すべて） */
const allowedProductClasses = (retailer: DistributionRetailer): string[] =>
  PRODUCT_CLASS_OPTIONS.map((o) => o.code).filter((code) => {
    const isCalpis = Number(code) >= 11;
    if (retailer.beverageBusiness === 'asahi') return !isCalpis;
    if (retailer.beverageBusiness === 'calpis') return isCalpis;
    return true;
  });

/**
 * 商品分類の担当を作る。表示基準月の初期値（操作時点の年月）に計画期間内の商流販売店だけが担当する。
 * ・すべて割当済み 72%／一部未割当 18%／すべて未割当（登録直後） 10%
 * ・同じ計画単位で、1 つの商品分類を担当するのは 1 行だけ
 */
const createOwners = (
  members: DistributionRetailer[],
  random: ReturnType<typeof createRandom>
): ProductClassOwners => {
  const active = members.filter((m) =>
    isMonthInRange(OPERATION_MONTH, {
      startMonth: m.planStartMonth,
      endMonth: m.planEndMonth,
    })
  );
  const roll = random.next();
  if (active.length === 0 || roll >= 0.9) return {};
  const dropRate = roll >= 0.72 ? 0.35 : 0;
  const owners: ProductClassOwners = {};
  // 商品分類を、担当できる行へ順に配る（同じ行が続けて担当する並びにする）
  const blockSize = Math.max(
    1,
    Math.ceil(PRODUCT_CLASS_OPTIONS.length / active.length)
  );
  PRODUCT_CLASS_OPTIONS.forEach((option, i) => {
    if (random.next() < dropRate) return;
    const preferred = active[Math.floor(i / blockSize) % active.length];
    const candidates = active.filter((m) =>
      allowedProductClasses(m).includes(option.code)
    );
    if (candidates.length === 0) return;
    owners[option.code] = candidates.includes(preferred)
      ? preferred.id
      : candidates[i % candidates.length].id;
  });
  return owners;
};

/** 実データから写した行の、商流販売店・計画単位・商品分類の担当 */
export interface GeneratedMasterData {
  retailers: DistributionRetailer[];
  planUnits: PlanUnit[];
  owners: ProductClassOwnersByPlanUnit;
}

/** 実データから写した行で、画面のデータを作る（何度呼んでも同じ結果） */
export const generateAframeMasterData = (
  rows: AframeSampleRow[] = AFRAME_SAMPLE_ROWS,
  seed: number = GENERATOR_SEED
): GeneratedMasterData => {
  const random = createRandom(seed);
  // 実販EDI実績・納価閾値だけに使う乱数（ほかの項目の乱数の並びを変えないため、別の種にする）
  const thresholdRandom = createRandom(seed + 1);
  const retailers = rows.map(retailerFromSample);
  fillRequiredOrg(retailers, random);
  assignBranchNumbers(retailers, random);

  // 計画単位（手売りの行を、キーでまとめる）
  const planUnits: PlanUnit[] = [];
  const membersByCode = new Map<string, DistributionRetailer[]>();
  retailers.forEach((r) => {
    const key = planUnitKeyOf(r);
    if (!key) return;
    let unit = planUnits.find((u) => isSamePlanUnitKey(u, key));
    if (!unit) {
      unit = {
        ...key,
        code: `${PLAN_UNIT_CODE_PREFIX}${String(FIRST_PLAN_UNIT_NUMBER + planUnits.length).padStart(PLAN_UNIT_CODE_DIGITS, '0')}`,
        tradeSystemPeriods: [],
        isDeleted: false,
      };
      planUnits.push(unit);
    }
    membersByCode.set(unit.code, [...(membersByCode.get(unit.code) ?? []), r]);
  });

  const owners: ProductClassOwnersByPlanUnit = {};
  planUnits.forEach((unit) => {
    const members = membersByCode.get(unit.code) ?? [];
    const range = planUnitRangeOf(members);
    if (range)
      unit.tradeSystemPeriods = createTradeSystemPeriods(
        range.startMonth,
        range.endMonth,
        random,
        thresholdRandom
      );
    const active = members.filter((m) => m.planEndMonth >= OPERATION_MONTH);
    // 商流販売店代表（11/30 に無くした）を決めるのに使っていた乱数を 1 回引いて捨てる。
    // 後に続く値（商品分類の担当・追加口請求・重点顧客・更新日時）を前と同じにするため
    if (active.length > 0) random.next();
    owners[unit.code] = createOwners(members, random);
    // 追加口請求: NET固定の期間がある計画単位の、計画期間内の行の 3 割
    if (unit.tradeSystemPeriods.some((p) => p.tradeSystem === 'netFixed'))
      active.forEach((m) => {
        if (random.next() < 0.3) m.hasAdditionalBilling = true;
      });
  });

  retailers.forEach((r) => {
    // 重点顧客: 手売りの個別の販売店の 1 割（扱いは未決。いままでのモックの比率に合わせた）
    if (
      r.retailerCode !== OTHER_RETAILER_CODE &&
      planUnitKeyOf(r) &&
      random.next() < 0.1
    )
      r.isKeyCustomer = true;
    // 計画開始月が先の行は、登録したばかりで計画・支払に使われていない（削除できる）
    if (r.planStartMonth > OPERATION_MONTH) {
      r.isInUse = false;
      r.createdAt = '2026/11/10 14:20';
      r.updatedAt = r.createdAt;
      return;
    }
    // 更新: 一括更新の時期のどれか（作成より後のもの）
    const stamp = random.pick(UPDATE_STAMPS);
    if (stamp > r.createdAt) r.updatedAt = stamp;
  });
  return { retailers, planUnits, owners };
};
