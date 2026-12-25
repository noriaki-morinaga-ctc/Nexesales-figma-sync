import { describe, expect, it } from 'vitest';
import type {
  DistributionRetailer,
  PlanUnit,
} from '@/features/master/distribution-retailer-master/distributionRetailer.types';
import { AFRAME_TRADE_ROUTES } from './aframeSample';
import { OPERATION_MONTH } from '@/features/master/distribution-retailer-master/constants';
import {
  CHANNEL_OPTIONS,
  DEPARTMENT_OPTIONS,
  OFFICE_OPTIONS,
  OTHER_RETAILER_CODE,
  PRIMARY_WHOLESALER_OPTIONS,
  RETAILER_OPTIONS,
  SALES_REP_OPTIONS,
  TERMINAL_ORG_OPTIONS,
  TERTIARY_COMPANY_OPTIONS,
  TERTIARY_WHOLESALER_OPTIONS,
  nameOf,
  tertiaryCompanyCodeOf,
  tradeRouteCandidates,
} from '@/features/master/distribution-retailer-master/masterOptions';
import {
  INITIAL_OWNERS,
  INITIAL_PLAN_UNITS,
  INITIAL_RETAILERS,
} from './mockData';
import { generateAframeMasterData } from './mockDataGenerator';
import { isMonthInRange } from '@/features/master/distribution-retailer-master/utilsMonthRanges';
import {
  isVendingChannel,
  membersOfPlanUnit,
  planUnitOfRetailer,
  planUnitRangeOf,
  sortPeriods,
} from '@/features/master/distribution-retailer-master/utilsPlanUnit';

// 初期データ全体（業務シナリオ用の行＋実データから写した行）が、画面の決まりを満たすか。
// あわせて、モックで確かめたいパターンが入っているかを確かめる

const generated = generateAframeMasterData();
const membersOf = (unit: PlanUnit) =>
  membersOfPlanUnit(INITIAL_RETAILERS, unit);
const isActive = (r: DistributionRetailer, month = OPERATION_MONTH) =>
  isMonthInRange(month, {
    startMonth: r.planStartMonth,
    endMonth: r.planEndMonth,
  });
const hasPlanUnit = (r: DistributionRetailer) =>
  !isVendingChannel(r.channelCode);

describe('実データから写した行の生成', () => {
  it('何度作っても同じデータになる', () => {
    expect(generateAframeMasterData()).toEqual(generated);
  });

  it('件数は 400〜650 件（業務シナリオの行を含む）', () => {
    expect(INITIAL_RETAILERS.length).toBeGreaterThanOrEqual(400);
    expect(INITIAL_RETAILERS.length).toBeLessThanOrEqual(650);
    expect(new Set(INITIAL_RETAILERS.map((r) => r.id)).size).toBe(
      INITIAL_RETAILERS.length
    );
    expect(new Set(INITIAL_PLAN_UNITS.map((u) => u.code)).size).toBe(
      INITIAL_PLAN_UNITS.length
    );
  });
});

describe('画面の決まり', () => {
  it('業務キー（一次店・三次店・販売店）は重ならない。本部のレコード（一次店・三次店なし）は持たない', () => {
    const keys = INITIAL_RETAILERS.map(
      (r) =>
        `${r.primaryWholesalerCode}|${r.tertiaryWholesalerCode}|${r.retailerCode}`
    );
    expect(new Set(keys).size).toBe(keys.length);
    // 新システムでは本部のレコードを持たない（実データの本部のレコードは写していない）
    INITIAL_RETAILERS.forEach((r) => {
      expect(r.primaryWholesalerCode, r.id).not.toBe('');
      expect(r.tertiaryWholesalerCode, r.id).not.toBe('');
    });
  });

  it('手売りの行はすべて計画単位に当たり、自販機は計画単位を持たない', () => {
    INITIAL_RETAILERS.forEach((r) => {
      expect(
        planUnitOfRetailer(INITIAL_PLAN_UNITS, r) !== undefined,
        r.id
      ).toBe(hasPlanUnit(r));
    });
  });

  it('商流販売店代表（代表フラグ）は持たない（2026-11-30 に無くした）', () => {
    INITIAL_RETAILERS.forEach((r) =>
      expect(Object.keys(r), r.id).not.toContain('isRepresentative')
    );
  });

  it('同じ計画単位で、1 つの商品分類を担当するのは構成する商流販売店の 1 行だけ', () => {
    INITIAL_PLAN_UNITS.forEach((unit) => {
      const ids = membersOf(unit).map((m) => m.id);
      // 商品分類コード → 担当の ID の対応なので、担当は分類ごとに必ず 1 件
      Object.values(INITIAL_OWNERS[unit.code] ?? {}).forEach((id) =>
        expect(ids, unit.code).toContain(id)
      );
    });
  });

  it('生成した計画単位では、商品分類は飲料事業区分で扱える行が担当し、期間外の行は担当しない', () => {
    generated.planUnits.forEach((unit) => {
      Object.entries(generated.owners[unit.code] ?? {}).forEach(
        ([code, id]) => {
          const owner = generated.retailers.find((r) => r.id === id);
          expect(owner && isActive(owner), `${unit.code} ${code}`).toBe(true);
          if (owner?.beverageBusiness === 'asahi')
            expect(Number(code)).toBeLessThan(11);
          if (owner?.beverageBusiness === 'calpis')
            expect(Number(code)).toBeGreaterThanOrEqual(11);
        }
      );
    });
  });

  it('取引制度区分の期間は重ならず、計画単位の計画期間の中にある', () => {
    INITIAL_PLAN_UNITS.forEach((unit) => {
      const range = planUnitRangeOf(membersOf(unit));
      const periods = sortPeriods(unit.tradeSystemPeriods);
      periods.forEach((p, i) => {
        expect(p.startMonth <= p.endMonth, unit.code).toBe(true);
        expect(p.endMonth <= (range?.endMonth ?? ''), unit.code).toBe(true);
        if (i > 0)
          expect(periods[i - 1].endMonth < p.startMonth, unit.code).toBe(true);
      });
    });
  });

  it('候補（販売店・一次店・三次店・三次店企業・チャネル・組織）のコードは重ならない', () => {
    [
      RETAILER_OPTIONS,
      PRIMARY_WHOLESALER_OPTIONS,
      TERTIARY_WHOLESALER_OPTIONS,
      TERTIARY_COMPANY_OPTIONS,
      CHANNEL_OPTIONS,
      OFFICE_OPTIONS,
      DEPARTMENT_OPTIONS,
      TERMINAL_ORG_OPTIONS,
      SALES_REP_OPTIONS,
    ].forEach((options) => {
      const codes = options.map((o) => o.code);
      expect(new Set(codes).size).toBe(codes.length);
    });
  });

  it('営業担当・末端組織は全行に入っていて、名称・組織の上下が引ける', () => {
    INITIAL_RETAILERS.forEach((r) => {
      expect(nameOf(RETAILER_OPTIONS, r.retailerCode), r.id).not.toBe('');
      expect(nameOf(CHANNEL_OPTIONS, r.channelCode), r.id).not.toBe('');
      expect(nameOf(OFFICE_OPTIONS, r.officeCode), r.id).not.toBe('');
      expect(nameOf(DEPARTMENT_OPTIONS, r.departmentCode), r.id).not.toBe('');
      expect(nameOf(TERMINAL_ORG_OPTIONS, r.terminalOrgCode), r.id).not.toBe(
        ''
      );
      expect(nameOf(SALES_REP_OPTIONS, r.salesRepCode), r.id).not.toBe('');
      expect(
        DEPARTMENT_OPTIONS.find((o) => o.code === r.departmentCode)?.parentCode,
        r.id
      ).toBe(r.officeCode);
      expect(
        TERMINAL_ORG_OPTIONS.find((o) => o.code === r.terminalOrgCode)
          ?.parentCode,
        r.id
      ).toBe(r.departmentCode);
      expect(
        nameOf(PRIMARY_WHOLESALER_OPTIONS, r.primaryWholesalerCode),
        r.id
      ).not.toBe('');
      expect(
        nameOf(TERTIARY_WHOLESALER_OPTIONS, r.tertiaryWholesalerCode),
        r.id
      ).not.toBe('');
      if (r.retailerCode === OTHER_RETAILER_CODE)
        expect(
          nameOf(
            TERTIARY_COMPANY_OPTIONS,
            tertiaryCompanyCodeOf(r.tertiaryWholesalerCode)
          ),
          r.id
        ).not.toBe('');
    });
  });
});

describe('網羅するパターン', () => {
  const units = generated.planUnits;
  const membersOfGenerated = (unit: PlanUnit) =>
    membersOfPlanUnit(generated.retailers, unit);
  const retailersByCode = (code: string) =>
    generated.retailers.filter((r) => r.retailerCode === code);
  const individualCodes = [
    ...new Set(
      generated.retailers
        .filter((r) => r.retailerCode !== OTHER_RETAILER_CODE && isActive(r))
        .map((r) => r.retailerCode)
    ),
  ];

  it('行の型：個別の販売店・その他販売店・自販機（本部のレコードは持たない）', () => {
    expect(individualCodes.length).toBeGreaterThan(50);
    expect(
      generated.retailers.filter((r) => r.retailerCode === OTHER_RETAILER_CODE)
        .length
    ).toBeGreaterThan(200);
    expect(
      generated.retailers.filter(
        (r) => !r.primaryWholesalerCode || !r.tertiaryWholesalerCode
      )
    ).toEqual([]);
    expect(
      generated.retailers.filter((r) => isVendingChannel(r.channelCode)).length
    ).toBeGreaterThan(30);
  });

  it('販売店あたりの件数：1 件が多数、21 件以上の大口が 1 つ以上、複数の部署にまたがる販売店がある', () => {
    const counts = individualCodes.map(
      (code) => retailersByCode(code).filter((r) => isActive(r)).length
    );
    expect(
      counts.filter((n) => n === 1).length / counts.length
    ).toBeGreaterThan(0.6);
    expect(Math.max(...counts)).toBeGreaterThanOrEqual(21);
    expect(
      individualCodes.filter(
        (code) =>
          new Set(retailersByCode(code).map((r) => r.departmentCode)).size > 1
      ).length
    ).toBeGreaterThanOrEqual(5);
  });

  it('枝番：1 つの販売店で 6 パターン、同じ枝番を別の販売店でも使う', () => {
    const patterns = individualCodes.map(
      (code) =>
        new Set(
          retailersByCode(code)
            .filter(
              (r) =>
                r.departmentCode === retailersByCode(code)[0].departmentCode
            )
            .map((r) => r.branchNumberCode)
        ).size
    );
    expect(Math.max(...patterns)).toBe(6);
    const retailersWithFirstBranch = new Set(
      generated.retailers
        .filter((r) => r.branchNumberCode === '001')
        .map((r) => r.retailerCode)
    );
    expect(retailersWithFirstBranch.size).toBeGreaterThanOrEqual(2);
  });

  it('同じ三次店×販売店で、アサヒとカルピスの行／共通とアサヒ・カルピスの行が並ぶ組がある', () => {
    const byPair = new Map<string, Set<string>>();
    generated.retailers
      .filter((r) => isActive(r))
      .forEach((r) => {
        const key = `${r.tertiaryWholesalerCode}|${r.retailerCode}`;
        byPair.set(key, (byPair.get(key) ?? new Set()).add(r.beverageBusiness));
      });
    const sets = [...byPair.values()];
    expect(sets.some((s) => s.has('asahi') && s.has('calpis'))).toBe(true);
    expect(
      sets.some((s) => s.has('common') && (s.has('asahi') || s.has('calpis')))
    ).toBe(true);
  });

  it('同じ一次店×三次店に、複数の販売店がつく組がある', () => {
    const byPair = new Map<string, Set<string>>();
    generated.retailers.forEach((r) => {
      const key = `${r.primaryWholesalerCode}|${r.tertiaryWholesalerCode}`;
      byPair.set(key, (byPair.get(key) ?? new Set()).add(r.retailerCode));
    });
    expect(
      [...byPair.values()].filter((s) => s.size > 1).length
    ).toBeGreaterThan(3);
  });

  it('計画単位：構成が 1 件／20 件超、取引制度区分 3 種類・世代 1〜3・未設定の期間・閾値あり／なし', () => {
    const sizes = units.map((u) => membersOfGenerated(u).length);
    expect(sizes).toContain(1);
    expect(Math.max(...sizes)).toBeGreaterThan(20);
    const systems = new Set(
      units.flatMap((u) => u.tradeSystemPeriods.map((p) => p.tradeSystem))
    );
    expect(systems.size).toBe(3);
    const generations = new Set(units.map((u) => u.tradeSystemPeriods.length));
    expect([...generations].sort()).toEqual([1, 2, 3]);
    expect(
      units.some((u) => {
        const periods = sortPeriods(u.tradeSystemPeriods);
        return periods.some(
          (p, i) => i > 0 && periods[i - 1].endMonth < prev(p.startMonth)
        );
      })
    ).toBe(true);
    const thresholds = units.flatMap((u) =>
      u.tradeSystemPeriods.map((p) => p.threshold !== '')
    );
    expect(thresholds).toContain(true);
    expect(thresholds).toContain(false);
  });

  it('商品分類がすべて割当済み／一部未割当／すべて未割当の計画単位がある', () => {
    const ownedCounts = units.map(
      (u) => Object.keys(generated.owners[u.code] ?? {}).length
    );
    expect(ownedCounts).toContain(16);
    expect(ownedCounts).toContain(0);
    expect(ownedCounts.some((n) => n > 0 && n < 16)).toBe(true);
  });

  it('期間：計画終了月が過去の行、計画開始月が先の行（削除できる）、全員が期間外の計画単位がある', () => {
    expect(
      generated.retailers.some((r) => r.planEndMonth < OPERATION_MONTH)
    ).toBe(true);
    const future = generated.retailers.filter(
      (r) => r.planStartMonth > OPERATION_MONTH
    );
    expect(future.length).toBeGreaterThan(0);
    expect(future.every((r) => !r.isInUse)).toBe(true);
    expect(
      units.some((u) => {
        const members = membersOfGenerated(u);
        return members.length > 0 && members.every((m) => !isActive(m));
      })
    ).toBe(true);
  });

  it('帳合変更の新旧が同じ計画単位に並ぶ（旧は終了月入り・商品分類なし）', () => {
    expect(
      units.some((u) => {
        const members = membersOfGenerated(u);
        const ownerIds = new Set(Object.values(generated.owners[u.code] ?? {}));
        return members.some(
          (old) =>
            old.planEndMonth < OPERATION_MONTH &&
            !ownerIds.has(old.id) &&
            members.some(
              (cur) =>
                cur.id !== old.id &&
                isActive(cur) &&
                cur.tertiaryWholesalerCode === old.tertiaryWholesalerCode
            )
        );
      })
    ).toBe(true);
  });

  it('追加口請求ありの行は、NET固定の期間を持つ計画単位にある', () => {
    const billed = generated.retailers.filter((r) => r.hasAdditionalBilling);
    expect(billed.length).toBeGreaterThan(0);
    billed.forEach((r) =>
      expect(
        planUnitOfRetailer(units, r)?.tradeSystemPeriods.some(
          (p) => p.tradeSystem === 'netFixed'
        ),
        r.id
      ).toBe(true)
    );
  });
});

/** 前の月 */
const prev = (month: string): string => {
  const [y, m] = month.split('/').map(Number);
  const n = y * 12 + (m - 1) - 1;
  return `${Math.floor(n / 12)}/${String((n % 12) + 1).padStart(2, '0')}`;
};

describe('実データから写した商流の候補（二次店）', () => {
  // 三次店担当者は自社の社員。実データの氏名は使わず、共通の組織マスタ（モック）の架空の社員の氏名を割り当てている
  const FICTIONAL_REPS = [
    '山田 太郎',
    '佐藤 花子',
    '鈴木 一郎',
    '田中 美咲',
    '高橋 健太',
    '伊藤 誠',
    '中村 優子',
    '小林 翔',
  ];

  it('三次店担当者は架空の社員の氏名（候補には出さない）。候補の名称は二次店名称だけ', () => {
    expect(AFRAME_TRADE_ROUTES.length).toBeGreaterThan(0);
    AFRAME_TRADE_ROUTES.forEach((r) =>
      expect(FICTIONAL_REPS, r.code).toContain(r.tertiaryRepName)
    );
    const route = AFRAME_TRADE_ROUTES[0];
    const candidates = tradeRouteCandidates(
      route.primaryWholesalerCode,
      route.tertiaryWholesalerCode
    );
    expect(candidates.map((c) => c.code)).toContain(route.code);
    candidates.forEach((c) => {
      expect(c.name).not.toContain('／');
      expect(FICTIONAL_REPS).not.toContain(c.name);
    });
  });

  it('候補が 2 件以上になる一次店・三次店の組がある（選ぶ場面を確かめられる）', () => {
    const pairs = new Set(
      AFRAME_TRADE_ROUTES.map(
        (r) => `${r.primaryWholesalerCode}|${r.tertiaryWholesalerCode}`
      )
    );
    const multiple = [...pairs].filter((key) => {
      const [p, t] = key.split('|');
      return tradeRouteCandidates(p, t).length >= 2;
    });
    expect(multiple.length).toBeGreaterThan(0);
  });
});
