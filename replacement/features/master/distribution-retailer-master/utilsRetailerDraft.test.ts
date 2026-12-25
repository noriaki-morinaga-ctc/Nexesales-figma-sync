// 登録・編集ペインの入力（連動・初期値）とチェックのうち、修正仕様 B で足したもののテスト。操作時点の年月は 2026/11。
import { describe, expect, it } from 'vitest';
import type { RetailerDraft } from './distributionRetailer.types';
import {
  INITIAL_OWNERS,
  INITIAL_PLAN_UNITS,
  INITIAL_PRIVATE_CODE_CHANNELS,
  INITIAL_RETAILERS,
} from '@/mocks/master/distribution-retailer-master/mockData';
import { BRANCH_NUMBER_MAX_COUNT } from './constants';
import {
  OTHER_RETAILER_CODE,
  RETAILER_OPTIONS,
  SALES_REP_OPTIONS,
  isOtherRetailer,
  nameOf,
  salesRepOptionsOf,
} from './masterOptions';
import {
  nextBranchNumberCode,
  nextBranchNumberName,
  validateRetailerDraft,
} from './utils';
import {
  applyDraftChange,
  draftFromRetailer,
  emptyRetailerDraft,
  isPlanStartEditable,
  privateCodeChannelOf,
} from './utilsRetailerDraft';
import { saveConfirmLines, saveImpactLines } from './utilsImpactLines';
import { salesRepOfPlanUnit } from './utilsPlanUnit';
import { simulateRetailerSave } from './utilsRetailerSave';

const state = {
  retailers: INITIAL_RETAILERS,
  planUnits: INITIAL_PLAN_UNITS,
  ownersByPlanUnit: INITIAL_OWNERS,
  privateCodeChannels: INITIAL_PRIVATE_CODE_CHANNELS,
};
const retailerOfId = (id: string) => {
  const found = state.retailers.find((r) => r.id === id);
  if (!found) throw new Error(id);
  return found;
};
// 計画開始月が未来（2027/01）の商流販売店（実データから写した行）
const futureRetailer = () => {
  const found = state.retailers.find((r) => r.planStartMonth === '2027/01');
  if (!found) throw new Error('未来開始の行が無い');
  return found;
};
const updateErrors = (id: string, values: Partial<RetailerDraft>) => {
  const original = retailerOfId(id);
  return validateRetailerDraft(
    state,
    'update',
    { ...draftFromRetailer(original), ...values },
    original,
    false
  );
};

describe('編集：未来開始の商流販売店の計画開始月（B3）', () => {
  it('変えられるのは、保存済みの計画開始月が操作時点の年月より後の商流販売店だけ', () => {
    expect(isPlanStartEditable(futureRetailer())).toBe(true);
    expect(isPlanStartEditable({ planStartMonth: '2026/11' })).toBe(false);
    expect(isPlanStartEditable(retailerOfId('dr-001'))).toBe(false);
  });

  it('未来開始なら、操作時点の年月以降へ前倒し・後ろ倒しできる', () => {
    const target = futureRetailer();
    expect(updateErrors(target.id, { planStartMonth: '2026/11' })).toEqual([]);
    expect(updateErrors(target.id, { planStartMonth: '2027/05' })).toEqual([]);
  });

  it('変更後が操作時点の年月より前ならエラー', () => {
    expect(
      updateErrors(futureRetailer().id, { planStartMonth: '2026/10' })
    ).toEqual(['計画開始月は操作時点の年月（2026/11）以上にしてください。']);
  });

  it('計画開始月が操作時点の年月以前の商流販売店は変えられない（画面では非活性のため起きない）', () => {
    expect(updateErrors('dr-001', { planStartMonth: '2026/12' })).toEqual([
      '計画開始月が操作時点の年月以前の商流販売店のため、計画開始月を変更できません。',
    ]);
  });
});

const save = (mode: 'create' | 'update', id: string, draft: RetailerDraft) =>
  simulateRetailerSave(state, {
    mode,
    id,
    draft,
    user: 'テスト利用者',
    now: '2026/11/29 10:00',
  });
// P00008（その他販売店・三次店企業Ａ・北海道営業一部）に入る登録の入力（dr-018・dr-019 は営業担当 5172733）
const p8Draft = (values: Partial<RetailerDraft> = {}): RetailerDraft => ({
  ...draftFromRetailer(retailerOfId('dr-018')),
  primaryWholesalerCode: '10890012',
  planStartMonth: '2026/12',
  ...values,
});

describe('チャネルとプライベートコード変換マスタ（B7）', () => {
  it('同じ販売店の商流販売店はすべて同じチャネル（変換マスタの初期データは販売店ごとに 1 つ）', () => {
    state.retailers.forEach((r) =>
      expect(state.privateCodeChannels[r.retailerCode], r.id).toBe(
        r.channelCode
      )
    );
  });

  it('登録：変換マスタに無い販売店はチャネルを選んで登録し、変換マスタに行を足す（次の登録ではチャネルが自動で入る）', () => {
    // 21100769 は候補にだけある販売店（商流販売店が 1 件も無い）
    expect(privateCodeChannelOf(state, '21100769')).toBe('');
    const draft: RetailerDraft = {
      ...draftFromRetailer(retailerOfId('dr-001')),
      retailerCode: '21100769',
      channelCode: '12102',
    };
    const { nextState, impact } = save('create', 'new', draft);
    expect(impact.newPrivateCodeEntry).toEqual({
      retailerCode: '21100769',
      channelCode: '12102',
    });
    expect(saveImpactLines('create', impact)).toContain(
      `販売店 ${nameOf(RETAILER_OPTIONS, '21100769')} をプライベートコード変換マスタに登録します（チャネル：ＳＭ／特定）。`
    );
    expect(nextState.privateCodeChannels['21100769']).toBe('12102');
    expect(
      applyDraftChange(
        emptyRetailerDraft(),
        { retailerCode: '21100769' },
        nextState,
        undefined
      ).channelCode
    ).toBe('12102');
  });

  it('編集：チャネルを変えないで部署だけ変えても、チャネルの文は出ない（件数 0）', () => {
    const target = retailerOfId('dr-001');
    const { impact } = save('update', target.id, {
      ...draftFromRetailer(target),
      isKeyCustomer: false,
    });
    expect(impact.channelChange).toBeNull();
    expect(impact.channelChangeCount).toBe(0);
    expect(
      saveImpactLines('update', impact).some((l) => l.includes('チャネル'))
    ).toBe(false);
  });

  it('編集：チャネルを変えると、変換マスタを更新し、同じ販売店のほかの商流販売店のチャネルの列に写す', () => {
    const target = retailerOfId('dr-001');
    const { nextState, impact } = save('update', target.id, {
      ...draftFromRetailer(target),
      channelCode: '12102',
    });
    expect(impact.channelChange).toEqual({
      retailerCode: '21100684',
      before: '10101',
      after: '12102',
    });
    expect(nextState.privateCodeChannels['21100684']).toBe('12102');
    const lines = saveImpactLines('update', impact);
    expect(lines).toContain(
      `販売店 ${nameOf(RETAILER_OPTIONS, '21100684')} のチャネルを ＳＭ／全国 から ＳＭ／特定 に変えます（プライベートコード変換マスタを更新します）。`
    );
    const others = state.retailers.filter(
      (r) => r.retailerCode === '21100684' && r.id !== target.id
    ).length;
    expect(lines).toContain(
      `同じ販売店のほかの商流販売店 ${others}件のチャネルも変わります。`
    );
    expect(
      nextState.retailers
        .filter((r) => r.retailerCode === '21100684')
        .every((r) => r.channelCode === '12102')
    ).toBe(true);
  });
});

describe('組織は末端組織だけを保存し、営業担当まで連動させる（B8）', () => {
  it('部署を選ぶと営業担当の候補はその部署の社員だけ。部署を変えると候補から外れた営業担当を消す', () => {
    const north = salesRepOptionsOf('', '10002984').map((o) => o.code);
    expect(north).toContain('5172733');
    expect(north).toContain('5172734');
    expect(north).not.toContain('5172736');
    // 営業担当を選んでから（利用者が触った）部署を変える
    const picked = applyDraftChange(
      { ...emptyRetailerDraft(), departmentCode: '10002984' },
      { salesRepCode: '5172733' },
      state,
      undefined
    );
    const moved = applyDraftChange(
      picked,
      { departmentCode: '10002986' },
      state,
      undefined
    );
    expect(moved.salesRepCode).toBe('');
  });

  it('営業担当を先に選ぶと、その社員の所属から事業場・部署・末端組織が入る', () => {
    const next = applyDraftChange(
      emptyRetailerDraft(),
      { salesRepCode: '5172734' },
      state,
      undefined
    );
    expect(next.officeCode).toBe('10000621');
    expect(next.departmentCode).toBe('10002984');
    expect(next.terminalOrgCode).toBe('10005002');
  });

  it('保存する事業場・部署は末端組織から求め、計画単位のキーの部署も末端組織の上の階層になる', () => {
    const target = retailerOfId('dr-001');
    // 入力の部署が末端組織と食い違っていても、保存するのは末端組織から求めた部署
    const { nextState } = save('update', target.id, {
      ...draftFromRetailer(target),
      departmentCode: '10002984',
    });
    const saved = nextState.retailers.find((r) => r.id === target.id);
    expect(saved?.departmentCode).toBe('10002986');
    expect(saved?.officeCode).toBe('10000623');
    // 編集で開くときの事業場・部署は末端組織から入れる
    expect(draftFromRetailer(target).departmentCode).toBe('10002986');
  });
});

describe('営業担当を計画単位でそろえる（B9）', () => {
  it('登録で既存の計画単位に入るときは、計画単位の営業担当を入れる。違う社員にするとエラー', () => {
    const judged = applyDraftChange(
      p8Draft({ salesRepCode: '' }),
      { branchNumberCode: '' },
      state,
      undefined
    );
    expect(judged.salesRepCode).toBe('5172733');
    expect(
      validateRetailerDraft(
        state,
        'create',
        { ...judged, salesRepCode: '5172734' },
        undefined,
        false
      )
    ).toContain(
      '同じ計画単位の商流販売店と営業担当が違うため、登録できません。'
    );
    expect(
      validateRetailerDraft(state, 'create', judged, undefined, false)
    ).toEqual([]);
  });

  it('利用者が営業担当を触った後は、計画単位の判定が変わっても入れ直さない', () => {
    const touched = applyDraftChange(
      p8Draft({ salesRepCode: '5172733' }),
      { salesRepCode: '5172734' },
      state,
      undefined
    );
    const next = applyDraftChange(
      touched,
      { branchNumberCode: '001' },
      state,
      undefined
    );
    expect(next.salesRepCode).toBe('5172734');
  });

  it('編集で営業担当を変えると、同じ計画単位のほかの商流販売店の営業担当も変える（確認にも出す）', () => {
    const target = retailerOfId('dr-018');
    const { nextState, impact } = save('update', target.id, {
      ...draftFromRetailer(target),
      salesRepCode: '5172734',
    });
    expect(impact.salesRepChange).toEqual({
      planUnitCode: 'P00008',
      count: 1,
      salesRepCode: '5172734',
    });
    expect(saveImpactLines('update', impact)).toContain(
      `計画単位 P00008 のほかの商流販売店 1件の営業担当も ${nameOf(SALES_REP_OPTIONS, '5172734')} に変わります。`
    );
    expect(saveConfirmLines(impact)).toEqual([
      '計画単位 P00008 のほかの商流販売店 1件の営業担当も変わります。',
    ]);
    expect(
      nextState.retailers.find((r) => r.id === 'dr-019')?.salesRepCode
    ).toBe('5172734');
  });

  it('計画単位の営業担当は、一覧の並び順（販売店コード・三次店コード・一次店コードの昇順）で最初の商流販売店の営業担当', () => {
    const a = { ...retailerOfId('dr-018'), salesRepCode: 'S2' };
    const b = { ...retailerOfId('dr-019'), salesRepCode: 'S1' };
    // 渡す順によらない
    expect(salesRepOfPlanUnit([b, a])).toBe(salesRepOfPlanUnit([a, b]));
    expect(
      salesRepOfPlanUnit([
        { ...b, tertiaryWholesalerCode: '2' },
        { ...a, tertiaryWholesalerCode: '1' },
      ])
    ).toBe('S2');
    expect(
      salesRepOfPlanUnit([
        { ...b, tertiaryWholesalerCode: '1' },
        { ...a, tertiaryWholesalerCode: '2' },
      ])
    ).toBe('S1');
  });
});

describe('計画単位の移動の、移動元の商品分類（B5）', () => {
  it('既存の計画単位へ移ると、付け直しの案内と、移動元で担当が決まっていない状態になる商品分類を出す', () => {
    // P00004（枝番①）の dr-010 を P00005（枝番②）へ移す。dr-010 は商品分類 11・12 を担当
    const target = retailerOfId('dr-010');
    const { impact } = save('update', target.id, {
      ...draftFromRetailer(target),
      branchNumberCode: '002',
    });
    expect(impact.targetPlanUnitCode).toBe('P00005');
    const lines = saveImpactLines('update', impact);
    expect(lines[1]).toMatch(
      /^この商流販売店の商品分類 2件（.+）が外れます。移動先の計画単位ビューで付け直してください。$/
    );
    expect(lines[2]).toMatch(
      /^移動元の計画単位 P00004 では、商品分類 2件（.+）の担当が決まっていない状態になります。$/
    );
  });
});

describe('枝番の上限と丸数字（B15）・その他販売店のコード（調整メモ §3）', () => {
  it('枝番コードは 3 桁。名称の初期値は ①〜㊿ の順で、㊿ まですべて使っていれば空', () => {
    expect(nextBranchNumberCode([{ code: '010', name: '⑩' }])).toBe('011');
    const fifty = [
      ...'①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳㉑㉒㉓㉔㉕㉖㉗㉘㉙㉚㉛㉜㉝㉞㉟㊱㊲㊳㊴㊵㊶㊷㊸㊹㊺㊻㊼㊽㊾㊿',
    ].map((name, i) => ({ code: String(i + 1).padStart(3, '0'), name }));
    expect(nextBranchNumberName(fifty)).toBe('');
    expect(nextBranchNumberName(fifty.slice(0, 10))).toBe('⑪');
    expect(BRANCH_NUMBER_MAX_COUNT).toBe(999);
  });

  it('その他販売店の販売店コードは 99999999（三次店企業が計画単位のキーに入る）', () => {
    expect(OTHER_RETAILER_CODE).toBe('99999999');
    expect(isOtherRetailer('99999999')).toBe(true);
    expect(
      state.retailers.filter((r) => isOtherRetailer(r.retailerCode)).length
    ).toBeGreaterThan(0);
  });
});
