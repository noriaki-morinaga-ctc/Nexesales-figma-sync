// 計画単位の判定と、保存・削除したときの自動処理のテスト。
import { describe, expect, it } from 'vitest';
import type {
  DistributionRetailer,
  MasterState,
  PlanUnit,
  RetailerDraft,
  TradeSystemPeriod,
} from './distributionRetailer.types';
import { applyDraftChange, draftFromRetailer } from './utilsRetailerDraft';
import { OTHER_RETAILER_CODE } from './masterOptions';
import { validateRetailerDraft } from './utils';
import {
  deleteConfirmLines,
  saveConfirmLines,
  saveImpactLines,
} from './utilsImpactLines';
import {
  findPlanUnitByKey,
  membersOfPlanUnit,
  newPlanUnitPeriodRange,
  nextPlanUnitCode,
  planUnitKeyOf,
  planUnitRangeOf,
  salesRepOfPlanUnit,
  salesTypeOf,
  tradeSystemPeriodAt,
  unsetRangesOf,
} from './utilsPlanUnit';
import {
  simulateRetailerDelete,
  simulateRetailerSave,
} from './utilsRetailerSave';

const END = '4000/12';
const USER = 'テスト利用者';
const NOW = '2026/11/18 10:00';

const retailer = (
  id: string,
  values: Partial<DistributionRetailer> = {}
): DistributionRetailer => ({
  id,
  retailerCode: 'H1',
  tertiaryWholesalerCode: `T-${id}`,
  primaryWholesalerCode: 'A1',
  channelCode: '10101',
  tradeRouteCode: 'TR',
  officeCode: 'O1',
  departmentCode: 'D1',
  terminalOrgCode: 'E1',
  salesRepCode: 'S1',
  branchNumberCode: '',
  hasAdditionalBilling: false,
  isCenterFeeTarget: false,
  isKeyCustomer: false,
  beverageBusiness: 'common',
  planStartMonth: '2026/04',
  planEndMonth: END,
  isInUse: true,
  createdBy: USER,
  createdAt: NOW,
  updatedBy: USER,
  updatedAt: NOW,
  ...values,
});

const period = (
  startMonth: string,
  endMonth: string,
  tradeSystem: TradeSystemPeriod['tradeSystem'] = 'marginRateFixed'
): TradeSystemPeriod => ({ startMonth, endMonth, tradeSystem, threshold: '' });

const planUnit = (code: string, values: Partial<PlanUnit> = {}): PlanUnit => ({
  code,
  retailerCode: 'H1',
  tertiaryCompanyCode: '',
  departmentCode: 'D1',
  branchNumberCode: '',
  tradeSystemPeriods: [period('2026/04', END)],
  isDeleted: false,
  ...values,
});

// P00001（H1・D1・枝番なし）に 3 件。商品分類 01・02 は a、03 は b、04 は c が担当
const baseState = (): MasterState => ({
  retailers: [retailer('a'), retailer('b'), retailer('c')],
  planUnits: [planUnit('P00001')],
  ownersByPlanUnit: { P00001: { '01': 'a', '02': 'a', '03': 'b', '04': 'c' } },
  privateCodeChannels: { H1: '10101' },
});

const createDraft = (values: Partial<RetailerDraft> = {}): RetailerDraft => ({
  ...draftFromRetailer(retailer('new', { planStartMonth: '2026/12' })),
  ...values,
});

describe('計画単位のキー', () => {
  it('手売り：販売店・部署・枝番（三次店企業は入らない）', () => {
    expect(
      planUnitKeyOf(
        retailer('a', {
          tertiaryWholesalerCode: '10870011',
          branchNumberCode: '01',
        })
      )
    ).toEqual({
      retailerCode: 'H1',
      tertiaryCompanyCode: '',
      departmentCode: 'D1',
      branchNumberCode: '01',
    });
  });

  it('その他販売店：三次店から決まる三次店企業もキーに入る', () => {
    const first = planUnitKeyOf(
      retailer('a', {
        retailerCode: OTHER_RETAILER_CODE,
        tertiaryWholesalerCode: '10870011',
      })
    );
    const sameCompany = planUnitKeyOf(
      retailer('b', {
        retailerCode: OTHER_RETAILER_CODE,
        tertiaryWholesalerCode: '10870012',
      })
    );
    const otherCompany = planUnitKeyOf(
      retailer('c', {
        retailerCode: OTHER_RETAILER_CODE,
        tertiaryWholesalerCode: '10870021',
      })
    );
    expect(first?.tertiaryCompanyCode).toBe('30000001');
    // 三次店が違っても、三次店企業が同じなら同じ計画単位
    expect(sameCompany).toEqual(first);
    expect(otherCompany?.tertiaryCompanyCode).toBe('30000002');
  });

  it('自販機（チャネルコードの先頭が 7）は計画単位を持たない', () => {
    expect(planUnitKeyOf(retailer('a', { channelCode: '70401' }))).toBeNull();
    expect(salesTypeOf('70401')).toBe('vending');
    expect(salesTypeOf('10101')).toBe('direct');
  });

  it('キーに当たる計画単位を引く・構成する商流販売店を集める', () => {
    const state = baseState();
    const unit = findPlanUnitByKey(
      state.planUnits,
      planUnitKeyOf(state.retailers[0])
    );
    expect(unit?.code).toBe('P00001');
    expect(membersOfPlanUnit(state.retailers, state.planUnits[0])).toHaveLength(
      3
    );
  });

  it('計画単位コードの採番', () => {
    expect(nextPlanUnitCode([])).toBe('P00001');
    expect(nextPlanUnitCode([planUnit('P00009'), planUnit('P00003')])).toBe(
      'P00010'
    );
  });
});

describe('計画単位の計画期間と取引制度区分', () => {
  it('計画期間は、いちばん早い計画開始月〜いちばん遅い計画終了月', () => {
    expect(
      planUnitRangeOf([
        retailer('a', { planStartMonth: '2026/04', planEndMonth: '2026/09' }),
        retailer('b', { planStartMonth: '2026/07', planEndMonth: '2027/03' }),
      ])
    ).toEqual({ startMonth: '2026/04', endMonth: '2027/03' });
    expect(planUnitRangeOf([])).toBeNull();
  });

  it('その月の取引制度区分と、未設定の期間', () => {
    const periods = [
      period('2026/04', '2026/09', 'netFixed'),
      period('2027/04', END, 'netInput'),
    ];
    expect(tradeSystemPeriodAt(periods, '2026/09')?.tradeSystem).toBe(
      'netFixed'
    );
    expect(tradeSystemPeriodAt(periods, '2026/11')).toBeUndefined();
    expect(
      unsetRangesOf({ startMonth: '2026/04', endMonth: END }, periods)
    ).toEqual([{ startMonth: '2026/10', endMonth: '2027/03' }]);
  });
});

describe('登録', () => {
  it('既存の計画単位に当たれば合流し、取引制度区分を引き継ぐ（計画単位は変えない）', () => {
    const state = baseState();
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'create',
      id: 'new',
      draft: createDraft(),
      user: USER,
      now: NOW,
    });
    expect(impact.hasPlanUnit).toBe(true);
    expect(impact.isNewPlanUnit).toBe(false);
    expect(impact.targetPlanUnitCode).toBe('P00001');
    expect(impact.targetMemberCount).toBe(3);
    expect(impact.inheritedPeriods).toEqual([period('2026/04', END)]);
    expect(impact.unsetTradeSystems).toEqual([]);
    expect(nextState.planUnits).toEqual(state.planUnits);
    expect(nextState.retailers).toHaveLength(4);
    // 登録したばかりの商流販売店は、まだ計画・支払で使われていない
    expect(nextState.retailers[3].isInUse).toBe(false);
  });

  it('新しい計画単位は、取引制度区分を選ぶ前でも、未設定の期間を知らせない（採番していないコードを出さない）', () => {
    const { impact } = simulateRetailerSave(baseState(), {
      mode: 'create',
      id: 'new',
      draft: createDraft({ branchNumberCode: '03', planStartMonth: '2027/01' }),
      user: USER,
      now: NOW,
    });
    expect(impact.isNewPlanUnit).toBe(true);
    expect(impact.unsetTradeSystems).toEqual([]);
  });

  it('当たる計画単位が無ければ新しく作り、選んだ取引制度区分を 計画開始月〜計画終了月 で登録する', () => {
    const state = baseState();
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'create',
      id: 'new',
      draft: createDraft({
        branchNumberCode: '03',
        planStartMonth: '2027/01',
        newTradeSystem: 'netInput',
      }),
      user: USER,
      now: NOW,
    });
    expect(impact.isNewPlanUnit).toBe(true);
    expect(impact.targetPlanUnitCode).toBe('P00002');
    expect(impact.createdPeriodRange).toEqual({
      startMonth: '2027/01',
      endMonth: END,
    });
    expect(nextState.planUnits[1]).toEqual({
      code: 'P00002',
      retailerCode: 'H1',
      tertiaryCompanyCode: '',
      departmentCode: 'D1',
      branchNumberCode: '03',
      tradeSystemPeriods: [period('2027/01', END, 'netInput')],
      isDeleted: false,
    });
    // 新しい計画単位は、商品分類をすべてこの商流販売店の担当にした状態で始める（Q-26）
    expect(Object.values(nextState.ownersByPlanUnit.P00002)).toHaveLength(16);
    expect(
      Object.values(nextState.ownersByPlanUnit.P00002).every(
        (id) => id === 'new'
      )
    ).toBe(true);
  });

  it('自販機は計画単位を作らない', () => {
    const state = baseState();
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'create',
      id: 'new',
      // オペレータの販売店（プライベートコード変換マスタに無いので、入力したチャネルになる）
      draft: createDraft({
        retailerCode: 'H9',
        channelCode: '70401',
        branchNumberCode: '03',
      }),
      user: USER,
      now: NOW,
    });
    expect(impact.hasPlanUnit).toBe(false);
    expect(nextState.planUnits).toEqual(state.planUnits);
    // 枝番は手売りだけの項目
    expect(nextState.retailers[3].branchNumberCode).toBe('');
  });

  it('論理削除した計画単位と同じキーで登録すると、新しいコードを採番し、取引制度区分を選ぶ（コードは使い回さない）', () => {
    const deleted = planUnit('P00005', {
      tradeSystemPeriods: [period('2026/04', '2026/09')],
      isDeleted: true,
    });
    const state: MasterState = {
      retailers: [],
      planUnits: [deleted],
      ownersByPlanUnit: {},
      privateCodeChannels: { H1: '10101' },
    };
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'create',
      id: 'new',
      draft: createDraft({ newTradeSystem: 'netInput' }),
      user: USER,
      now: NOW,
    });
    expect(impact.isNewPlanUnit).toBe(true);
    expect(impact.targetPlanUnitCode).toBe('P00006');
    // 論理削除した計画単位と取引制度区分の期間は残す
    expect(nextState.planUnits[0]).toEqual(deleted);
    expect(nextState.planUnits[1].tradeSystemPeriods).toEqual([
      period('2026/12', END, 'netInput'),
    ]);
    // 論理削除した計画単位は、構成する商流販売店を数えない
    expect(membersOfPlanUnit(nextState.retailers, deleted)).toEqual([]);
  });
});

describe('編集：計画単位の移動', () => {
  it('枝番を変えると新しい計画単位へ移り、その商流販売店の商品分類が外れる', () => {
    const state = baseState();
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'update',
      id: 'a',
      draft: {
        ...draftFromRetailer(state.retailers[0]),
        branchNumberCode: '03',
        newTradeSystem: 'netFixed',
      },
      user: USER,
      now: NOW,
    });
    expect(impact.isMoved).toBe(true);
    expect(impact.sourcePlanUnitCode).toBe('P00001');
    expect(impact.targetPlanUnitCode).toBe('P00002');
    expect(impact.isNewPlanUnit).toBe(true);
    expect(impact.releasedProductClassCodes).toEqual(['01', '02']);
    expect(nextState.ownersByPlanUnit.P00001).toEqual({ '03': 'b', '04': 'c' });
    // 新しい計画単位の取引制度区分は、操作時点の年月〜計画終了月（過去の月に設定を作らない）
    expect(impact.createdPeriodRange).toEqual({
      startMonth: '2026/11',
      endMonth: END,
    });
    expect(nextState.planUnits[1].tradeSystemPeriods).toEqual([
      period('2026/11', END, 'netFixed'),
    ]);
    // 移動元の計画単位と取引制度区分は残る
    expect(nextState.planUnits[0]).toEqual(state.planUnits[0]);
  });

  it('移動先の計画単位があれば合流し、取引制度区分は移動先の値になる', () => {
    const state: MasterState = {
      ...baseState(),
      planUnits: [
        planUnit('P00001'),
        planUnit('P00002', {
          branchNumberCode: '01',
          tradeSystemPeriods: [period('2026/04', END, 'netInput')],
        }),
      ],
    };
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'update',
      id: 'b',
      draft: {
        ...draftFromRetailer(state.retailers[1]),
        branchNumberCode: '01',
      },
      user: USER,
      now: NOW,
    });
    expect(impact.isMoved).toBe(true);
    expect(impact.isNewPlanUnit).toBe(false);
    expect(impact.targetPlanUnitCode).toBe('P00002');
    expect(impact.releasedProductClassCodes).toEqual(['03']);
    expect(impact.inheritedPeriods).toEqual([
      period('2026/04', END, 'netInput'),
    ]);
    expect(nextState.planUnits).toEqual(state.planUnits);
  });

  it('移動元の構成する商流販売店が 0 件になると、移動元を論理削除する（取引制度区分の期間は残す）', () => {
    const state: MasterState = {
      retailers: [retailer('a')],
      planUnits: [planUnit('P00001')],
      ownersByPlanUnit: { P00001: { '01': 'a' } },
      privateCodeChannels: { H1: '10101' },
    };
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'update',
      id: 'a',
      draft: {
        ...draftFromRetailer(state.retailers[0]),
        departmentCode: 'D2',
        newTradeSystem: 'netInput',
      },
      user: USER,
      now: NOW,
    });
    expect(nextState.planUnits[0]).toEqual({
      ...state.planUnits[0],
      isDeleted: true,
    });
    expect(impact.deletedPlanUnitCode).toBe('P00001');
    // 論理削除するときは、移動元の商品分類の知らせを出さない
    expect(impact.sourceUnownedProductClassCodes).toEqual([]);
    expect(impact.releasedProductClassCodes).toEqual(['01']);
    expect(nextState.planUnits[1].code).toBe('P00002');
    // 論理削除した計画単位は、キーで探しても見つからない
    expect(
      findPlanUnitByKey(nextState.planUnits, {
        retailerCode: 'H1',
        tertiaryCompanyCode: '',
        departmentCode: 'D1',
        branchNumberCode: '',
      })
    ).toBeUndefined();
  });

  it('計画開始月が先の月の商流販売店を移すと、新しい計画単位の期間は計画開始月から', () => {
    expect(
      newPlanUnitPeriodRange('update', {
        planStartMonth: '2027/01',
        planEndMonth: END,
      })
    ).toEqual({ startMonth: '2027/01', endMonth: END });
    // 計画終了月が操作時点の年月より前なら、登録する期間は無い
    expect(
      newPlanUnitPeriodRange('update', {
        planStartMonth: '2026/04',
        planEndMonth: '2026/09',
      })
    ).toBeNull();
  });
});

describe('編集：計画終了月', () => {
  it('早めて計画単位の計画期間が短くなると、取引制度区分の外に出る分を短くする・無くす', () => {
    const state: MasterState = {
      retailers: [retailer('a'), retailer('b', { planEndMonth: '2026/06' })],
      planUnits: [
        planUnit('P00001', {
          tradeSystemPeriods: [
            period('2026/04', '2026/12'),
            period('2027/01', END, 'netInput'),
          ],
        }),
      ],
      ownersByPlanUnit: {},
      privateCodeChannels: { H1: '10101' },
    };
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'update',
      id: 'a',
      draft: {
        ...draftFromRetailer(state.retailers[0]),
        planEndMonth: '2026/11',
      },
      user: USER,
      now: NOW,
    });
    expect(impact.isMoved).toBe(false);
    expect(impact.alignments).toEqual([
      {
        planUnitCode: 'P00001',
        before: [
          period('2026/04', '2026/12'),
          period('2027/01', END, 'netInput'),
        ],
        after: [period('2026/04', '2026/11')],
        changes: ['shortenEnd'],
        extendedThresholds: [],
      },
    ]);
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([
      period('2026/04', '2026/11'),
    ]);
  });

  it('ほかの商流販売店の計画期間が続いていれば、短くしない', () => {
    const state = baseState();
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'update',
      id: 'a',
      draft: {
        ...draftFromRetailer(state.retailers[0]),
        planEndMonth: '2026/12',
      },
      user: USER,
      now: NOW,
    });
    expect(impact.alignments).toEqual([]);
    expect(nextState.planUnits).toEqual(state.planUnits);
    // 計画終了月を入れても商品分類は外れない（計画単位は変わらない）
    expect(nextState.ownersByPlanUnit).toEqual(state.ownersByPlanUnit);
  });

  it('延ばすと、最後の取引制度区分の期間も延びる（実販EDI実績・納価閾値も同じ値で続く。修正仕様 B の例2）', () => {
    const lastPeriod: TradeSystemPeriod = {
      ...period('2027/01', '2027/03'),
      threshold: '0.50',
    };
    const state: MasterState = {
      retailers: [retailer('a', { planEndMonth: '2027/03' })],
      planUnits: [
        planUnit('P00001', {
          tradeSystemPeriods: [period('2026/04', '2026/12'), lastPeriod],
        }),
      ],
      ownersByPlanUnit: {},
      privateCodeChannels: { H1: '10101' },
    };
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'update',
      id: 'a',
      draft: {
        ...draftFromRetailer(state.retailers[0]),
        planEndMonth: '2027/06',
      },
      user: USER,
      now: NOW,
    });
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([
      period('2026/04', '2026/12'),
      { ...lastPeriod, endMonth: '2027/06' },
    ]);
    expect(impact.alignments).toEqual([
      {
        planUnitCode: 'P00001',
        before: [period('2026/04', '2026/12'), lastPeriod],
        after: [
          period('2026/04', '2026/12'),
          { ...lastPeriod, endMonth: '2027/06' },
        ],
        changes: ['extendEnd'],
        extendedThresholds: ['0.50'],
      },
    ]);
    // 延ばせたので、未設定の期間はできない
    expect(impact.unsetTradeSystems).toEqual([]);
  });
});

describe('編集：チャネル', () => {
  it('チャネルを変えると、同じ販売店のすべての商流販売店のチャネルが変わる', () => {
    const state: MasterState = {
      ...baseState(),
      retailers: [
        retailer('a'),
        retailer('b'),
        retailer('x', { retailerCode: 'H2' }),
      ],
      planUnits: [
        planUnit('P00001'),
        planUnit('P00002', { retailerCode: 'H2' }),
      ],
      privateCodeChannels: { H1: '10101', H2: '10101' },
    };
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'update',
      id: 'a',
      draft: { ...draftFromRetailer(state.retailers[0]), channelCode: '20101' },
      user: USER,
      now: NOW,
    });
    expect(impact.channelChangeCount).toBe(1);
    expect(nextState.retailers.map((r) => r.channelCode)).toEqual([
      '20101',
      '20101',
      '10101',
    ]);
  });
});

describe('削除', () => {
  it('商流販売店を削除すると、担当していた商品分類は担当なしになる（計画単位は残る）', () => {
    const state = baseState();
    const { nextState, alignments } = simulateRetailerDelete(state, 'a');
    expect(nextState.retailers.map((r) => r.id)).toEqual(['b', 'c']);
    expect(nextState.ownersByPlanUnit.P00001).toEqual({ '03': 'b', '04': 'c' });
    expect(nextState.planUnits).toEqual(state.planUnits);
    expect(alignments).toEqual([]);
  });

  it('最後の 1 件を削除すると、計画単位を論理削除する（取引制度区分の期間は残る）', () => {
    const state: MasterState = {
      retailers: [retailer('a')],
      planUnits: [planUnit('P00001')],
      ownersByPlanUnit: { P00001: { '01': 'a' } },
      privateCodeChannels: { H1: '10101' },
    };
    const simulation = simulateRetailerDelete(state, 'a');
    expect(simulation.nextState.retailers).toEqual([]);
    expect(simulation.nextState.planUnits).toEqual([
      { ...state.planUnits[0], isDeleted: true },
    ]);
    expect(simulation.nextState.ownersByPlanUnit.P00001).toEqual({});
    expect(simulation.deletedPlanUnitCode).toBe('P00001');
  });
});

describe('計画単位の営業担当（修正仕様 11/30-1）', () => {
  it('一覧の並び順（販売店コード・三次店コード・一次店コードの昇順）で最初の商流販売店の営業担当。渡す順によらない', () => {
    const x = retailer('x', {
      tertiaryWholesalerCode: 'T2',
      primaryWholesalerCode: 'A1',
      salesRepCode: 'S1',
    });
    const y = retailer('y', {
      tertiaryWholesalerCode: 'T1',
      primaryWholesalerCode: 'A2',
      salesRepCode: 'S2',
    });
    const z = retailer('z', {
      tertiaryWholesalerCode: 'T1',
      primaryWholesalerCode: 'A1',
      salesRepCode: 'S3',
    });
    // 三次店コードが同じなら一次店コードの小さいほう
    expect(salesRepOfPlanUnit([x, y, z])).toBe('S3');
    expect(salesRepOfPlanUnit([z, y, x])).toBe('S3');
    // 三次店コードが小さいほう（一次店コードより先に比べる）
    expect(salesRepOfPlanUnit([x, y])).toBe('S2');
    // 構成する商流販売店が 0 件なら空
    expect(salesRepOfPlanUnit([])).toBe('');
  });

  it('保存したときに起きること・確認・削除の確認に、商流販売店代表の文を出さない', () => {
    const state = baseState();
    const created = simulateRetailerSave(state, {
      mode: 'create',
      id: 'new',
      draft: createDraft(),
      user: USER,
      now: NOW,
    });
    const moved = simulateRetailerSave(state, {
      mode: 'update',
      id: 'a',
      draft: {
        ...draftFromRetailer(state.retailers[0]),
        branchNumberCode: '01',
        newTradeSystem: 'netInput',
      },
      user: USER,
      now: NOW,
    });
    expect(moved.impact.isMoved).toBe(true);
    const lines = [
      ...saveImpactLines('create', created.impact),
      ...saveConfirmLines(created.impact),
      ...saveImpactLines('update', moved.impact),
      ...saveConfirmLines(moved.impact),
      ...deleteConfirmLines(simulateRetailerDelete(state, 'a')),
    ];
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.filter((l) => l.includes('代表'))).toEqual([]);
  });
});

describe('営業担当がまちまちの計画単位（調整メモ 7-1・点検の No.23・Codex の 3）', () => {
  // P00001（H1・D1・枝番なし）は a（S1）と b（S2）で営業担当がまちまち（一覧の並び順で最初は a）。P00002（H1・D1・枝番 01）は x（S9）だけ
  const mixedState = (): MasterState => ({
    retailers: [
      retailer('a'),
      retailer('b', { salesRepCode: 'S2' }),
      retailer('x', { branchNumberCode: '01', salesRepCode: 'S9' }),
    ],
    planUnits: [
      planUnit('P00001'),
      planUnit('P00002', { branchNumberCode: '01' }),
    ],
    ownersByPlanUnit: {},
    privateCodeChannels: { H1: '10101' },
  });
  const update = (state: MasterState, id: string, draft: RetailerDraft) =>
    simulateRetailerSave(state, {
      mode: 'update',
      id,
      draft,
      user: USER,
      now: NOW,
    });
  const retailerOf = (state: MasterState, id: string) => {
    const found = state.retailers.find((r) => r.id === id);
    if (!found) throw new Error(`${id} がありません`);
    return found;
  };
  // 計画単位を構成する商流販売店の営業担当（重ねない）
  const salesRepsOf = (state: MasterState, code: string) => {
    const unit = state.planUnits.find((u) => u.code === code);
    if (!unit) throw new Error(`${code} がありません`);
    return [
      ...new Set(
        membersOfPlanUnit(state.retailers, unit).map((r) => r.salesRepCode)
      ),
    ];
  };

  it('ペインを開いただけ（何も変えない）では、営業担当をそろえる文を出さない', () => {
    const state = mixedState();
    const { impact } = update(
      state,
      'a',
      draftFromRetailer(retailerOf(state, 'a'))
    );
    expect(impact.salesRepChange).toBeNull();
    expect(
      saveImpactLines('update', impact).some((l) => l.includes('営業担当も'))
    ).toBe(false);
    expect(saveConfirmLines(impact)).toEqual([]);
  });

  it('営業担当を変えずにほかの項目だけを更新すると、そろえない・確認も出さない・チェックで止まらない', () => {
    const state = mixedState();
    const a = retailerOf(state, 'a');
    const draft = { ...draftFromRetailer(a), hasAdditionalBilling: true };
    expect(validateRetailerDraft(state, 'update', draft, a, false)).toEqual([]);
    const { nextState, impact } = update(state, 'a', draft);
    expect(impact.salesRepChange).toBeNull();
    expect(saveConfirmLines(impact)).toEqual([]);
    expect(retailerOf(nextState, 'b').salesRepCode).toBe('S2');
    expect(retailerOf(nextState, 'a').hasAdditionalBilling).toBe(true);
    // まちまちのまま残る（移行データのまま。そろえるのは営業担当を変えたとき・移るときだけ）
    expect(salesRepsOf(nextState, 'P00001')).toEqual(['S1', 'S2']);
  });

  it('営業担当を変えると、同じ計画単位のほかの商流販売店もそろう（同じ営業担当かは、そろえた後の状態で確かめる）', () => {
    const state = mixedState();
    const b = retailerOf(state, 'b');
    const draft = { ...draftFromRetailer(b), salesRepCode: 'S3' };
    // 保存の前の値（a は S1）と比べて止めない
    expect(validateRetailerDraft(state, 'update', draft, b, false)).toEqual([]);
    const { nextState, impact } = update(state, 'b', draft);
    expect(impact.salesRepChange).toEqual({
      planUnitCode: 'P00001',
      count: 1,
      salesRepCode: 'S3',
    });
    expect(saveConfirmLines(impact)).toEqual([
      '計画単位 P00001 のほかの商流販売店 1件の営業担当も変わります。',
    ]);
    expect(salesRepsOf(nextState, 'P00001')).toEqual(['S3']);
    // ほかの計画単位は変えない
    expect(retailerOf(nextState, 'x').salesRepCode).toBe('S9');
  });

  it('既存の計画単位へ移ると、移動先のほかの商流販売店の営業担当がそろう', () => {
    const state = mixedState();
    const x = retailerOf(state, 'x');
    // 枝番を外して P00001 へ移す。営業担当を触っていなければ、移動先の計画単位の営業担当（一覧の並び順で最初の a の S1）が入る
    const draft = applyDraftChange(
      draftFromRetailer(x),
      { branchNumberCode: '' },
      state,
      x
    );
    expect(draft.salesRepCode).toBe('S1');
    expect(validateRetailerDraft(state, 'update', draft, x, false)).toEqual([]);
    const { nextState, impact } = update(state, 'x', draft);
    expect(impact.isMoved).toBe(true);
    expect(impact.salesRepChange).toEqual({
      planUnitCode: 'P00001',
      count: 1,
      salesRepCode: 'S1',
    });
    expect(salesRepsOf(nextState, 'P00001')).toEqual(['S1']);
    // 移る商流販売店の営業担当を利用者が選んだときは、移動先のほかの商流販売店がその社員にそろう
    const picked = update(state, 'x', { ...draft, salesRepCode: 'S9' });
    expect(picked.impact.salesRepChange?.count).toBe(2);
    expect(salesRepsOf(picked.nextState, 'P00001')).toEqual(['S9']);
  });

  // 登録で P00001 に入る入力（営業担当を触っていない。計画単位を判定すると初期値が入る）
  const createInto = (state: MasterState): RetailerDraft =>
    applyDraftChange(
      createDraft({ salesRepCode: '' }),
      { branchNumberCode: '' },
      state,
      undefined
    );
  const SALES_REP_ERROR =
    '同じ計画単位の商流販売店と営業担当が違うため、登録できません。';

  it('登録：まちまちの計画単位にも、初期値（入る計画単位の営業担当＝一覧の並び順で最初の商流販売店の営業担当）のまま登録できる。ほかの商流販売店の営業担当は変えない（調整メモ 7-10）', () => {
    const state = mixedState();
    const draft = createInto(state);
    expect(draft.salesRepCode).toBe('S1');
    expect(
      validateRetailerDraft(state, 'create', draft, undefined, false)
    ).toEqual([]);
    const { nextState, impact } = simulateRetailerSave(state, {
      mode: 'create',
      id: 'new',
      draft,
      user: USER,
      now: NOW,
    });
    expect(impact.salesRepChange).toBeNull();
    expect(retailerOf(nextState, 'b').salesRepCode).toBe('S2');
    expect(salesRepsOf(nextState, 'P00001')).toEqual(['S1', 'S2']);
  });

  it('登録：入る計画単位の営業担当と違う社員を選ぶとエラー（計画単位の中にいる社員でも）', () => {
    const state = mixedState();
    const draft = createInto(state);
    ['S2', 'S3'].forEach((salesRepCode) =>
      expect(
        validateRetailerDraft(
          state,
          'create',
          { ...draft, salesRepCode },
          undefined,
          false
        ),
        salesRepCode
      ).toEqual([SALES_REP_ERROR])
    );
  });

  it('登録：まちまちの計画単位は、一覧の並び順で最初の商流販売店の営業担当と比べる（データの並びの順によらない）', () => {
    const state: MasterState = {
      ...mixedState(),
      retailers: [
        retailer('b', { tertiaryWholesalerCode: 'T-2', salesRepCode: 'S2' }),
        retailer('a', { tertiaryWholesalerCode: 'T-1' }),
      ],
    };
    const draft = createInto(state);
    expect(draft.salesRepCode).toBe('S1');
    expect(
      validateRetailerDraft(state, 'create', draft, undefined, false)
    ).toEqual([]);
    expect(
      validateRetailerDraft(
        state,
        'create',
        { ...draft, salesRepCode: 'S2' },
        undefined,
        false
      )
    ).toEqual([SALES_REP_ERROR]);
  });

  it('登録：営業担当がそろっている計画単位は、これまでどおり（同じ社員なら通り、違えばエラー）', () => {
    const state = baseState();
    const draft = createInto(state);
    expect(draft.salesRepCode).toBe('S1');
    expect(
      validateRetailerDraft(state, 'create', draft, undefined, false)
    ).toEqual([]);
    expect(
      validateRetailerDraft(
        state,
        'create',
        { ...draft, salesRepCode: 'S3' },
        undefined,
        false
      )
    ).toEqual([SALES_REP_ERROR]);
  });
});

describe('編集ペインのチャネルの初期値（点検の No.19）', () => {
  it('プライベートコード変換マスタの値（変換マスタが正）。変換マスタに無い販売店は商流販売店マスタの値', () => {
    // 商流販売店マスタの写し（10101）が変換マスタ（12102）とずれたデータ
    const state: MasterState = {
      ...baseState(),
      privateCodeChannels: { H1: '12102' },
    };
    const a = state.retailers[0];
    const draft = draftFromRetailer(a, state);
    expect(draft.channelCode).toBe('12102');
    // チャネルを変えていない更新で「チャネルを変えます」を出さない
    const { impact } = simulateRetailerSave(state, {
      mode: 'update',
      id: 'a',
      draft,
      user: USER,
      now: NOW,
    });
    expect(impact.channelChange).toBeNull();
    expect(draftFromRetailer(a, { privateCodeChannels: {} }).channelCode).toBe(
      '10101'
    );
  });
});
