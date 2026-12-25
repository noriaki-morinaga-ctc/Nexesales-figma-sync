// 取引制度区分の設定ペインの期間の計算（自動調整・初期値・チェック）のテスト。操作時点の年月は 2026/11。
import { describe, expect, it } from 'vitest';
import type {
  TradeSystemPeriod,
  TradeSystemPeriodDraft,
} from './distributionRetailer.types';
import {
  adjustmentNotices,
  defaultNewPeriodRange,
  isPastPeriod,
  periodsFromDrafts,
  resolvePeriodDrafts,
  toPeriodDrafts,
  validatePeriodDrafts,
  formatThreshold,
  isThresholdEditable,
  isThresholdTypingAllowed,
  isThresholdValid,
  patchPeriodDraft,
} from './utilsTradeSystemPeriods';
import { alignPeriodsToRange } from './utilsTradeSystemAlign';

const END = '4000/12';
const OPERATION_MONTH = '2026/11';
const UNIT_RANGE = { startMonth: '2026/04', endMonth: END };

const period = (
  startMonth: string,
  endMonth: string,
  tradeSystem: TradeSystemPeriod['tradeSystem'] = 'marginRateFixed'
): TradeSystemPeriod => ({ startMonth, endMonth, tradeSystem, threshold: '' });

// 「期間を追加」で足した行
const added = (
  id: string,
  startMonth: string,
  endMonth: string,
  tradeSystem: TradeSystemPeriodDraft['tradeSystem'] = 'netInput'
): TradeSystemPeriodDraft => ({
  id,
  startMonth,
  endMonth,
  tradeSystem,
  threshold: '',
  isNew: true,
  savedStartMonth: '',
  savedEndMonth: '',
});

describe('足した行に合わせた自動調整', () => {
  it('足した行の適用開始月が既存の行の途中に入ると、既存の行の適用終了月が前月になる', () => {
    const saved = [period('2026/04', END)];
    const rows = [...toPeriodDrafts(saved), added('n1', '2027/01', END)];
    const { rows: resolved, adjustments } = resolvePeriodDrafts(rows);
    expect(resolved[0].endMonth).toBe('2026/12');
    expect(resolved[1]).toEqual(rows[1]);
    expect(adjustments).toEqual([
      { rowId: 'saved-0', startMonth: '2026/04', endMonth: '2026/12' },
    ]);
    expect(adjustmentNotices(adjustments)).toEqual([
      '前の期間の適用終了月を 2026/12 に変更しました。',
    ]);
    // 入力した値は変えない（足した行の開始月を変え直しても、元の終了月から計算し直せる）
    expect(rows[0].endMonth).toBe(END);
    // 直した後の内容はチェックを通り、そのまま保存できる
    expect(
      validatePeriodDrafts(resolved, saved, UNIT_RANGE, OPERATION_MONTH)
    ).toEqual([]);
    expect(periodsFromDrafts(resolved)).toEqual([
      period('2026/04', '2026/12'),
      period('2027/01', END, 'netInput'),
    ]);
  });

  it('足した行の開始月を変え直すと、直す先の終了月もそれに合わせて変わる', () => {
    const rows = [
      ...toPeriodDrafts([period('2026/04', END)]),
      added('n1', '2026/12', END),
    ];
    expect(resolvePeriodDrafts(rows).rows[0].endMonth).toBe('2026/11');
    const changed = rows.map((row) =>
      row.id === 'n1' ? { ...row, startMonth: '2027/04' } : row
    );
    expect(resolvePeriodDrafts(changed).rows[0].endMonth).toBe('2027/03');
  });

  it('足した行が 2 つあるときは、開始月の順に前の行を直す', () => {
    const rows = [
      ...toPeriodDrafts([period('2026/04', END)]),
      added('n1', '2027/01', END),
      added('n2', '2027/07', END, 'netFixed'),
    ];
    const { rows: resolved, adjustments } = resolvePeriodDrafts(rows);
    expect(resolved.map((r) => [r.startMonth, r.endMonth])).toEqual([
      ['2026/04', '2026/12'],
      ['2027/01', '2027/06'],
      ['2027/07', END],
    ]);
    expect(adjustmentNotices(adjustments)).toEqual([
      '前の期間（適用開始月 2026/04）の適用終了月を 2026/12 に変更しました。',
      '前の期間（適用開始月 2027/01）の適用終了月を 2027/06 に変更しました。',
    ]);
  });

  it('足した行の後ろに既存の行がかかる重なりは直さず、エラーになる', () => {
    const saved = [period('2026/04', '2026/12'), period('2027/04', END)];
    const rows = [...toPeriodDrafts(saved), added('n1', '2027/01', '2027/06')];
    const { rows: resolved, adjustments } = resolvePeriodDrafts(rows);
    expect(adjustments).toEqual([]);
    expect(
      validatePeriodDrafts(resolved, saved, UNIT_RANGE, OPERATION_MONTH)
    ).toEqual([
      '2行目・3行目：適用期間が重なる取引制度区分が既に登録されているため、保存できません。',
    ]);
  });

  it('適用開始月が同じ行どうしは直さず、エラーになる', () => {
    const saved = [period('2026/12', END)];
    const rows = [...toPeriodDrafts(saved), added('n1', '2026/12', END)];
    const { rows: resolved, adjustments } = resolvePeriodDrafts(rows);
    expect(adjustments).toEqual([]);
    expect(
      validatePeriodDrafts(resolved, saved, UNIT_RANGE, OPERATION_MONTH)
    ).toHaveLength(1);
  });
});

describe('「期間を追加」の初期値', () => {
  it('空いている期間があれば、その期間（操作時点の年月以降）', () => {
    const rows = toPeriodDrafts([
      period('2026/04', '2026/09', 'netFixed'),
      period('2027/04', END, 'netInput'),
    ]);
    expect(defaultNewPeriodRange(rows, UNIT_RANGE, OPERATION_MONTH)).toEqual({
      startMonth: '2026/11',
      endMonth: '2027/03',
    });
  });

  it('空いている期間が無ければ、適用開始月・適用終了月とも空（ほかの行の適用終了月は変えない。B12）', () => {
    const rows = toPeriodDrafts([period('2026/04', END)]);
    expect(defaultNewPeriodRange(rows, UNIT_RANGE, OPERATION_MONTH)).toEqual({
      startMonth: '',
      endMonth: '',
    });
    const blank = added('n1', '', '', '');
    expect(resolvePeriodDrafts([...rows, blank]).adjustments).toEqual([]);
  });

  it('空で足した行の適用開始月を入れると、その月を含む行の適用終了月が入り、前の行の適用終了月が前月に直る（B12）', () => {
    const rows = [
      ...toPeriodDrafts([period('2026/04', END)]),
      added('n1', '', '', ''),
    ];
    const next = patchPeriodDraft(
      rows,
      'n1',
      { startMonth: '2027/04' },
      UNIT_RANGE,
      OPERATION_MONTH
    );
    expect(next[1].endMonth).toBe(END);
    const resolved = resolvePeriodDrafts(next);
    expect(adjustmentNotices(resolved.adjustments)).toEqual([
      '前の期間の適用終了月を 2027/03 に変更しました。',
    ]);
    // 含む行が無いときは計画期間の終了月
    const none = patchPeriodDraft(
      [added('n1', '', '', '')],
      'n1',
      { startMonth: '2027/04' },
      { startMonth: '2026/04', endMonth: '2028/03' },
      OPERATION_MONTH
    );
    expect(none[0].endMonth).toBe('2028/03');
  });

  it('設定が 1 件も無ければ、操作時点の年月〜計画期間の終わり', () => {
    expect(defaultNewPeriodRange([], UNIT_RANGE, OPERATION_MONTH)).toEqual({
      startMonth: '2026/11',
      endMonth: END,
    });
  });

  it('計画期間が操作時点の年月より前に終わっていれば、足せない', () => {
    expect(
      defaultNewPeriodRange(
        [],
        { startMonth: '2026/04', endMonth: '2026/09' },
        OPERATION_MONTH
      )
    ).toBeNull();
    expect(defaultNewPeriodRange([], null, OPERATION_MONTH)).toBeNull();
  });
});

describe('入力のチェック', () => {
  it('必須・終了は開始以降', () => {
    const rows = [added('n1', '', '', ''), added('n2', '2027/03', '2027/01')];
    expect(validatePeriodDrafts(rows, [], UNIT_RANGE, OPERATION_MONTH)).toEqual(
      [
        '1行目：適用開始月を入力してください。',
        '1行目：適用終了月を入力してください。',
        '1行目：取引制度区分を入力してください。',
        '2行目：適用終了月は適用開始月以上にしてください。',
      ]
    );
  });

  it('期間どうしは重ねられない', () => {
    const saved = [period('2026/12', '2027/06'), period('2027/04', END)];
    expect(
      validatePeriodDrafts(
        toPeriodDrafts(saved),
        saved,
        UNIT_RANGE,
        OPERATION_MONTH
      )
    ).toEqual([
      '1行目・2行目：適用期間が重なる取引制度区分が既に登録されているため、保存できません。',
    ]);
  });

  it('計画単位の計画期間の外は指定できない', () => {
    const rows = [added('n1', '2026/12', '2027/06')];
    expect(
      validatePeriodDrafts(
        rows,
        [],
        { startMonth: '2026/04', endMonth: '2027/03' },
        OPERATION_MONTH
      )
    ).toEqual([
      '1行目：適用期間が計画単位の計画期間（2026/04〜2027/03）の外のため、保存できません。',
    ]);
  });

  it('新しく足す行の適用開始月は、操作時点の年月以降', () => {
    const rows = [added('n1', '2026/10', '2026/12')];
    expect(validatePeriodDrafts(rows, [], UNIT_RANGE, OPERATION_MONTH)).toEqual(
      ['1行目：適用開始月は操作時点の年月（2026/11）以上にしてください。']
    );
  });

  it('過去の期間は、適用終了月だけ前月以降の範囲で変えられる', () => {
    const saved = [period('2026/04', END)];
    const [row] = toPeriodDrafts(saved);
    expect(isPastPeriod(row, OPERATION_MONTH)).toBe(true);
    // 前月（2026/10）までは短くできる
    expect(
      validatePeriodDrafts(
        [{ ...row, endMonth: '2026/10' }],
        saved,
        UNIT_RANGE,
        OPERATION_MONTH
      )
    ).toEqual([]);
    // 2 か月前以前にはできない
    expect(
      validatePeriodDrafts(
        [{ ...row, endMonth: '2026/09' }],
        saved,
        UNIT_RANGE,
        OPERATION_MONTH
      )
    ).toEqual(['1行目：適用終了月は前月（2026/10）以上にしてください。']);
    // 変えていなければ、過去に終わった期間もそのまま通る
    const ended = [period('2026/04', '2026/06')];
    expect(
      validatePeriodDrafts(
        toPeriodDrafts(ended),
        ended,
        UNIT_RANGE,
        OPERATION_MONTH
      )
    ).toEqual([]);
  });

  it('過去の期間は削除できない', () => {
    const saved = [
      period('2026/04', '2026/12'),
      period('2027/01', END, 'netInput'),
    ];
    const rows = toPeriodDrafts(saved);
    // これから始まる期間は削除できる
    expect(
      validatePeriodDrafts([rows[0]], saved, UNIT_RANGE, OPERATION_MONTH)
    ).toEqual([]);
    expect(isPastPeriod(rows[1], OPERATION_MONTH)).toBe(false);
    // 過去に始まった期間は削除できない
    expect(
      validatePeriodDrafts([rows[1]], saved, UNIT_RANGE, OPERATION_MONTH)
    ).toEqual(['適用開始月が操作時点の年月より前の期間は削除できません。']);
  });

  it('計画期間の始まりより前の保存済みの期間は、変えていなければ通る', () => {
    // 早く始まっていた商流販売店が別の計画単位へ移り、計画期間の始まりが後ろへずれた場合
    const saved = [period('2026/04', END)];
    expect(
      validatePeriodDrafts(
        toPeriodDrafts(saved),
        saved,
        { startMonth: '2026/08', endMonth: END },
        OPERATION_MONTH
      )
    ).toEqual([]);
  });
});

describe('実販EDI実績・納価閾値（片側の幅の円。0〜99999.99）', () => {
  it('入力欄に入れてよい値：空・入力の途中・整数 5 桁・小数 2 桁まで', () => {
    ['', '0', '0.5', '120', '99999', '12.', '12.3', '99999.99', '0.05'].forEach(
      (v) => expect(isThresholdTypingAllowed(v), v).toBe(true)
    );
    // 桁の外（100000 以上）・負の数・小数 3 桁・指数・小数点だけ は入れさせない
    ['100000', '-1', '0.555', '1e2', '.5', '+1', 'abc'].forEach((v) =>
      expect(isThresholdTypingAllowed(v), v).toBe(false)
    );
  });

  it('保存できる値：空（設定なし）か 0〜99999.99。小数点で終わる値は保存できない', () => {
    ['', '0', '0.50', '99999.99', '80.5'].forEach((v) =>
      expect(isThresholdValid(v), v).toBe(true)
    );
    ['100000', '-1', '1.234', '12.', '1e2'].forEach((v) =>
      expect(isThresholdValid(v), v).toBe(false)
    );
  });

  it('保存のチェック：桁の超過はエラーの一覧に出す', () => {
    const rows = toPeriodDrafts([
      { ...period('2026/12', END), threshold: '100000' },
    ]);
    expect(validatePeriodDrafts(rows, [], UNIT_RANGE, OPERATION_MONTH)).toEqual(
      ['1行目：実販EDI実績・納価閾値の値が正しくありません。']
    );
  });
});

describe('実販EDI実績・納価閾値の表示の形（0.00）', () => {
  it('小数 2 桁にそろえる。空は空のまま', () => {
    expect(formatThreshold('120')).toBe('120.00');
    expect(formatThreshold('80.5')).toBe('80.50');
    expect(formatThreshold('99999.99')).toBe('99999.99');
    expect(formatThreshold('0.5')).toBe('0.50');
    expect(formatThreshold('0')).toBe('0.00');
    expect(formatThreshold('')).toBe('');
  });

  it('ペインを開いたときの保存済みの値は小数 2 桁。保存するときも同じ形', () => {
    const rows = toPeriodDrafts([
      { ...period('2026/04', '2026/12'), threshold: '120' },
      period('2027/01', END, 'netInput'),
    ]);
    expect(rows.map((r) => r.threshold)).toEqual(['120.00', '']);
    expect(
      periodsFromDrafts([{ ...rows[0], threshold: '5' }]).map(
        (p) => p.threshold
      )
    ).toEqual(['5.00']);
  });
});

describe('実販EDI実績・納価閾値を入力できる行（B11。操作時点の年月 2026/11）', () => {
  const draft = (
    startMonth: string,
    tradeSystem: TradeSystemPeriodDraft['tradeSystem'],
    threshold = '',
    isSaved = true
  ): TradeSystemPeriodDraft => ({
    ...added('r', startMonth, END, tradeSystem),
    threshold,
    isNew: !isSaved,
    savedStartMonth: isSaved ? startMonth : '',
    savedEndMonth: isSaved ? END : '',
  });

  it('マージン率固定で、適用開始月が操作時点の年月より後（翌月以降）の行だけ入力できる', () => {
    // 保存済み 2026/04〜（始まっている）：入力できない
    expect(
      isThresholdEditable(
        draft('2026/04', 'marginRateFixed', '1.00'),
        OPERATION_MONTH
      )
    ).toBe(false);
    // 保存済み 2027/01〜：入力できる
    expect(
      isThresholdEditable(draft('2027/01', 'marginRateFixed'), OPERATION_MONTH)
    ).toBe(true);
    // NET入力は入力できない
    expect(
      isThresholdEditable(draft('2027/01', 'netInput'), OPERATION_MONTH)
    ).toBe(false);
    // 追加した行：当月（2026/11）開始は入力できない、翌月（2026/12）開始は入力できる
    expect(
      isThresholdEditable(
        draft('2026/11', 'marginRateFixed', '', false),
        OPERATION_MONTH
      )
    ).toBe(false);
    expect(
      isThresholdEditable(
        draft('2026/12', 'marginRateFixed', '', false),
        OPERATION_MONTH
      )
    ).toBe(true);
  });

  it('入力できなくなった行は閾値を空にする。保存済みで始まっている行は保存済みの値のまま', () => {
    const rows = [
      draft('2026/04', 'marginRateFixed', '1.00'),
      { ...draft('2027/01', 'marginRateFixed', '0.50'), id: 'r2' },
    ];
    // 始まっている行は、ほかの項目を変えても保存済みの値を残す
    const kept = patchPeriodDraft(
      rows,
      'r',
      { endMonth: '2026/12' },
      UNIT_RANGE,
      OPERATION_MONTH
    );
    expect(kept[0].threshold).toBe('1.00');
    // 2027/01〜 の行を NET入力 にすると閾値が空になる
    const cleared = patchPeriodDraft(
      rows,
      'r2',
      { tradeSystem: 'netInput' },
      UNIT_RANGE,
      OPERATION_MONTH
    );
    expect(cleared[1].threshold).toBe('');
    // 追加した行の適用開始月を当月にすると閾値が空になる
    const current = patchPeriodDraft(
      [draft('2026/12', 'marginRateFixed', '0.50', false)],
      'r',
      { startMonth: '2026/11' },
      UNIT_RANGE,
      OPERATION_MONTH
    );
    expect(current[0].threshold).toBe('');
  });

  it('0 は 0.00 で保存し、マージン率固定以外の行の閾値は空で保存する', () => {
    expect(
      periodsFromDrafts([draft('2026/12', 'marginRateFixed', '0', false)]).map(
        (p) => p.threshold
      )
    ).toEqual(['0.00']);
    expect(
      periodsFromDrafts([draft('2027/01', 'netInput', '0.50')]).map(
        (p) => p.threshold
      )
    ).toEqual(['']);
  });

  it('閾値を設定できない行に閾値があるとエラー（画面では起きない。登録処理で確かめる）', () => {
    const saved = [period('2026/04', END)];
    expect(
      validatePeriodDrafts(
        [{ ...toPeriodDrafts(saved)[0], threshold: '0.50' }],
        saved,
        UNIT_RANGE,
        OPERATION_MONTH
      )
    ).toEqual([
      '1行目：適用開始月が操作時点の年月以前の期間のため、実販EDI実績・納価閾値を設定できません。',
    ]);
    expect(
      validatePeriodDrafts(
        [draft('2026/12', 'netInput', '0.50', false)],
        [],
        UNIT_RANGE,
        OPERATION_MONTH
      )
    ).toEqual([
      '1行目：マージン率固定以外の期間のため、実販EDI実績・納価閾値を設定できません。',
    ]);
  });
});

describe('追加した行が直前の行と同じ内容ならエラー（B13。Q-28）', () => {
  it('期間が続いていて、取引制度区分・閾値が同じならエラー。区分が違えば通る', () => {
    const saved = [period('2026/04', END)];
    const rows = resolvePeriodDrafts([
      ...toPeriodDrafts(saved),
      added('n1', '2027/04', END, 'marginRateFixed'),
    ]).rows;
    expect(
      validatePeriodDrafts(rows, saved, UNIT_RANGE, OPERATION_MONTH)
    ).toEqual([
      '2行目：直前の期間と同じ内容（取引制度区分・実販EDI実績・納価閾値）のため、保存できません。',
    ]);
    const differ = resolvePeriodDrafts([
      ...toPeriodDrafts(saved),
      added('n1', '2027/04', END, 'netInput'),
    ]).rows;
    expect(
      validatePeriodDrafts(differ, saved, UNIT_RANGE, OPERATION_MONTH)
    ).toEqual([]);
  });

  it('間に未設定の月があればエラーにしない。閾値の空と 0 は同じとみなす', () => {
    const saved = [period('2026/04', '2026/12')];
    const gap = [
      ...toPeriodDrafts(saved),
      added('n1', '2027/04', END, 'marginRateFixed'),
    ];
    expect(
      validatePeriodDrafts(gap, saved, UNIT_RANGE, OPERATION_MONTH)
    ).toEqual([]);
    const zero = [
      ...toPeriodDrafts(saved),
      { ...added('n1', '2027/01', END, 'marginRateFixed'), threshold: '0' },
    ];
    expect(
      validatePeriodDrafts(zero, saved, UNIT_RANGE, OPERATION_MONTH)
    ).toEqual([
      '2行目：直前の期間と同じ内容（取引制度区分・実販EDI実績・納価閾値）のため、保存できません。',
    ]);
  });
});

describe('計画期間のチェックは、今回の保存で足した行・変えた月だけ（調整メモ 7-2・Codex の 2）', () => {
  // 修正仕様 B の例8：始まりが 2026/04 → 2027/08 に遅くなり、始まっている 2026/04〜2026/12 を残した計画単位
  const before = [
    period('2026/04', '2026/12'),
    period('2027/01', '2027/06', 'netInput'),
    period('2027/07', END),
  ];
  const range = { startMonth: '2027/08', endMonth: END };
  const kept = alignPeriodsToRange(
    before,
    { startMonth: '2026/04', endMonth: END },
    range,
    OPERATION_MONTH
  ).periods;

  it('残した始まっている期間を変えずに保存すると通る（ほかの行を変えても・期間を足しても）', () => {
    expect(kept).toEqual([
      period('2026/04', '2026/12'),
      period('2027/08', END),
    ]);
    const rows = toPeriodDrafts(kept);
    expect(validatePeriodDrafts(rows, kept, range, OPERATION_MONTH)).toEqual(
      []
    );
    const changed = patchPeriodDraft(
      rows,
      rows[1].id,
      { tradeSystem: 'netInput' },
      range,
      OPERATION_MONTH
    );
    expect(validatePeriodDrafts(changed, kept, range, OPERATION_MONTH)).toEqual(
      []
    );
    const resolved = resolvePeriodDrafts([
      ...rows,
      added('n1', '2028/01', END),
    ]).rows;
    expect(
      validatePeriodDrafts(resolved, kept, range, OPERATION_MONTH)
    ).toEqual([]);
  });

  it('残した期間の途中に期間を足し、残した期間の適用終了月が自動で直っても通る', () => {
    const single = [period('2026/04', END)];
    const resolved = resolvePeriodDrafts([
      ...toPeriodDrafts(single),
      added('n1', '2028/01', END),
    ]).rows;
    expect(resolved[0].endMonth).toBe('2027/12');
    expect(
      validatePeriodDrafts(resolved, single, range, OPERATION_MONTH)
    ).toEqual([]);
  });

  it('足した行・変えた月が計画期間の外ならエラー。保存済みのまま変えていない月は確かめない', () => {
    // 足した行の適用開始月が計画期間の始まりより前
    expect(
      validatePeriodDrafts(
        [...toPeriodDrafts(kept), added('n1', '2027/02', '2027/07')],
        kept,
        range,
        OPERATION_MONTH
      )
    ).toContain(
      '3行目：適用期間が計画単位の計画期間（2027/08〜4000/12）の外のため、保存できません。'
    );
    // 適用終了月が計画期間の終わりより後の保存済みの行：変えていなければ通り、変えて外のままならエラー
    const saved = [period('2026/12', END)];
    const shortRange = { startMonth: '2026/04', endMonth: '2027/03' };
    const [row] = toPeriodDrafts(saved);
    expect(
      validatePeriodDrafts([row], saved, shortRange, OPERATION_MONTH)
    ).toEqual([]);
    expect(
      validatePeriodDrafts(
        [{ ...row, endMonth: '2027/06' }],
        saved,
        shortRange,
        OPERATION_MONTH
      )
    ).toEqual([
      '1行目：適用期間が計画単位の計画期間（2026/04〜2027/03）の外のため、保存できません。',
    ]);
  });
});

describe('当月に始まる行の閾値と取引制度区分（調整メモ 7-3・Codex の 8）', () => {
  const unitRange = { startMonth: '2026/04', endMonth: END };
  // 当月（2026/11）に始まる、保存済みの閾値 0.50 のマージン率固定の行
  const saved = [
    period('2026/04', '2026/10'),
    { ...period('2026/11', END), threshold: '0.50' },
  ];

  it('NET入力に変えると閾値は空になり、保存できる（閾値は空で保存する）', () => {
    const rows = toPeriodDrafts(saved);
    const net = patchPeriodDraft(
      rows,
      rows[1].id,
      { tradeSystem: 'netInput' },
      unitRange,
      OPERATION_MONTH
    );
    expect(net[1].threshold).toBe('');
    expect(
      validatePeriodDrafts(net, saved, unitRange, OPERATION_MONTH)
    ).toEqual([]);
    expect(periodsFromDrafts(net)[1]).toEqual(
      period('2026/11', END, 'netInput')
    );
  });

  it('NET入力にしてからマージン率固定に戻すと、保存済みの閾値に戻る（当月以前の行の閾値は変えられない）', () => {
    const rows = toPeriodDrafts(saved);
    const net = patchPeriodDraft(
      rows,
      rows[1].id,
      { tradeSystem: 'netInput' },
      unitRange,
      OPERATION_MONTH
    );
    const back = patchPeriodDraft(
      net,
      rows[1].id,
      { tradeSystem: 'marginRateFixed' },
      unitRange,
      OPERATION_MONTH
    );
    expect(back[1].threshold).toBe('0.50');
    expect(back).toEqual(rows);
    expect(periodsFromDrafts(back)).toEqual(saved);
  });

  it('マージン率固定のままの行で閾値を変えるとエラー（画面では入力できないため起きない）', () => {
    const rows = toPeriodDrafts(saved);
    expect(
      validatePeriodDrafts(
        [rows[0], { ...rows[1], threshold: '1.00' }],
        saved,
        unitRange,
        OPERATION_MONTH
      )
    ).toEqual([
      '2行目：適用開始月が操作時点の年月以前の期間のため、実販EDI実績・納価閾値を設定できません。',
    ]);
  });
});
