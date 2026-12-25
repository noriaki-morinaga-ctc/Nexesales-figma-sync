// 一覧の行・絞り込み、入力チェック、枝番、月別バーのテスト（初期データを使う。操作時点の年月は 2026/11）。
import { describe, expect, it } from 'vitest';
import type {
  ListCriteria,
  MasterState,
  RetailerDraft,
} from './distributionRetailer.types';
import {
  activeMemberCount,
  branchNumberUseCount,
  buildListRows,
  buildMonthBarCells,
  buildPlanUnitMemberRows,
  nextBranchNumberCode,
  nextBranchNumberName,
  planUnitCountLabel,
  retailerKeyLabel,
  validateBranchNumberName,
  validateRetailerDraft,
} from './utils';
import {
  applyDraftChange,
  canJudgePlanUnit,
  draftFromRetailer,
  emptyRetailerDraft,
  isSameDraft,
  isVendingDraft,
  privateCodeChannelOf,
} from './utilsRetailerDraft';
import {
  deleteConfirmLines,
  needsNewTradeSystem,
  saveConfirmLines,
  saveImpactLines,
} from './utilsImpactLines';
import { tradeSystemHistoryLines } from './utilsTradeSystemPeriods';
import { PRODUCT_CLASS_OPTIONS } from './constants';
// このファイルのテストは、業務シナリオ用の初期データ（dr-001〜dr-025、P00001〜P00009）で確かめる。
// 実データから写した行を含む初期データ全体の決まりは mockDataGenerator.test.ts で確かめる
import {
  INITIAL_BRANCH_NUMBERS,
  INITIAL_PRIVATE_CODE_CHANNELS,
  SCENARIO_OWNERS as INITIAL_OWNERS,
  SCENARIO_PLAN_UNITS as INITIAL_PLAN_UNITS,
  SCENARIO_RETAILERS as INITIAL_RETAILERS,
} from '@/mocks/master/distribution-retailer-master/mockData';
import {
  OTHER_RETAILER_CODE,
  PRIMARY_WHOLESALER_OPTIONS,
  RETAILER_OPTIONS,
  TERTIARY_WHOLESALER_OPTIONS,
  channelOptionsForRetailer,
  departmentCodeOfTerminalOrg,
  nameOf,
  officeCodeOfTerminalOrg,
  tradeRouteCandidates,
} from './masterOptions';
import {
  activePlanUnitsOf,
  isVendingChannel,
  membersOfPlanUnit,
  planUnitOfRetailer,
  planUnitRangeOf,
} from './utilsPlanUnit';
import {
  simulateRetailerDelete,
  simulateRetailerSave,
} from './utilsRetailerSave';

const state: MasterState = {
  retailers: INITIAL_RETAILERS,
  planUnits: INITIAL_PLAN_UNITS,
  ownersByPlanUnit: INITIAL_OWNERS,
  privateCodeChannels: INITIAL_PRIVATE_CODE_CHANNELS,
};

const criteria = (values: Partial<ListCriteria> = {}): ListCriteria => ({
  baseMonth: '2026/11',
  isAllPeriods: false,
  retailerCodes: [],
  tertiaryWholesalerCodes: [],
  primaryWholesalerCodes: [],
  channelCodes: [],
  officeCodes: [],
  departmentCodes: [],
  salesRepCodes: [],
  tradeSystemKeys: [],
  ...values,
});

const rowsOf = (values: Partial<ListCriteria> = {}) =>
  buildListRows(state, INITIAL_BRANCH_NUMBERS, criteria(values));

describe('初期データ', () => {
  it('手売りの商流販売店は、すべて計画単位に当たる', () => {
    INITIAL_RETAILERS.forEach((retailer) => {
      const unit = planUnitOfRetailer(INITIAL_PLAN_UNITS, retailer);
      const hasUnit = !isVendingChannel(retailer.channelCode);
      expect(unit !== undefined, retailer.id).toBe(hasUnit);
    });
  });

  it('一次店・三次店・販売店の組は重複しない', () => {
    const keys = INITIAL_RETAILERS.map(
      (r) =>
        `${r.primaryWholesalerCode}|${r.tertiaryWholesalerCode}|${r.retailerCode}`
    );
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('P00001 は 3 件で、商品分類をすべて割り当て済み', () => {
    const unit = INITIAL_PLAN_UNITS[0];
    expect(membersOfPlanUnit(INITIAL_RETAILERS, unit)).toHaveLength(3);
    expect(Object.keys(INITIAL_OWNERS.P00001)).toHaveLength(
      PRODUCT_CLASS_OPTIONS.length
    );
  });

  it('商品分類の担当は、その計画単位を構成する商流販売店だけ', () => {
    INITIAL_PLAN_UNITS.forEach((unit) => {
      const memberIds = membersOfPlanUnit(INITIAL_RETAILERS, unit).map(
        (r) => r.id
      );
      Object.values(INITIAL_OWNERS[unit.code] ?? {}).forEach((ownerId) => {
        expect(memberIds, unit.code).toContain(ownerId);
      });
    });
  });

  it('取引制度区分の期間は、計画単位の計画期間の終わりを超えない', () => {
    INITIAL_PLAN_UNITS.forEach((unit) => {
      const range = planUnitRangeOf(membersOfPlanUnit(INITIAL_RETAILERS, unit));
      unit.tradeSystemPeriods.forEach((p) => {
        expect(p.endMonth <= (range?.endMonth ?? ''), unit.code).toBe(true);
      });
    });
  });

  it('その他販売店は、三次店企業ごとに計画単位が分かれる', () => {
    const units = INITIAL_PLAN_UNITS.filter(
      (u) => u.retailerCode === OTHER_RETAILER_CODE
    );
    expect(units.map((u) => u.tertiaryCompanyCode)).toEqual([
      '30000001',
      '30000002',
    ]);
  });
});

describe('一覧の行', () => {
  it('事業場・部署は末端組織から採算組織マスタの階層をたどって出し、検索の絞り込みにも使う（Q-12）', () => {
    const target = INITIAL_RETAILERS[0];
    const officeCode = officeCodeOfTerminalOrg(target.terminalOrgCode);
    const departmentCode = departmentCodeOfTerminalOrg(target.terminalOrgCode);
    expect(departmentCode).not.toBe('');
    // 保存済みの事業場・部署が空でも（保存するのは末端組織だけ）、一覧には階層から求めた値が出る
    const stripped: MasterState = {
      ...state,
      retailers: state.retailers.map((r) =>
        r.id === target.id ? { ...r, officeCode: '', departmentCode: '' } : r
      ),
    };
    const rows = buildListRows(
      stripped,
      INITIAL_BRANCH_NUMBERS,
      criteria({ isAllPeriods: true, departmentCodes: [departmentCode] })
    );
    const row = rows.find((r) => r.id === target.id);
    expect(row?.officeCode).toBe(officeCode);
    expect(row?.departmentCode).toBe(departmentCode);
  });

  it('論理削除した計画単位は一覧に出さない（最後の 1 件を移した計画単位のコードが一覧から消える。Q-14）', () => {
    // 1 件だけの計画単位の商流販売店を削除すると、計画単位は論理削除される
    const single = INITIAL_PLAN_UNITS.find(
      (u) => membersOfPlanUnit(INITIAL_RETAILERS, u).length === 1
    );
    expect(single).toBeDefined();
    if (!single) return;
    const [member] = membersOfPlanUnit(INITIAL_RETAILERS, single);
    const deleted = simulateRetailerDelete(state, member.id);
    expect(deleted.deletedPlanUnitCode).toBe(single.code);
    const rows = buildListRows(
      deleted.nextState,
      INITIAL_BRANCH_NUMBERS,
      criteria({ isAllPeriods: true })
    );
    expect(rows.some((r) => r.planUnitCode === single.code)).toBe(false);
    expect(
      activePlanUnitsOf(deleted.nextState.planUnits).some(
        (u) => u.code === single.code
      )
    ).toBe(false);
  });

  it('全期間表示がオフのときは、計画期間に表示基準月を含む行だけ', () => {
    const shown = rowsOf();
    // 計画終了月が 2026/09・2026/06 の 2 件は出ない
    expect(shown).toHaveLength(INITIAL_RETAILERS.length - 2);
    expect(shown.some((r) => r.isOutOfPeriod)).toBe(false);
  });

  it('全期間表示がオンのときは全行を出し、期間の外の行に印が付く', () => {
    const shown = rowsOf({ isAllPeriods: true });
    expect(shown).toHaveLength(INITIAL_RETAILERS.length);
    expect(shown.filter((r) => r.isOutOfPeriod).map((r) => r.id)).toEqual([
      'dr-006',
      'dr-017',
    ]);
  });

  it('取引制度区分は表示基準月の時点の値。設定が無ければ未設定、自販機は対象外', () => {
    const byId = (id: string, baseMonth = '2026/11') =>
      rowsOf({ baseMonth, isAllPeriods: true }).find((r) => r.id === id);
    expect(byId('dr-004')?.tradeSystemLabel).toBe('マージン率固定');
    expect(byId('dr-004', '2027/01')?.tradeSystemLabel).toBe('NET入力');
    expect(byId('dr-007')?.tradeSystemLabel).toBe('未設定');
    expect(byId('dr-021')?.tradeSystemLabel).toBe('対象外');
    expect(byId('dr-004')?.tradeSystemHistory).toBe(
      'マージン率固定（2026/04〜2026/12）\nNET入力（2027/01〜4000/12）'
    );
  });

  it('計画単位コードと件数。自販機は計画単位を持たない', () => {
    const shown = rowsOf();
    const first = shown.find((r) => r.id === 'dr-001');
    expect(first?.planUnitCode).toBe('P00001');
    expect(first && planUnitCountLabel(first)).toBe('3件');
    // P00002 は 3 件のうち 1 件が期間の外で出ていない
    const partial = shown.find((r) => r.id === 'dr-004');
    expect(partial && planUnitCountLabel(partial)).toBe('2/3件');
    expect(shown.find((r) => r.id === 'dr-021')?.planUnitCode).toBe('');
  });

  it('検索条件で一部しか出ていない計画単位は、件数が「出ている件数/全件」になる', () => {
    const shown = rowsOf({ tertiaryWholesalerCodes: ['10863241'] });
    const row = shown.find((r) => r.id === 'dr-001');
    expect(row && planUnitCountLabel(row)).toBe('1/3件');
  });

  it('商品分類は扱う分類に〇。自販機は対象外', () => {
    const shown = rowsOf();
    const first = shown.find((r) => r.id === 'dr-001');
    expect(first?.productClassMarks['01']).toBe('〇');
    expect(first?.productClassMarks['08']).toBe('');
    expect(shown.find((r) => r.id === 'dr-021')?.productClassMarks['01']).toBe(
      '対象外'
    );
  });

  it('三次店企業は、販売店が「その他販売店」のときだけ出す', () => {
    const shown = rowsOf();
    expect(shown.find((r) => r.id === 'dr-018')?.tertiaryCompanyName).toBe(
      '三次店企業Ａ'
    );
    expect(shown.find((r) => r.id === 'dr-001')?.tertiaryCompanyCode).toBe('');
  });

  it('枝番は名称を出す（枝番なしは空）', () => {
    const shown = rowsOf();
    expect(shown.find((r) => r.id === 'dr-009')?.branchNumberName).toBe('①');
    expect(shown.find((r) => r.id === 'dr-012')?.branchNumberName).toBe('');
  });

  it('検索条件：項目の中は OR、項目どうしは AND。未選択は条件なし', () => {
    expect(
      rowsOf({ retailerCodes: ['21100684', '21100695'] }).map((r) => r.id)
    ).toEqual(['dr-001', 'dr-002', 'dr-003', 'dr-004', 'dr-005']);
    expect(
      rowsOf({
        retailerCodes: ['21100684', '21100695'],
        primaryWholesalerCodes: ['10888062'],
      }).map((r) => r.id)
    ).toEqual(['dr-003', 'dr-005']);
    expect(rowsOf({ channelCodes: ['70401'] })).toHaveLength(3);
  });

  it('検索条件：取引制度区分は表示基準月の時点の値で絞る（未設定も選べる）', () => {
    expect(rowsOf({ tradeSystemKeys: ['unset'] }).map((r) => r.id)).toEqual([
      'dr-007',
      'dr-008',
    ]);
    // 対象外（自販機）は、取引制度区分を選ぶと出ない
    expect(
      rowsOf({ tradeSystemKeys: ['netFixed'] }).every(
        (r) => r.tradeSystemLabel === 'NET固定'
      )
    ).toBe(true);
  });
});

describe('計画単位ビュー', () => {
  const unit = INITIAL_PLAN_UNITS[1];
  const members = membersOfPlanUnit(INITIAL_RETAILERS, unit);

  it('構成する商流販売店の行（全期間表示がオフのときは期間内だけ）', () => {
    expect(buildPlanUnitMemberRows(members, '2026/11', false)).toHaveLength(2);
    const all = buildPlanUnitMemberRows(members, '2026/11', true);
    expect(all).toHaveLength(3);
    expect(all.find((r) => r.id === 'dr-006')?.isOutOfPeriod).toBe(true);
    expect(activeMemberCount(INITIAL_RETAILERS, unit, '2026/11')).toBe(2);
  });

  it('月別バー：区分・未設定・計画期間の外と、その月に計画期間内の件数', () => {
    const cells = buildMonthBarCells(
      '2026/02',
      planUnitRangeOf(members),
      unit.tradeSystemPeriods,
      members,
      '2026/11'
    );
    expect(cells).toHaveLength(24);
    const cell = (month: string) => cells.find((c) => c.month === month);
    expect(cell('2026/03')?.state).toBe('outside');
    expect(cell('2026/04')?.state).toBe('marginRateFixed');
    expect(cell('2026/04')?.activeCount).toBe(3);
    expect(cell('2026/10')?.activeCount).toBe(2);
    expect(cell('2026/11')?.isBaseMonth).toBe(true);
    expect(cell('2027/01')?.state).toBe('netInput');
  });

  it('月別バー：設定の無い月は未設定', () => {
    const target = INITIAL_PLAN_UNITS[2];
    const cells = buildMonthBarCells(
      '2026/06',
      planUnitRangeOf(membersOfPlanUnit(INITIAL_RETAILERS, target)),
      target.tradeSystemPeriods,
      membersOfPlanUnit(INITIAL_RETAILERS, target),
      '2026/11'
    );
    expect(
      cells.filter((c) => c.state === 'unset').map((c) => c.month)
    ).toEqual([
      '2026/10',
      '2026/11',
      '2026/12',
      '2027/01',
      '2027/02',
      '2027/03',
    ]);
  });

  it('取引制度区分の全期間の表示', () => {
    expect(tradeSystemHistoryLines(unit.tradeSystemPeriods)).toEqual([
      'マージン率固定（2026/04〜2026/12）',
      'NET入力（2027/01〜4000/12）',
    ]);
  });
});

describe('登録・編集ペインの入力チェック', () => {
  // 既存の計画単位 P00001 に入る、チェックを通る入力
  const validDraft = (values: Partial<RetailerDraft> = {}): RetailerDraft => ({
    ...emptyRetailerDraft(),
    retailerCode: '21100684',
    channelCode: '10101',
    tertiaryWholesalerCode: '10863223',
    primaryWholesalerCode: '10888030',
    officeCode: '10000623',
    departmentCode: '10002986',
    terminalOrgCode: '10005004',
    salesRepCode: '5172736',
    beverageBusiness: 'common',
    planStartMonth: '2026/12',
    ...values,
  });
  const check = (
    draft: RetailerDraft,
    isTradeSystemRequired = false
  ): string[] =>
    validateRetailerDraft(
      state,
      'create',
      draft,
      undefined,
      isTradeSystemRequired
    );

  it('必須の項目が空だとエラー', () => {
    const errors = check(emptyRetailerDraft());
    expect(errors).toContain('販売店を入力してください。');
    expect(errors).toContain('チャネルを入力してください。');
    expect(errors).toContain('三次店を入力してください。');
    expect(errors).toContain('一次店を入力してください。');
    expect(errors).toContain('部署を入力してください。');
    expect(errors).toContain('飲料事業区分を入力してください。');
    expect(errors).toContain('計画開始月を入力してください。');
    expect(check(validDraft())).toEqual([]);
  });

  it('同じ 一次店・三次店・販売店 の商流販売店は登録できない', () => {
    expect(
      check(
        validDraft({
          tertiaryWholesalerCode: '10863241',
          primaryWholesalerCode: '10888030',
        })
      )
    ).toEqual([
      '一次店・三次店・販売店が同一の商流販売店が既に存在するため、登録できません。',
    ]);
  });

  it('プライベートコード変換マスタにある販売店は、変換マスタのチャネルで登録する（画面では入力不可のため起きない）', () => {
    expect(privateCodeChannelOf(state, '21100684')).toBe('10101');
    expect(check(validDraft({ channelCode: '12102' }))).toEqual([
      'チャネルがプライベートコード変換マスタの値と違うため、登録できません。',
    ]);
  });

  it('チャネルの 手売り／自販機 の区分と販売店の種別が合わないとエラー（画面では候補を絞るため起きない）', () => {
    expect(check(validDraft({ channelCode: '70401' }))).toContain(
      'チャネル「オペ／全国」は、販売店の種別に合うチャネルではありません。'
    );
    expect(
      check(validDraft({ retailerCode: '27000012', channelCode: '10101' }))
    ).toContain(
      'チャネル「ＳＭ／全国」は、販売店の種別に合うチャネルではありません。'
    );
  });

  it('自販機は、同じ 一次店・三次店 のレコードがあれば登録できない', () => {
    expect(
      check(
        validDraft({
          retailerCode: '27000012',
          channelCode: '70401',
          tertiaryWholesalerCode: '10870011',
          primaryWholesalerCode: '10890011',
        })
      )
    ).toEqual([
      '一次店・三次店が同一の自販機の商流販売店が既に存在するため、登録できません。',
    ]);
  });

  it('計画開始月は操作時点の年月以降、計画終了月は計画開始月以降', () => {
    expect(check(validDraft({ planStartMonth: '2026/10' }))).toEqual([
      '計画開始月は操作時点の年月（2026/11）以上にしてください。',
    ]);
    expect(
      check(validDraft({ planStartMonth: '2027/04', planEndMonth: '2027/03' }))
    ).toEqual(['計画終了月は計画開始月以上にしてください。']);
  });

  it('新しい計画単位になるときは取引制度区分が必須', () => {
    const draft = validDraft({ branchNumberCode: '003' });
    expect(check(draft, true)).toEqual(['取引制度区分を入力してください。']);
    expect(check({ ...draft, newTradeSystem: 'netInput' }, true)).toEqual([]);
  });

  it('編集：計画終了月を変えるときは前月以降', () => {
    const original = INITIAL_RETAILERS[0];
    const edit = (planEndMonth: string) =>
      validateRetailerDraft(
        state,
        'update',
        { ...draftFromRetailer(original), planEndMonth },
        original,
        false
      );
    expect(edit('2026/10')).toEqual([]);
    expect(edit('2026/09')).toEqual([
      '計画終了月は前月（2026/10）以上にしてください。',
    ]);
    // 計画終了月がすでに過去の商流販売店も、計画終了月を変えなければ更新できる
    const ended = INITIAL_RETAILERS.find((r) => r.id === 'dr-017');
    expect(
      ended &&
        validateRetailerDraft(
          state,
          'update',
          { ...draftFromRetailer(ended), isKeyCustomer: true },
          ended,
          false
        )
    ).toEqual([]);
  });

  it('未保存の入力の判定', () => {
    const draft = emptyRetailerDraft();
    expect(isSameDraft(draft, emptyRetailerDraft())).toBe(true);
    expect(isSameDraft(draft, { ...draft, isKeyCustomer: true })).toBe(false);
  });
});

describe('枝番', () => {
  it('コードは連番で採番し、名称の初期値は次の記号', () => {
    expect(nextBranchNumberCode(INITIAL_BRANCH_NUMBERS)).toBe('011');
    expect(nextBranchNumberName(INITIAL_BRANCH_NUMBERS)).toBe('⑪');
  });

  it('名称は必須・重複不可・全角 20 文字まで', () => {
    expect(validateBranchNumberName(' ', INITIAL_BRANCH_NUMBERS, '')).toBe(
      '枝番を入力してください。'
    );
    expect(validateBranchNumberName('①', INITIAL_BRANCH_NUMBERS, '')).toBe(
      '名称が同一の枝番が既に存在するため、登録できません。'
    );
    expect(validateBranchNumberName('②', INITIAL_BRANCH_NUMBERS, '001')).toBe(
      '名称が同一の枝番が既に存在するため、更新できません。'
    );
    // 自分自身の名称のままなら重複にしない
    expect(validateBranchNumberName('①', INITIAL_BRANCH_NUMBERS, '001')).toBe(
      ''
    );
    expect(
      validateBranchNumberName('あ'.repeat(21), INITIAL_BRANCH_NUMBERS, '')
    ).toBe('枝番は全角20文字以内で入力してください。');
    expect(
      validateBranchNumberName('あ'.repeat(20), INITIAL_BRANCH_NUMBERS, '')
    ).toBe('');
  });

  it('枝番を使っている商流販売店の件数', () => {
    expect(branchNumberUseCount(INITIAL_RETAILERS, '001')).toBe(2);
    expect(branchNumberUseCount(INITIAL_RETAILERS, '003')).toBe(0);
  });
});

describe('表示用の文字', () => {
  it('削除の確認に出す業務キー（一次店・三次店・販売店）', () => {
    const target = INITIAL_RETAILERS[0];
    expect(retailerKeyLabel(target)).toBe(
      [
        nameOf(PRIMARY_WHOLESALER_OPTIONS, target.primaryWholesalerCode),
        nameOf(TERTIARY_WHOLESALER_OPTIONS, target.tertiaryWholesalerCode),
        nameOf(RETAILER_OPTIONS, target.retailerCode),
      ].join('／')
    );
  });
});

describe('登録・編集ペインの入力の連動', () => {
  it('販売店を選ぶと、プライベートコード変換マスタのチャネルを自動で設定する', () => {
    const next = applyDraftChange(
      emptyRetailerDraft(),
      { retailerCode: '21100684' },
      state,
      undefined
    );
    expect(next.channelCode).toBe('10101');
    // 変換マスタに無い販売店は、チャネルを空にして選ばせる（前の販売店のチャネルを残さない）
    expect(
      applyDraftChange(next, { retailerCode: '21100769' }, state, undefined)
        .channelCode
    ).toBe('');
  });

  it('一次店・三次店が決まると、商流の候補が 1 件なら自動で決まる。2 件以上なら選ぶ', () => {
    const single = applyDraftChange(
      { ...emptyRetailerDraft(), tertiaryWholesalerCode: '10863241' },
      { primaryWholesalerCode: '10888030' },
      state,
      undefined
    );
    expect(single.tradeRouteCode).toBe('TR-10888030-10863241');
    const multiple = applyDraftChange(
      { ...emptyRetailerDraft(), tertiaryWholesalerCode: '10863223' },
      { primaryWholesalerCode: '10888062' },
      state,
      undefined
    );
    expect(multiple.tradeRouteCode).toBe('');
  });

  it('二次店の候補は二次店ごとに 1 つ。同じ二次店で商流が複数あるときは、コードが最も小さい商流を使う（三次店担当者は出さない）', () => {
    // 二次店Ａ の商流は 3 つ（TR0101・TR0103 は四次店が違う、TR0104 は三次店担当者が違う）あるが、候補に出すのは小さい TR0101 だけ
    expect(tradeRouteCandidates('10888062', '10863223')).toEqual([
      { code: 'TR0101', name: '二次店Ａ' },
      { code: 'TR0102', name: '二次店Ｂ' },
    ]);
    // 商流マスタに登録の無い組合せは、二次店なしの 1 件に決まる（モック）
    expect(tradeRouteCandidates('10888030', '10863241')).toEqual([
      { code: 'TR-10888030-10863241', name: '（二次店なし）' },
    ]);
    // 一次店・三次店がそろうまでは候補なし
    expect(tradeRouteCandidates('', '10863241')).toEqual([]);
  });

  it('部署を選ぶと事業場を自動で設定し、候補が 1 件の末端組織を自動で選ぶ', () => {
    const next = applyDraftChange(
      emptyRetailerDraft(),
      { departmentCode: '10002986' },
      state,
      undefined
    );
    expect(next.officeCode).toBe('10000623');
    expect(next.terminalOrgCode).toBe('10005004');
  });

  it('事業場を変えると、配下でなくなった部署・末端組織を消す', () => {
    const start = applyDraftChange(
      emptyRetailerDraft(),
      { terminalOrgCode: '10005002' },
      state,
      undefined
    );
    expect(start.departmentCode).toBe('10002984');
    expect(start.officeCode).toBe('10000621');
    // 北海道支社は部署が 2 つあるため、事業場を選んだだけでは部署は決まらない
    const sameOffice = applyDraftChange(
      emptyRetailerDraft(),
      { officeCode: '10000621' },
      state,
      undefined
    );
    expect(sameOffice.departmentCode).toBe('');
    const moved = applyDraftChange(
      start,
      { officeCode: '10000623' },
      state,
      undefined
    );
    expect(moved.departmentCode).toBe('10002986');
    expect(moved.terminalOrgCode).toBe('10005004');
  });

  it('チャネルの候補は販売店の種別で絞る（オペレータは自販機のチャネル、それ以外は手売りのチャネル）', () => {
    expect(channelOptionsForRetailer('27000011').map((o) => o.code)).toEqual([
      '70401',
      '70403',
      '704ZZ',
      '79Z08',
    ]);
    expect(
      channelOptionsForRetailer('21100684').map((o) => o.code)
    ).not.toContain('70401');
    // 販売店が未選択なら全件
    expect(channelOptionsForRetailer('')).toHaveLength(21);
    // 自販機のチャネルなら、入力値は自販機（手売りだけの項目を初期値に戻す）
    const vending = applyDraftChange(
      {
        ...emptyRetailerDraft(),
        branchNumberCode: '001',
      },
      { channelCode: '70403' },
      state,
      undefined
    );
    expect(isVendingDraft(vending)).toBe(true);
    expect(vending.branchNumberCode).toBe('');
  });

  it('チャネルを自販機にすると、手売りだけの項目を初期値に戻す', () => {
    const next = applyDraftChange(
      {
        ...emptyRetailerDraft(),
        branchNumberCode: '001',
        hasAdditionalBilling: true,
        isCenterFeeTarget: true,
        newTradeSystem: 'netInput',
      },
      { channelCode: '70401' },
      state,
      undefined
    );
    expect(next.branchNumberCode).toBe('');
    expect(next.hasAdditionalBilling).toBe(false);
    expect(next.isCenterFeeTarget).toBe(false);
    expect(next.newTradeSystem).toBe('');
  });

  it('計画単位を判定できるだけの入力がそろったか', () => {
    const draft = emptyRetailerDraft();
    expect(canJudgePlanUnit(draft)).toBe(false);
    const direct = { ...draft, retailerCode: '21100684', channelCode: '10101' };
    expect(canJudgePlanUnit(direct)).toBe(false);
    expect(canJudgePlanUnit({ ...direct, departmentCode: '10002986' })).toBe(
      true
    );
    // チャネルは要らない（販売店・部署だけで判定できる。修正仕様 B の B1）
    expect(
      canJudgePlanUnit({
        ...direct,
        channelCode: '',
        departmentCode: '10002986',
      })
    ).toBe(true);
    // オペレータの販売店で、チャネルが未選択なら判定しない
    expect(
      canJudgePlanUnit({
        ...draft,
        retailerCode: '27000011',
        departmentCode: '10002984',
      })
    ).toBe(false);
    // その他販売店は、三次店（三次店企業）が決まるまで判定できない
    const other = {
      ...direct,
      retailerCode: OTHER_RETAILER_CODE,
      departmentCode: '10002984',
    };
    expect(canJudgePlanUnit(other)).toBe(false);
    expect(
      canJudgePlanUnit({ ...other, tertiaryWholesalerCode: '10870011' })
    ).toBe(true);
    // 自販機は計画単位を持たない（部署が無くても判定できる）
    expect(canJudgePlanUnit({ ...direct, channelCode: '70401' })).toBe(true);
  });
});

describe('保存したときに起きることの表示', () => {
  const save = (mode: 'create' | 'update', id: string, draft: RetailerDraft) =>
    simulateRetailerSave(state, {
      mode,
      id,
      draft,
      user: 'テスト利用者',
      now: '2026/11/18 10:00',
    }).impact;
  const newDraft = (values: Partial<RetailerDraft> = {}): RetailerDraft => ({
    ...emptyRetailerDraft(),
    retailerCode: '21100684',
    channelCode: '10101',
    tertiaryWholesalerCode: '10863223',
    primaryWholesalerCode: '10888030',
    officeCode: '10000623',
    departmentCode: '10002986',
    terminalOrgCode: '10005004',
    salesRepCode: '5172736',
    beverageBusiness: 'common',
    planStartMonth: '2026/12',
    ...values,
  });

  it('登録：既存の計画単位に入るときは確認を出さない', () => {
    const impact = save('create', 'new', newDraft());
    expect(saveImpactLines('create', impact)).toEqual([
      '計画単位 P00001 に入ります。取引制度区分はこの計画単位の設定を引き継ぎます。',
    ]);
    expect(saveConfirmLines(impact)).toEqual([]);
  });

  it('登録：新しい計画単位で、計画開始月がまだ空のときも取引制度区分を選ぶ', () => {
    const impact = save(
      'create',
      'new',
      newDraft({ branchNumberCode: '003', planStartMonth: '' })
    );
    expect(impact.isPlanPeriodEntered).toBe(false);
    expect(needsNewTradeSystem(impact)).toBe(true);
    expect(saveImpactLines('create', impact)).toEqual([
      '新しい計画単位を作ります（計画単位コードは登録時に採番）。取引制度区分は、選んだ値を 計画開始月〜計画終了月 で登録します。',
      '商品分類は、すべてこの商流販売店の担当にした状態で始めます。',
    ]);
  });

  it('編集：計画終了月が操作時点の年月より前の商流販売店を移すと、取引制度区分は登録しない', () => {
    // dr-017 は 2026/06 で終わっている。枝番を変えて新しい計画単位へ移す
    const target = INITIAL_RETAILERS.find((r) => r.id === 'dr-017');
    if (!target) throw new Error('初期データに dr-017 がありません');
    const impact = save('update', target.id, {
      ...draftFromRetailer(target),
      branchNumberCode: '003',
    });
    expect(impact.isNewPlanUnit).toBe(true);
    expect(impact.createdPeriodRange).toBeNull();
    expect(needsNewTradeSystem(impact)).toBe(false);
    expect(saveImpactLines('update', impact)[2]).toBe(
      '移動先は新しい計画単位です（計画単位コードは更新時に採番）。計画終了月が操作時点の年月より前のため、取引制度区分は登録しません。'
    );
  });

  it('登録：新しい計画単位になるとき', () => {
    const impact = save(
      'create',
      'new',
      newDraft({ branchNumberCode: '003', newTradeSystem: 'netInput' })
    );
    expect(saveImpactLines('create', impact)).toEqual([
      '新しい計画単位を作ります（計画単位コードは登録時に採番）。取引制度区分は、選んだ値を 2026/12〜4000/12 で登録します。',
      '商品分類は、すべてこの商流販売店の担当にした状態で始めます。',
    ]);
    expect(saveConfirmLines(impact)).toEqual([]);
  });

  it('編集：枝番を変えると計画単位の移動になり、確認に要点を出す', () => {
    // P00006（枝番なし）の dr-015 を枝番③へ移す。商品分類 11〜16 の 6 件が外れる
    const target = INITIAL_RETAILERS.find((r) => r.id === 'dr-015');
    if (!target) throw new Error('初期データに dr-015 がありません');
    const impact = save('update', target.id, {
      ...draftFromRetailer(target),
      branchNumberCode: '003',
      newTradeSystem: 'netFixed',
    });
    expect(impact.targetPlanUnitCode).toBe('P00010');
    const lines = saveImpactLines('update', impact);
    expect(lines[0]).toBe(
      '計画単位が P00006 から 新しい計画単位 に変わります（計画単位の移動）。'
    );
    // 移動先が新しい計画単位のときは、付け直しの案内を出さない
    expect(lines[1]).toBe(
      `この商流販売店の商品分類 6件（${PRODUCT_CLASS_OPTIONS.slice(10, 16)
        .map((o) => o.name)
        .join('、')}）が外れます。`
    );
    // 移動元（P00006 には 3 件残る）では、外れた商品分類の担当が決まっていない状態になる
    expect(lines[2]).toContain('移動元の計画単位 P00006 では、商品分類 6件（');
    expect(lines[3]).toBe(
      '移動先は新しい計画単位です（計画単位コードは更新時に採番）。取引制度区分は、選んだ値を 2026/11〜4000/12 で登録します。'
    );
    expect(lines[4]).toBe(
      '移動先の新しい計画単位では、商品分類をすべてこの商流販売店の担当にした状態で始めます。'
    );
    expect(saveConfirmLines(impact)).toEqual([
      '計画単位が P00006 から 新しい計画単位 に変わります。商品分類 6件が外れます。',
    ]);
  });

  it('編集：計画終了月を早めて取引制度区分が短くなるとき', () => {
    // P00007 は dr-016（終了月なし）と dr-017（2026/06 まで）。dr-016 を 2026/11 で終える
    const target = INITIAL_RETAILERS.find((r) => r.id === 'dr-016');
    if (!target) throw new Error('初期データに dr-016 がありません');
    const impact = save('update', target.id, {
      ...draftFromRetailer(target),
      planEndMonth: '2026/11',
    });
    expect(saveImpactLines('update', impact)).toEqual([
      '計画単位（P00007）は変わりません。',
      '計画単位 P00007 の計画期間が短くなるため、取引制度区分の期間を短くします：マージン率固定（2026/04〜4000/12） → マージン率固定（2026/04〜2026/11）',
    ]);
    expect(saveConfirmLines(impact)).toEqual([
      '計画単位 P00007 の取引制度区分の期間が短くなります。',
    ]);
  });

  it('編集：計画終了月を入れても、ほかの商流販売店が続いていれば確認は出ない', () => {
    // 帳合変更：P00001 の旧帳合 dr-002 に計画終了月を入れる
    const target = INITIAL_RETAILERS.find((r) => r.id === 'dr-002');
    if (!target) throw new Error('初期データに dr-002 がありません');
    const impact = save('update', target.id, {
      ...draftFromRetailer(target),
      planEndMonth: '2026/12',
    });
    expect(saveImpactLines('update', impact)).toEqual([
      '計画単位（P00001）は変わりません。',
    ]);
    expect(saveConfirmLines(impact)).toEqual([]);
  });

  it('自販機は計画単位を持たない', () => {
    const impact = save(
      'create',
      'new',
      newDraft({ retailerCode: '27000012', channelCode: '70401' })
    );
    expect(saveImpactLines('create', impact)).toEqual([
      '計画単位は持ちません（自販機のレコード）。取引制度区分・商品分類は対象外です。',
    ]);
  });

  it('編集：チャネルを変えると、同じ販売店のほかの商流販売店の件数を出す', () => {
    const target = INITIAL_RETAILERS[0];
    const impact = save('update', target.id, {
      ...draftFromRetailer(target),
      channelCode: '12102',
    });
    expect(saveConfirmLines(impact)).toEqual([
      '同じ販売店のほかの商流販売店 2件のチャネルも変わります。',
    ]);
  });
});

describe('商流販売店代表（代表フラグ）は持たない（修正仕様 2026-11-30。Q-03 の a）', () => {
  const retailerOfId = (id: string) => {
    const target = INITIAL_RETAILERS.find((r) => r.id === id);
    if (!target) throw new Error(`初期データに ${id} がありません`);
    return target;
  };
  const simulate = (
    mode: 'create' | 'update',
    id: string,
    draft: RetailerDraft
  ) =>
    simulateRetailerSave(state, {
      mode,
      id,
      draft,
      user: 'テスト利用者',
      now: '2026/11/30 10:00',
    }).impact;
  // P00001 に入る登録の入力
  const newDraft = (values: Partial<RetailerDraft> = {}): RetailerDraft => ({
    ...emptyRetailerDraft(),
    retailerCode: '21100684',
    channelCode: '10101',
    tertiaryWholesalerCode: '10863223',
    primaryWholesalerCode: '10888030',
    officeCode: '10000623',
    departmentCode: '10002986',
    terminalOrgCode: '10005004',
    salesRepCode: '5172736',
    beverageBusiness: 'common',
    planStartMonth: '2026/12',
    ...values,
  });
  const hasRepresentativeText = (lines: string[]) =>
    lines.some((line) => line.includes('代表'));

  it('初期データ・入力値・一覧と計画単位ビューの行に、代表の値を持たない', () => {
    INITIAL_RETAILERS.forEach((r) =>
      expect(Object.keys(r), r.id).not.toContain('isRepresentative')
    );
    expect(Object.keys(emptyRetailerDraft())).not.toContain('isRepresentative');
    expect(
      Object.keys(draftFromRetailer(retailerOfId('dr-001')))
    ).not.toContain('isRepresentative');
    rowsOf({ isAllPeriods: true }).forEach((row) =>
      expect(Object.keys(row), row.id).not.toContain('representativeLabel')
    );
    buildPlanUnitMemberRows(
      membersOfPlanUnit(INITIAL_RETAILERS, INITIAL_PLAN_UNITS[0]),
      '2026/11',
      true
    ).forEach((row) =>
      expect(Object.keys(row), row.id).not.toContain('representativeLabel')
    );
  });

  it('登録・計画単位の移動・削除で、代表の付け替え・代表が決まっていない状態になる文を出さない', () => {
    // 既存の計画単位に入る登録・新しい計画単位を作る登録
    const joined = simulate('create', 'new', newDraft());
    const created = simulate(
      'create',
      'new',
      newDraft({ branchNumberCode: '003', newTradeSystem: 'netInput' })
    );
    // P00006 の dr-012 を枝番③（新しい計画単位）へ移す
    const target = retailerOfId('dr-012');
    const moved = simulate('update', target.id, {
      ...draftFromRetailer(target),
      branchNumberCode: '003',
      newTradeSystem: 'netFixed',
    });
    expect(saveImpactLines('update', moved).slice(-1)).toEqual([
      '移動先の新しい計画単位では、商品分類をすべてこの商流販売店の担当にした状態で始めます。',
    ]);
    expect(saveConfirmLines(moved)).toEqual([
      '計画単位が P00006 から 新しい計画単位 に変わります。商品分類 4件が外れます。',
    ]);
    (
      [
        ['create', joined],
        ['create', created],
        ['update', moved],
      ] as const
    ).forEach(([mode, impact]) => {
      expect(hasRepresentativeText(saveImpactLines(mode, impact))).toBe(false);
      expect(hasRepresentativeText(saveConfirmLines(impact))).toBe(false);
    });
    // 削除の確認に足す文は、論理削除・期間の短縮だけ（前は P00005 の代表 dr-011 の削除で「代表が決まっていない」を出した）
    ['dr-011', 'dr-025'].forEach((id) =>
      expect(
        hasRepresentativeText(
          deleteConfirmLines(simulateRetailerDelete(state, id))
        ),
        id
      ).toBe(false)
    );
  });
});
