// 計画単位の計画期間が変わったときに取引制度区分の期間を合わせるテスト（修正仕様 B の B2 の例 1〜11。操作時点の年月 2026/11）。
import { describe, expect, it } from 'vitest';
import type {
  DistributionRetailer,
  MasterState,
  PlanUnit,
  RetailerDraft,
  TradeSystemPeriod,
} from './distributionRetailer.types';
import {
  deleteConfirmLines,
  saveConfirmLines,
  saveImpactLines,
} from './utilsImpactLines';
import { draftFromRetailer } from './utilsRetailerDraft';
import {
  simulateRetailerDelete,
  simulateRetailerSave,
} from './utilsRetailerSave';
import { alignPeriodsToRange } from './utilsTradeSystemAlign';

const END = '4000/12';
const USER = 'テスト利用者';
const NOW = '2026/11/29 10:00';
const OPERATION_MONTH = '2026/11';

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

const mrf = (startMonth: string, endMonth: string, threshold = '') =>
  ({
    startMonth,
    endMonth,
    tradeSystem: 'marginRateFixed',
    threshold,
  }) as TradeSystemPeriod;
const net = (startMonth: string, endMonth: string): TradeSystemPeriod => ({
  startMonth,
  endMonth,
  tradeSystem: 'netInput',
  threshold: '',
});

const planUnit = (
  code: string,
  tradeSystemPeriods: TradeSystemPeriod[],
  values: Partial<PlanUnit> = {}
): PlanUnit => ({
  code,
  retailerCode: 'H1',
  tertiaryCompanyCode: '',
  departmentCode: 'D1',
  branchNumberCode: '',
  tradeSystemPeriods,
  isDeleted: false,
  ...values,
});

const stateOf = (
  retailers: DistributionRetailer[],
  planUnits: PlanUnit[]
): MasterState => ({
  retailers,
  planUnits,
  ownersByPlanUnit: {},
  privateCodeChannels: { H1: '10101' },
});

const update = (
  state: MasterState,
  id: string,
  values: Partial<RetailerDraft>
) => {
  const target = state.retailers.find((r) => r.id === id);
  if (!target) throw new Error(id);
  return simulateRetailerSave(state, {
    mode: 'update',
    id,
    draft: {
      ...draftFromRetailer(target),
      newTradeSystem: 'netFixed',
      ...values,
    },
    user: USER,
    now: NOW,
  });
};

const create = (state: MasterState, values: Partial<DistributionRetailer>) =>
  simulateRetailerSave(state, {
    mode: 'create',
    id: 'new',
    draft: draftFromRetailer(retailer('new', values)),
    user: USER,
    now: NOW,
  });

describe('計画期間が延びたとき（終了側）', () => {
  it('例1 登録：最後の期間が前の計画期間の終わりまで続いていれば、後の終わりまで延ばす（確認は出さない）', () => {
    const state = stateOf(
      [retailer('a', { planEndMonth: '2026/12' })],
      [planUnit('P00001', [mrf('2026/04', '2026/12')])]
    );
    const { nextState, impact } = create(state, {
      planStartMonth: '2026/12',
      planEndMonth: END,
    });
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([
      mrf('2026/04', END),
    ]);
    expect(impact.alignments).toEqual([
      {
        planUnitCode: 'P00001',
        before: [mrf('2026/04', '2026/12')],
        after: [mrf('2026/04', END)],
        changes: ['extendEnd'],
        extendedThresholds: [],
      },
    ]);
    expect(saveImpactLines('create', impact)).toEqual([
      '計画単位 P00001 に入ります。取引制度区分はこの計画単位の設定を引き継ぎます。',
      '計画単位 P00001 の計画期間が延びるため、取引制度区分の期間を延ばします：マージン率固定（2026/04〜2026/12） → マージン率固定（2026/04〜4000/12）',
    ]);
    expect(saveConfirmLines(impact)).toEqual([]);
  });

  it('例2 編集：閾値つきの最後の期間を延ばすと、閾値も同じ値で続くことを知らせる（確認は出さない）', () => {
    const state = stateOf(
      [retailer('a', { planEndMonth: '2027/03' })],
      [
        planUnit('P00001', [
          mrf('2026/04', '2026/12'),
          mrf('2027/01', '2027/03', '0.50'),
        ]),
      ]
    );
    const { impact } = update(state, 'a', { planEndMonth: '2027/06' });
    expect(saveImpactLines('update', impact)).toEqual([
      '計画単位（P00001）は変わりません。',
      '計画単位 P00001 の計画期間が延びるため、取引制度区分の期間を延ばします：マージン率固定（2026/04〜2026/12）、マージン率固定（2027/01〜2027/03） → マージン率固定（2026/04〜2026/12）、マージン率固定（2027/01〜2027/06）\n延ばした期間の実販EDI実績・納価閾値は、元の期間と同じ値（0.50円）です。',
    ]);
    expect(saveConfirmLines(impact)).toEqual([]);
  });

  it('例3 最後の期間が途中で終わっている（未設定の月がある）ときは、延びた月だけに同じ内容の行を足す', () => {
    const state = stateOf(
      [retailer('a', { planEndMonth: '2027/03' })],
      [planUnit('P00001', [mrf('2026/04', '2026/12')])]
    );
    const { nextState, impact } = update(state, 'a', {
      planEndMonth: '2027/06',
    });
    // 2027/01〜2027/03 の未設定の月は埋めない
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([
      mrf('2026/04', '2026/12'),
      mrf('2027/04', '2027/06'),
    ]);
    expect(impact.alignments[0].changes).toEqual(['extendEnd']);
    // もとからの未設定の月は、この保存で新しく未設定になる月ではない
    expect(impact.unsetTradeSystems).toEqual([]);
    expect(saveConfirmLines(impact)).toEqual([]);
  });

  it('例4 期間が 1 行も無い計画単位は延ばせないので、新しく未設定になる期間を知らせる（確認も出す）', () => {
    const state = stateOf(
      [retailer('a', { planEndMonth: '2027/03' })],
      [planUnit('P00001', [])]
    );
    const { nextState, impact } = update(state, 'a', {
      planEndMonth: '2027/06',
    });
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([]);
    expect(impact.alignments).toEqual([]);
    expect(saveImpactLines('update', impact)).toEqual([
      '計画単位（P00001）は変わりません。',
      '計画単位 P00001 で取引制度区分が未設定の期間ができます：2027/04〜2027/06。計画単位ビューで設定してください。',
    ]);
    expect(saveConfirmLines(impact)).toEqual([
      '取引制度区分が未設定の期間ができます（P00001：2027/04〜2027/06）。',
    ]);
  });
});

describe('計画期間の始まりが早くなったとき（開始側）', () => {
  it('例5 登録：最初の期間の適用開始月を前へ延ばす', () => {
    const state = stateOf(
      [retailer('a', { planStartMonth: '2027/04' })],
      [planUnit('P00001', [net('2027/04', END)])]
    );
    const { nextState, impact } = create(state, {
      planStartMonth: '2027/01',
    });
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([
      net('2027/01', END),
    ]);
    expect(saveImpactLines('create', impact)).toEqual([
      '計画単位 P00001 に入ります。取引制度区分はこの計画単位の設定を引き継ぎます。',
      '計画単位 P00001 の計画期間の始まりが早くなるため、最初の取引制度区分の期間を前へ延ばします：NET入力（2027/04〜4000/12） → NET入力（2027/01〜4000/12）',
    ]);
    expect(saveConfirmLines(impact)).toEqual([]);
  });

  it('例6 編集（前倒し）：未来開始の計画開始月を早めると、最初の期間を前へ延ばす', () => {
    const state = stateOf(
      [retailer('a', { planStartMonth: '2027/04' })],
      [planUnit('P00001', [net('2027/04', END)])]
    );
    const { nextState, impact } = update(state, 'a', {
      planStartMonth: '2027/02',
    });
    expect(nextState.retailers[0].planStartMonth).toBe('2027/02');
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([
      net('2027/02', END),
    ]);
    expect(impact.alignments[0].changes).toEqual(['extendStart']);
    expect(saveConfirmLines(impact)).toEqual([]);
  });

  it('例9 編集（移動）：既存の計画単位へ移って始まりが早くなるときは、操作時点の年月から延ばす（過去の月に設定を作らない）', () => {
    const state = stateOf(
      [
        retailer('a'),
        retailer('b'),
        retailer('c', { departmentCode: 'D2', planStartMonth: '2027/04' }),
      ],
      [
        planUnit('P00003', [mrf('2026/04', END)]),
        planUnit('P00004', [net('2027/04', END)], { departmentCode: 'D2' }),
      ]
    );
    const { nextState, impact } = update(state, 'a', { departmentCode: 'D2' });
    expect(impact.isMoved).toBe(true);
    expect(impact.targetPlanUnitCode).toBe('P00004');
    expect(nextState.planUnits[1].tradeSystemPeriods).toEqual([
      net('2026/11', END),
    ]);
    // 移動元は b が残り、計画期間は変わらない
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([
      mrf('2026/04', END),
    ]);
    expect(saveImpactLines('update', impact)).toContain(
      '計画単位 P00004 の計画期間の始まりが早くなるため、最初の取引制度区分の期間を前へ延ばします：NET入力（2027/04〜4000/12） → NET入力（2026/11〜4000/12）'
    );
    // 計画単位の移動のため確認は出す（延ばすことは確認に出さない）
    expect(saveConfirmLines(impact)).toEqual([
      '計画単位が P00003 から P00004 に変わります。',
    ]);
  });
});

describe('計画期間の始まりが遅くなったとき（開始側）', () => {
  it('例7 編集（後ろ倒し）：まだ始まっていない期間だけを縮める（確認に「短くなります」を出す）', () => {
    const state = stateOf(
      [retailer('a', { planStartMonth: '2027/01' })],
      [planUnit('P00001', [mrf('2027/01', '2027/03'), net('2027/04', END)])]
    );
    const { nextState, impact } = update(state, 'a', {
      planStartMonth: '2027/05',
    });
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([
      net('2027/05', END),
    ]);
    expect(saveImpactLines('update', impact)).toEqual([
      '計画単位（P00001）は変わりません。',
      '計画単位 P00001 の計画期間の始まりが遅くなるため、まだ始まっていない取引制度区分の期間を縮めます：マージン率固定（2027/01〜2027/03）、NET入力（2027/04〜4000/12） → NET入力（2027/05〜4000/12）',
    ]);
    expect(saveConfirmLines(impact)).toEqual([
      '計画単位 P00001 の取引制度区分の期間が短くなります。',
    ]);
  });

  it('例8 編集（移動）：移動元の始まりが遅くなると、始まっている期間は残し、まだ始まっていない期間だけを縮める', () => {
    const state = stateOf(
      [retailer('a'), retailer('b', { planStartMonth: '2027/08' })],
      [
        planUnit('P00003', [
          mrf('2026/04', '2026/12'),
          net('2027/01', '2027/06'),
          mrf('2027/07', END),
        ]),
      ]
    );
    const { nextState, impact } = update(state, 'a', { departmentCode: 'D2' });
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([
      mrf('2026/04', '2026/12'),
      mrf('2027/08', END),
    ]);
    expect(impact.alignments).toHaveLength(1);
    expect(impact.alignments[0].changes).toEqual(['shrinkStart']);
    expect(saveConfirmLines(impact)).toContain(
      '計画単位 P00003 の取引制度区分の期間が短くなります。'
    );
  });

  it('例11 削除：削除で始まりが遅くなると、まだ始まっていない期間を縮め、削除の確認に「短くなります」を出す', () => {
    const state = stateOf(
      [
        retailer('a', {
          planStartMonth: '2026/12',
          planEndMonth: '2027/06',
          isInUse: false,
        }),
        retailer('b', { planStartMonth: '2027/01' }),
      ],
      [planUnit('P00005', [mrf('2026/12', END)])]
    );
    const simulation = simulateRetailerDelete(state, 'a');
    expect(simulation.nextState.planUnits[0].tradeSystemPeriods).toEqual([
      mrf('2027/01', END),
    ]);
    expect(deleteConfirmLines(simulation)).toEqual([
      '計画単位 P00005 の取引制度区分の期間が短くなります。',
    ]);
  });
});

describe('開始側と終了側が同時に変わるとき', () => {
  it('例10 先に終了側、次に開始側を当て、文は 1 つにまとめる', () => {
    const state = stateOf(
      [
        retailer('a', {
          planStartMonth: '2027/04',
          planEndMonth: '2027/12',
        }),
      ],
      [planUnit('P00001', [mrf('2027/04', '2027/12')])]
    );
    const { nextState, impact } = update(state, 'a', {
      planStartMonth: '2027/02',
      planEndMonth: '2028/03',
    });
    expect(nextState.planUnits[0].tradeSystemPeriods).toEqual([
      mrf('2027/02', '2028/03'),
    ]);
    expect(impact.alignments[0].changes).toEqual(['extendEnd', 'extendStart']);
    expect(saveImpactLines('update', impact)).toContain(
      '計画単位 P00001 の計画期間が変わるため、取引制度区分の期間を合わせます：マージン率固定（2027/04〜2027/12） → マージン率固定（2027/02〜2028/03）'
    );
    expect(saveConfirmLines(impact)).toEqual([]);
  });
});

describe('期間を合わせる計算（alignPeriodsToRange）', () => {
  it('前の開始月が操作時点の年月より前なら、始まりが早くなっても設定を作らない', () => {
    const result = alignPeriodsToRange(
      [mrf('2026/04', END)],
      { startMonth: '2026/04', endMonth: END },
      { startMonth: '2025/10', endMonth: END },
      OPERATION_MONTH
    );
    expect(result.changes).toEqual([]);
    expect(result.periods).toEqual([mrf('2026/04', END)]);
  });

  it('延びた月の手前に未設定の月があるときは、後ろで最初の期間と同じ内容の行を足す', () => {
    const result = alignPeriodsToRange(
      [mrf('2027/06', END, '1.00')],
      { startMonth: '2027/04', endMonth: END },
      { startMonth: '2027/01', endMonth: END },
      OPERATION_MONTH
    );
    // 2027/04〜2027/05 は利用者が空けた未設定の月なので、延びた月（2027/01〜2027/03）だけを足す
    expect(result.periods).toEqual([
      mrf('2027/01', '2027/03', '1.00'),
      mrf('2027/06', END, '1.00'),
    ]);
    expect(result.extendedThresholds).toEqual(['1.00']);
  });

  it('始まりが遅くなっても、当月（操作時点の年月）に始まる期間は縮めない（調整メモ §6。当月の計画が使っているため）', () => {
    const result = alignPeriodsToRange(
      [mrf('2026/11', '2026/12'), net('2027/01', END)],
      { startMonth: '2026/11', endMonth: END },
      { startMonth: '2027/02', endMonth: END },
      OPERATION_MONTH
    );
    // 当月に始まる 2026/11〜2026/12 は残し、翌月以降に始まる NET入力だけを縮める
    expect(result.periods).toEqual([
      mrf('2026/11', '2026/12'),
      net('2027/02', END),
    ]);
    expect(result.changes).toEqual(['shrinkStart']);
  });

  it('期間が 1 行も無いときは変えない', () => {
    expect(
      alignPeriodsToRange(
        [],
        { startMonth: '2026/04', endMonth: '2027/03' },
        { startMonth: '2026/04', endMonth: END },
        OPERATION_MONTH
      )
    ).toEqual({ periods: [], changes: [], extendedThresholds: [] });
  });
});
