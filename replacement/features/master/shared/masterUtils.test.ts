import { describe, expect, it } from 'vitest';
import type { MasterRow, MasterScreenDef } from './masterTypes';
import { masterMessage } from '@/utils/common/masterMessages';
import {
  END_OF_MONTH,
  END_OF_TIME,
  applyCriteria,
  businessKeyDisplay,
  dayBefore,
  deleteKeyDisplay,
  draftFromRow,
  emptyDraft,
  endOfTimeOf,
  hasUpdate,
  isExpiredRow,
  isFieldLocked,
  isLockedOnEdit,
  isMultiCreateField,
  isPkLocked,
  latestStartOf,
  searchLabelOf,
  isWideField,
  joinMultiValue,
  monthBefore,
  optionName,
  paneWidthOf,
  periodBefore,
  resolveMasterDef,
  splitMultiValue,
  textareaRows,
  updatableFields,
  startFromKey,
  predecessorOf,
  startToKey,
  withCascade,
  withGenerationInfo,
} from './masterUtils';
import {
  RADIO_REST_VALUE,
  draftKeysOf,
  hasRadioRest,
  isRadioField,
  radioChoiceOptions,
  radioRestOptions,
  radioStateKey,
  radioStateOf,
} from './masterRadio';
import {
  expandDrafts,
  reactivateErrors,
  validateDraft,
  validateDrafts,
} from './masterValidation';
import { defaultSortOf, sortRowsByDefault } from './masterSort';

// 世代管理のマスタ（業務キー＝商品・部署、事業場は部署の親）
const DEF: MasterScreenDef = {
  routeId: 'test-master',
  title: 'テストマスタ',
  entityLabel: 'テスト',
  fields: [
    {
      key: 'product',
      label: '商品',
      kind: 'combo',
      pk: true,
      required: true,
      options: [
        { code: 'P1', name: '商品1' },
        { code: 'P2', name: '商品2' },
      ],
    },
    {
      key: 'office',
      label: '事業場',
      kind: 'combo',
      options: [
        { code: 'O1', name: '事業場1' },
        { code: 'O2', name: '事業場2' },
      ],
    },
    {
      key: 'dept',
      label: '部署',
      kind: 'combo',
      pk: true,
      required: true,
      options: [
        { code: 'D1', name: '部署1' },
        { code: 'D2', name: '部署2' },
      ],
      parentKey: 'office',
      parentOf: { D1: 'O1', D2: 'O2' },
    },
    { key: 'start', label: '適用開始年月日', kind: 'date', pk: true },
    { key: 'end', label: '適用終了年月日', kind: 'date' },
    { key: 'net', label: 'NET', kind: 'number' },
  ],
  searchKeys: ['product', 'dept', 'start', 'end'],
  generation: { startKey: 'start', endKey: 'end' },
};

const row = (
  id: string,
  product: string,
  start: string,
  end: string
): MasterRow => ({
  id,
  product,
  office: 'O1',
  dept: 'D1',
  start,
  end,
  net: 1,
  createdBy: '',
  createdAt: '',
  updatedBy: '',
  updatedAt: '',
});

const ROWS: MasterRow[] = [
  row('p1-old', 'P1', '2025/04/01', '2026/03/31'),
  row('p1-new', 'P1', '2026/04/01', END_OF_TIME),
  row('p2-old', 'P2', '2024/04/01', END_OF_TIME),
];

describe('resolveMasterDef', () => {
  it('適用終了年月日を必須にし、検索条件から外す', () => {
    const def = resolveMasterDef(DEF);
    expect(def.fields.find((f) => f.key === 'end')?.required).toBe(true);
    expect(def.searchKeys).toEqual(['product', 'dept', 'start']);
  });
});

describe('emptyDraft', () => {
  it('適用終了年月日の初期値は 4000/12/31', () => {
    expect(emptyDraft(DEF).end).toBe(END_OF_TIME);
  });
});

describe('applyCriteria（世代管理）', () => {
  it('適用開始年月日の From〜To は最新世代で判定し、当てはまった業務キーは全世代を返す', () => {
    const hit = applyCriteria(DEF, ROWS, {
      [startFromKey(DEF)]: '2026/01/01',
      [startToKey(DEF)]: '2026/12/31',
    });
    expect(hit.map((r) => r.id)).toEqual(['p1-old', 'p1-new']);
  });

  it('過去の世代だけが当てはまる業務キーは返さない', () => {
    const hit = applyCriteria(DEF, ROWS, {
      [startFromKey(DEF)]: '2025/01/01',
      [startToKey(DEF)]: '2025/12/31',
    });
    expect(hit).toEqual([]);
  });
});

describe('applyCriteria（複数選択・無効化）', () => {
  const plain: MasterScreenDef = { ...DEF, generation: undefined };
  const prows: MasterRow[] = [
    { ...row('a', 'P1', '', ''), inactive: false },
    { ...row('b', 'P2', '', ''), inactive: true },
  ];
  it('選択肢のある項目は配列（いずれかに一致）。未選択＝条件なし', () => {
    expect(applyCriteria(plain, prows, { product: [] }).length).toBe(2);
    expect(
      applyCriteria(plain, prows, { product: ['P2'] }).map((r) => r.id)
    ).toEqual(['b']);
    expect(applyCriteria(plain, prows, { product: ['P1', 'P2'] }).length).toBe(
      2
    );
  });
  it('無効化は有効／無効の複数選択（両方なら条件なし）', () => {
    expect(
      applyCriteria(plain, prows, { __inactive: ['inactive'] }).map((r) => r.id)
    ).toEqual(['b']);
    expect(
      applyCriteria(plain, prows, { __inactive: ['active'] }).map((r) => r.id)
    ).toEqual(['a']);
    expect(
      applyCriteria(plain, prows, { __inactive: ['active', 'inactive'] }).length
    ).toBe(2);
  });
});

describe('withGenerationInfo', () => {
  it('適用開始年月日が最も新しい世代を親にする', () => {
    const grid = withGenerationInfo(DEF, ROWS);
    const latest = grid.filter((r) => r.isLatestGeneration).map((r) => r.id);
    expect(latest).toEqual(['p1-new', 'p2-old']);
  });
});

describe('withCascade', () => {
  it('子（部署）を選ぶと親（事業場）を設定する', () => {
    expect(withCascade(DEF, { office: '', dept: '' }, 'dept', 'D2')).toEqual({
      office: 'O2',
      dept: 'D2',
    });
  });

  it('親を変えたら合わない子をクリアする', () => {
    expect(
      withCascade(DEF, { office: 'O1', dept: 'D1' }, 'office', 'O2')
    ).toEqual({ office: 'O2', dept: '' });
  });

  it('検索条件（複数選択）：子を選ぶと所属する親を追加し、親を外すと選択肢外の子を外す', () => {
    expect(
      withCascade(DEF, { office: ['O1'], dept: [] }, 'dept', ['D2'])
    ).toEqual({ office: ['O1', 'O2'], dept: ['D2'] });
    expect(
      withCascade(DEF, { office: ['O1', 'O2'], dept: ['D1', 'D2'] }, 'office', [
        'O2',
      ])
    ).toEqual({ office: ['O2'], dept: ['D2'] });
    // 親をすべて外しても子は外さない（02 §9-2 ③）
    expect(
      withCascade(DEF, { office: ['O2'], dept: ['D2'] }, 'office', [])
    ).toEqual({ office: [], dept: ['D2'] });
  });
});

describe('deleteKeyDisplay', () => {
  it('世代管理のマスタは適用開始年月日も出す', () => {
    expect(deleteKeyDisplay(DEF, ROWS[1])).toBe(
      'P1:商品1 / D1:部署1 / 適用開始年月日 2026/04/01'
    );
  });
});

describe('前の世代の自動終了（新しい世代の登録）', () => {
  const draft = (start: string) => ({
    product: 'P1',
    office: 'O1',
    dept: 'D1',
    start,
    end: END_OF_TIME,
    net: '2',
  });
  const def = resolveMasterDef(DEF);

  it('dayBefore は月・年をまたいで前日を返す', () => {
    expect(dayBefore('2027/04/01')).toBe('2027/03/31');
    expect(dayBefore('2027/01/01')).toBe('2026/12/31');
    expect(dayBefore('2028/03/01')).toBe('2028/02/29');
  });

  it('期間が重なる最も新しい前の世代を返す', () => {
    expect(predecessorOf(def, ROWS, draft('2027/04/01'))?.id).toBe('p1-new');
  });

  it('前の世代との重なりはエラーにしない（登録時に前日にする）', () => {
    expect(validateDraft(def, draft('2027/04/01'), ROWS, 'copy', null)).toEqual(
      []
    );
  });

  it('同じ適用開始年月日や、新しい世代より前の開始はエラー', () => {
    expect(
      validateDraft(def, draft('2026/04/01'), ROWS, 'copy', null).length
    ).toBe(1);
    expect(
      validateDraft(def, draft('2025/10/01'), ROWS, 'copy', null).length
    ).toBe(1);
  });

  it('適用終了年月日が主キーのマスタも対象（管理対象商品。SR-018 ④）', () => {
    const pkEnd: MasterScreenDef = {
      ...def,
      fields: def.fields.map((f) => (f.key === 'end' ? { ...f, pk: true } : f)),
    };
    expect(predecessorOf(pkEnd, ROWS, draft('2027/04/01'))?.id).toBe(
      predecessorOf(def, ROWS, draft('2027/04/01'))?.id
    );
    expect(predecessorOf(pkEnd, ROWS, draft('2027/04/01'))).toBeDefined();
  });
});

describe('メッセージは共通メッセージ一覧の文言', () => {
  const def = resolveMasterDef(DEF);
  it('必須・形式・重なりの文言', () => {
    const errs = validateDraft(
      def,
      {
        product: '',
        office: 'O1',
        dept: 'D1',
        start: '2026-04-01',
        end: END_OF_TIME,
        net: 'x',
      },
      ROWS,
      'create',
      null
    );
    // 項目の定義順（商品 → 適用開始年月日 → NET）に出る
    expect(errs).toEqual([
      masterMessage('MSG-E-015', '商品'),
      masterMessage(
        'MSG-E-008',
        '適用開始年月日は YYYY/MM/DD の形式で入力してください。'
      ),
      masterMessage('MSG-E-004', 'NET'),
    ]);
    const overlap = validateDraft(
      def,
      {
        product: 'P1',
        office: 'O1',
        dept: 'D1',
        start: '2026/04/01',
        end: END_OF_TIME,
        net: '2',
      },
      ROWS,
      'create',
      null
    );
    expect(overlap).toEqual([
      masterMessage('MSG-E-016', 'テストの世代', '登録'),
    ]);
  });
});

describe('年月の適用期間（販売店条件口率・管理対象商品）', () => {
  const MONTH_DEF: MasterScreenDef = {
    ...DEF,
    fields: DEF.fields.map((f) =>
      f.key === 'start' || f.key === 'end' ? { ...f, kind: 'month' } : f
    ),
  };
  const def = resolveMasterDef(MONTH_DEF);
  const mrows: MasterRow[] = [
    { ...row('m1-old', 'P1', '2025/04', '2026/03') },
    { ...row('m1-new', 'P1', '2026/04', END_OF_MONTH) },
  ];
  it('有効なデータの終了は 4000/12、前は前月', () => {
    expect(endOfTimeOf(def)).toBe(END_OF_MONTH);
    expect(emptyDraft(def).end).toBe(END_OF_MONTH);
    expect(monthBefore('2027/01')).toBe('2026/12');
    expect(periodBefore(def, '2027/04')).toBe('2027/03');
  });
  it('年月でも前の世代を見つけ、重なりはエラーにしない', () => {
    const d = {
      product: 'P1',
      office: 'O1',
      dept: 'D1',
      start: '2027/04',
      end: END_OF_MONTH,
      net: '2',
    };
    expect(predecessorOf(def, mrows, d)?.id).toBe('m1-new');
    expect(validateDraft(def, d, mrows, 'copy', null)).toEqual([]);
    expect(
      validateDraft(def, { ...d, start: '2027-04' }, mrows, 'copy', null)
    ).toEqual([
      masterMessage(
        'MSG-E-008',
        '適用開始年月日は YYYY/MM の形式で入力してください。'
      ),
    ]);
  });
});

describe('ユニーク制約（一般卸メッシュ）', () => {
  const UNIQ_DEF: MasterScreenDef = {
    ...DEF,
    fields: [
      { key: 'code', label: 'コード', kind: 'text', pk: true, readOnly: true },
      ...DEF.fields
        .filter(
          (f) => f.key !== 'product' && f.key !== 'dept' && f.key !== 'office'
        )
        .map((f) => (f.key === 'net' ? { ...f, unique: true } : f)),
      { key: 'brand', label: 'ブランド', kind: 'text', unique: true },
    ],
    searchKeys: ['start'],
    autoNumberKey: 'code',
  };
  const def = resolveMasterDef(UNIQ_DEF);
  const urows: MasterRow[] = [
    {
      id: 'u1',
      code: 'C1',
      start: '2026/04/01',
      end: END_OF_TIME,
      net: 1,
      brand: 'B1',
      createdBy: '',
      createdAt: '',
      updatedBy: '',
      updatedAt: '',
    },
  ];
  // 2026-11-25 Q&A QC-037（修正依頼 SR-039）：同じ組で適用期間が重なるデータ（コードが違うデータを含む）はエラー
  const dupMessage = masterMessage(
    'MSG-E-012',
    'NET・ブランド',
    'テスト（適用期間が重なるもの）',
    '登録'
  );
  const same = {
    code: '',
    start: '2026/04/01',
    end: END_OF_TIME,
    net: '1',
    brand: 'B1',
  };
  it('同じ組で適用期間が重なれば、適用開始が違っても重複エラー', () => {
    expect(validateDraft(def, same, urows, 'create', null)).toEqual([
      dupMessage,
    ]);
    expect(
      validateDraft(
        def,
        { ...same, start: '2027/04/01' },
        urows,
        'create',
        null
      )
    ).toEqual([dupMessage]);
  });
  it('適用期間が重ならない・組が違えば登録できる', () => {
    const ended = [{ ...urows[0], end: '2026/12/31' }];
    expect(
      validateDraft(
        def,
        { ...same, start: '2027/01/01' },
        ended,
        'create',
        null
      )
    ).toEqual([]);
    expect(
      validateDraft(def, { ...same, brand: 'B2' }, urows, 'create', null)
    ).toEqual([]);
  });
  it('同じコードの新しい世代（コピー登録）は、前の世代を除いて判定する', () => {
    const copied = { ...same, code: 'C1', start: '2027/04/01' };
    expect(validateDraft(def, copied, urows, 'copy', null)).toEqual([]);
  });
  it('更新でも、適用期間を延ばして他のコードの同じ組と重なればエラー', () => {
    const rows2: MasterRow[] = [
      { ...urows[0], end: '2026/12/31' },
      { ...urows[0], id: 'u2', code: 'C2', start: '2027/01/01' },
    ];
    expect(
      validateDraft(
        def,
        { ...same, code: 'C1', end: '2027/03/31' },
        rows2,
        'update',
        'u1'
      )
    ).toEqual([
      masterMessage(
        'MSG-E-012',
        'NET・ブランド',
        'テスト（適用期間が重なるもの）',
        '更新'
      ),
    ]);
  });
});

describe('商品分類導出（QM-028・029）：内部コードの主キー・一意制約の組・桁と範囲・指定なし', () => {
  const RULE_DEF: MasterScreenDef = {
    routeId: 'rule-master',
    title: 'ルールマスタ',
    entityLabel: 'ルール',
    fields: [
      {
        key: 'ruleId',
        label: '導出ルールID',
        kind: 'text',
        pk: true,
        required: true,
        readOnly: true,
        hideInGrid: true,
        hideInForm: true,
      },
      {
        key: 'priority',
        label: '適用優先順',
        kind: 'number',
        required: true,
        format: 'integer',
        maxDigits: 3,
        min: 1,
        max: 999,
      },
      {
        key: 'brand',
        label: 'ブランド',
        kind: 'combo',
        emptyLabel: '指定なし',
        options: [{ code: 'B1', name: 'ブランド1' }],
      },
      {
        key: 'cls',
        label: '商品分類',
        kind: 'combo',
        required: true,
        options: [{ code: 'C1', name: '分類1' }],
      },
    ],
    searchKeys: ['brand', 'cls'],
    inactivation: true,
    autoNumberKey: 'ruleId',
    autoNumberPrefix: 'R',
    uniqueGroups: [
      { keys: ['priority'] },
      { keys: ['brand'], activeOnly: true },
    ],
    displayKeys: ['priority', 'cls'],
  };
  const rrows: MasterRow[] = [
    {
      id: 'r1',
      ruleId: 'R0001',
      priority: 10,
      brand: '',
      cls: 'C1',
      inactive: false,
      createdBy: '',
      createdAt: '',
      updatedBy: '',
      updatedAt: '',
    },
    {
      id: 'r2',
      ruleId: 'R0002',
      priority: 20,
      brand: 'B1',
      cls: 'C1',
      inactive: true,
      createdBy: '',
      createdAt: '',
      updatedBy: '',
      updatedAt: '',
    },
  ];
  const d = (priority: string, brand: string) => ({
    ruleId: '',
    priority,
    brand,
    cls: 'C1',
  });
  it('適用優先順は一意。判断軸の組は未設定も同じ値として比べ、無効化済みの行は除く', () => {
    expect(
      validateDraft(RULE_DEF, d('10', 'B1'), rrows, 'create', null)
    ).toEqual([masterMessage('MSG-E-012', '適用優先順', 'ルール', '登録')]);
    expect(validateDraft(RULE_DEF, d('30', ''), rrows, 'create', null)).toEqual(
      [masterMessage('MSG-E-012', 'ブランド', 'ルール', '登録')]
    );
    // r2（無効化済み）と同じ判断軸は登録できる
    expect(
      validateDraft(RULE_DEF, d('30', 'B1'), rrows, 'create', null)
    ).toEqual([]);
  });
  it('桁（3 桁）と範囲（1〜999）', () => {
    expect(
      validateDraft(RULE_DEF, d('0', 'B1'), rrows, 'create', null)
    ).toEqual([masterMessage('MSG-E-013', '適用優先順', '1')]);
    expect(
      validateDraft(RULE_DEF, d('1000', 'B1'), rrows, 'create', null)
    ).toEqual([masterMessage('MSG-E-004', '適用優先順')]);
    expect(
      validateDraft(RULE_DEF, d('999', 'B1'), rrows, 'create', null)
    ).toEqual([]);
  });
  it('未設定の判断軸は「指定なし」と表示し、確認ダイアログは displayKeys で示す', () => {
    const brand = RULE_DEF.fields[2];
    expect(optionName(brand, '')).toBe('指定なし');
    expect(optionName(brand, 'B1')).toBe('ブランド1');
    expect(businessKeyDisplay(RULE_DEF, rrows[0])).toBe('10 / C1:分類1');
  });
});

// ── 10/30（2回目）Q&A QM-032・033・034・020 ──
// 事業場→部署→社員の 2 段の親子。主キーは社員だけ（システム管理者設定）
const ADMIN_DEF: MasterScreenDef = {
  routeId: 'admin-test',
  title: 'システム管理者設定マスタ',
  entityLabel: 'システム管理者',
  fields: [
    {
      key: 'office',
      label: '事業場',
      kind: 'combo',
      options: [
        { code: 'O1', name: '事業場1' },
        { code: 'O2', name: '事業場2' },
      ],
    },
    {
      key: 'dept',
      label: '部署',
      kind: 'combo',
      options: [
        { code: 'D1', name: '部署1' },
        { code: 'D2', name: '部署2' },
        { code: 'D3', name: '部署3' },
      ],
      parentKey: 'office',
      parentOf: { D1: 'O1', D2: 'O1', D3: 'O2' },
    },
    {
      key: 'staff',
      label: '社員',
      kind: 'combo',
      pk: true,
      required: true,
      options: [
        { code: 'S1', name: '社員1' },
        { code: 'S2', name: '社員2' },
        { code: 'S3', name: '社員3' },
      ],
      parentKey: 'dept',
      parentOf: { S1: 'D1', S2: 'D2', S3: 'D3' },
    },
  ],
  searchKeys: ['office', 'dept', 'staff'],
  inactivation: true,
};

describe('更新ペインの有無（QM-033）：変更できる項目が無いマスタは更新を設けない', () => {
  it('主キーと、主キーの親（絞り込み用）だけのマスタは更新なし', () => {
    expect(updatableFields(ADMIN_DEF)).toEqual([]);
    expect(hasUpdate(ADMIN_DEF)).toBe(false);
  });
  it('主キー以外の項目（役職区分など）があれば更新あり。固定値・表示のみの項目は数えない', () => {
    const withAttr: MasterScreenDef = {
      ...ADMIN_DEF,
      fields: [
        ...ADMIN_DEF.fields,
        {
          key: 'cls',
          label: '役職区分',
          kind: 'combo',
          required: true,
          options: [],
        },
      ],
    };
    expect(hasUpdate(withAttr)).toBe(true);
    const onlyFixed: MasterScreenDef = {
      ...ADMIN_DEF,
      fields: [
        ...ADMIN_DEF.fields,
        {
          key: 'co',
          label: '共通会社',
          kind: 'combo',
          options: [],
          fixedValue: '0093',
        },
        { key: 'no', label: '番号', kind: 'text', readOnly: true },
      ],
    };
    expect(hasUpdate(onlyFixed)).toBe(false);
  });
});

describe('withCascade（2 段の親子。QM-032）', () => {
  it('社員を選ぶと部署と事業場を設定する', () => {
    const next = withCascade(
      ADMIN_DEF,
      { office: '', dept: '', staff: '' },
      'staff',
      'S3'
    );
    expect(next).toEqual({ office: 'O2', dept: 'D3', staff: 'S3' });
  });
  it('事業場を変えると、合わない部署と社員を外す（部署が空になっても社員の所属で判定）', () => {
    const next = withCascade(
      ADMIN_DEF,
      { office: 'O1', dept: 'D1', staff: 'S1' },
      'office',
      'O2'
    );
    expect(next).toEqual({ office: 'O2', dept: '', staff: '' });
  });
  it('部署を変えても事業場が同じなら事業場は保ち、合わない社員だけ外す', () => {
    const next = withCascade(
      ADMIN_DEF,
      { office: 'O1', dept: 'D1', staff: 'S1' },
      'dept',
      'D2'
    );
    expect(next).toEqual({ office: 'O1', dept: 'D2', staff: '' });
  });
  it('検索条件（複数選択）：社員を選ぶと部署・事業場に追加し、事業場を外すと配下の部署・社員を外す', () => {
    const picked = withCascade(
      ADMIN_DEF,
      { office: [], dept: [], staff: [] },
      'staff',
      ['S1', 'S3']
    );
    expect(picked).toEqual({
      office: ['O1', 'O2'],
      dept: ['D1', 'D3'],
      staff: ['S1', 'S3'],
    });
    const narrowed = withCascade(ADMIN_DEF, picked, 'office', ['O1']);
    expect(narrowed).toEqual({ office: ['O1'], dept: ['D1'], staff: ['S1'] });
  });
});

describe('長い文字の項目（QM-034）と数値のマイナス（QM-020・026）', () => {
  const TEXT_DEF: MasterScreenDef = {
    routeId: 'text-test',
    title: '通知管理マスタ',
    entityLabel: '通知',
    fields: [
      {
        key: 'no',
        label: '通知番号',
        kind: 'text',
        pk: true,
        required: true,
        readOnly: true,
      },
      { key: 'title', label: 'タイトル', kind: 'text', maxLength: 40 },
      { key: 'body', label: '本文', kind: 'textarea', maxLength: 200 },
      { key: 'mail', label: 'メール本文', kind: 'textarea', maxLength: 400 },
      { key: 'memo', label: 'メモ', kind: 'text', maxLength: 20 },
    ],
    searchKeys: ['no'],
  };
  it('40 文字以上の文字と複数行は幅の広い入力欄。画面の右ペインは 44rem', () => {
    expect(TEXT_DEF.fields.map(isWideField)).toEqual([
      false,
      true,
      true,
      true,
      false,
    ]);
    expect(paneWidthOf(TEXT_DEF)).toBe(44);
    expect(paneWidthOf(ADMIN_DEF)).toBe(34);
  });
  it('複数行の行数は文字数から（200 文字＝4 行、400 文字＝6 行、下限 3）', () => {
    expect(textareaRows(TEXT_DEF.fields[2])).toBe(4);
    expect(textareaRows(TEXT_DEF.fields[3])).toBe(6);
    expect(
      textareaRows({ key: 'x', label: 'x', kind: 'textarea', maxLength: 50 })
    ).toBe(3);
  });
  it('文字数の上限を超えると「値が正しくありません」', () => {
    const draft = {
      no: '',
      title: 'あ'.repeat(41),
      body: 'い'.repeat(200),
      mail: '',
      memo: '',
    };
    expect(validateDraft(TEXT_DEF, draft, [], 'create', null)).toEqual([
      masterMessage('MSG-E-004', 'タイトル'),
    ]);
  });
});

describe('管理対象商品（QC-016・QC-017）：値ごとの登録と、主キーに含まれる世代管理の終了', () => {
  // 主キー＝商品・開始年月・終了年月・エリア。エリアは登録・コピー登録で複数選択し、選んだ値ごとに 1 件ずつ登録する
  const AREAS = [
    { code: 'A1', name: '北海道支社' },
    { code: 'A2', name: '東北支社' },
    { code: 'A3', name: '首都圏本部' },
  ];
  const MANAGED_DEF: MasterScreenDef = resolveMasterDef({
    routeId: 'managed-test',
    title: '管理対象商品マスタ',
    entityLabel: '管理対象商品',
    fields: [
      {
        key: 'product',
        label: 'サマリ商品',
        kind: 'combo',
        pk: true,
        required: true,
        options: [{ code: 'P1', name: '商品1' }],
      },
      {
        key: 'start',
        label: '管理対象開始年月',
        kind: 'month',
        pk: true,
        required: true,
      },
      { key: 'end', label: '管理対象終了年月', kind: 'month', pk: true },
      {
        key: 'area',
        label: '管理対象エリア',
        kind: 'combo',
        pk: true,
        required: true,
        options: AREAS,
        multiCreate: true,
      },
      { key: 'memo', label: 'メモ', kind: 'text' },
    ],
    searchKeys: ['product', 'area', 'start'],
    generation: { startKey: 'start', endKey: 'end' },
    copyAction: true,
  });
  const fieldOf = (key: string) => {
    const f = MANAGED_DEF.fields.find((x) => x.key === key);
    if (!f) throw new Error(`no field: ${key}`);
    return f;
  };
  const audit = {
    createdBy: 'u',
    createdAt: 't',
    updatedBy: 'u',
    updatedAt: 't',
  };
  const existing: MasterRow[] = [
    {
      id: 'r1',
      product: 'P1',
      start: '2026/04',
      end: '2027/03',
      area: 'A1',
      memo: '',
      ...audit,
    },
  ];
  const base = { product: 'P1', start: '2027/04', end: END_OF_MONTH, memo: '' };

  it('複数選択は登録・コピー登録だけ（更新は単一）。入力値は区切り文字でつないで持つ', () => {
    expect(isMultiCreateField(fieldOf('area'), 'create')).toBe(true);
    expect(isMultiCreateField(fieldOf('area'), 'copy')).toBe(true);
    expect(isMultiCreateField(fieldOf('area'), 'update')).toBe(false);
    expect(isMultiCreateField(fieldOf('product'), 'create')).toBe(false);
    expect(splitMultiValue(joinMultiValue(['A1', 'A3']))).toEqual(['A1', 'A3']);
    expect(splitMultiValue('')).toEqual([]);
  });
  it('選んだ値ごとの入力値に分ける（1 つ・未選択はそのまま 1 件。更新は分けない）', () => {
    const multi = { ...base, area: joinMultiValue(['A2', 'A3']) };
    expect(
      expandDrafts(MANAGED_DEF, multi, 'create').map((d) => d.area)
    ).toEqual(['A2', 'A3']);
    expect(
      expandDrafts(MANAGED_DEF, { ...base, area: 'A2' }, 'create')
    ).toEqual([{ ...base, area: 'A2' }]);
    expect(
      expandDrafts(MANAGED_DEF, { ...base, area: '' }, 'copy')
    ).toHaveLength(1);
    expect(expandDrafts(MANAGED_DEF, multi, 'update')).toHaveLength(1);
  });
  it('重複・適用期間の重なりは値ごとに見て、エラーの前に値の名称を付ける', () => {
    // A1 は、既存の世代（2026/04〜2027/03）より前に始まり、期間が重なる（前の世代ではないためエラー）。A2 は重ならない
    const overlapping = {
      ...base,
      start: '2026/01',
      area: joinMultiValue(['A1', 'A2']),
    };
    expect(
      validateDrafts(MANAGED_DEF, overlapping, existing, 'create', null)
    ).toEqual([
      `北海道支社：${masterMessage('MSG-E-016', '管理対象商品の世代', '登録')}`,
    ]);
    // 既存の世代より後に始まる登録は、既存の世代を前月で終わらせるためエラーにしない（終了年月が主キーでも同じ。SR-018 ④）
    expect(
      validateDrafts(
        MANAGED_DEF,
        { ...overlapping, start: '2027/01' },
        existing,
        'create',
        null
      )
    ).toEqual([]);
    expect(
      predecessorOf(MANAGED_DEF, existing, {
        ...base,
        start: '2027/01',
        area: 'A1',
      })?.id
    ).toBe('r1');
    // 重ならなければエラーなし。1 つだけ選んだときは値の名称を付けない
    expect(
      validateDrafts(
        MANAGED_DEF,
        { ...base, area: joinMultiValue(['A2', 'A3']) },
        existing,
        'create',
        null
      )
    ).toEqual([]);
    // コピー登録で最新世代の開始以前に始まるときは、重なりではなく開始のエラー（Q&A QC-036。修正依頼 SR-038）
    expect(
      validateDrafts(
        MANAGED_DEF,
        { ...base, start: '2026/01', area: 'A1' },
        existing,
        'copy',
        null
      )
    ).toEqual([
      masterMessage(
        'MSG-E-008',
        '管理対象開始年月は、最新世代の管理対象開始年月（2026/04）より後にしてください。'
      ),
    ]);
  });
  it('未選択は必須エラーを 1 回だけ出す', () => {
    expect(
      validateDrafts(
        MANAGED_DEF,
        { ...base, area: '' },
        existing,
        'create',
        null
      )
    ).toEqual([masterMessage('MSG-E-015', '管理対象エリア')]);
  });
  it('更新では世代管理の終了以外の主キーを変更不可にする（終了は主キーでも変更できる）', () => {
    expect(isPkLocked(MANAGED_DEF, fieldOf('product'), 'update')).toBe(true);
    expect(isPkLocked(MANAGED_DEF, fieldOf('start'), 'update')).toBe(true);
    expect(isPkLocked(MANAGED_DEF, fieldOf('area'), 'update')).toBe(true);
    expect(isPkLocked(MANAGED_DEF, fieldOf('end'), 'update')).toBe(false);
    expect(isPkLocked(MANAGED_DEF, fieldOf('memo'), 'update')).toBe(false);
    expect(updatableFields(MANAGED_DEF).map((f) => f.key)).toEqual([
      'end',
      'memo',
    ]);
  });
  it('コピー登録では適用期間と複数選択の項目以外の主キーを変更不可にする。登録は変更不可にしない', () => {
    expect(isPkLocked(MANAGED_DEF, fieldOf('product'), 'copy')).toBe(true);
    expect(isPkLocked(MANAGED_DEF, fieldOf('start'), 'copy')).toBe(false);
    expect(isPkLocked(MANAGED_DEF, fieldOf('end'), 'copy')).toBe(false);
    expect(isPkLocked(MANAGED_DEF, fieldOf('area'), 'copy')).toBe(false);
    expect(isPkLocked(MANAGED_DEF, fieldOf('product'), 'create')).toBe(false);
  });
  it('更新で終了を変えたときも、他の世代との重なりはエラーにする', () => {
    const rows: MasterRow[] = [
      ...existing,
      {
        id: 'r2',
        product: 'P1',
        start: '2027/04',
        end: END_OF_MONTH,
        area: 'A1',
        memo: '',
        ...audit,
      },
    ];
    const editing = { product: 'P1', start: '2026/04', area: 'A1', memo: '' };
    expect(
      validateDrafts(
        MANAGED_DEF,
        { ...editing, end: '2026/12' },
        rows,
        'update',
        'r1'
      )
    ).toEqual([]);
    expect(
      validateDrafts(
        MANAGED_DEF,
        { ...editing, end: '2027/06' },
        rows,
        'update',
        'r1'
      )
    ).toEqual([masterMessage('MSG-E-016', '管理対象商品の世代', '更新')]);
  });
});

describe('ラジオボタン（SR-018）：候補の一部をラジオボタンで選び、残りは「エリア指定」の入力欄で選ぶ', () => {
  // 管理対象エリア＝「全国」（全国を表す 1 件）か、各エリア。区分は候補をすべてラジオボタンに並べる例
  const AREAS = [
    { code: '999', name: '全国' },
    { code: 'A1', name: '北海道支社' },
    { code: 'A2', name: '東北支社' },
  ];
  const RADIO_DEF: MasterScreenDef = resolveMasterDef({
    routeId: 'radio-test',
    title: '管理対象商品マスタ',
    entityLabel: '管理対象商品',
    fields: [
      {
        key: 'product',
        label: 'サマリ商品',
        kind: 'combo',
        pk: true,
        required: true,
        options: [{ code: 'P1', name: '商品1' }],
      },
      {
        key: 'start',
        label: '管理対象開始年月',
        kind: 'month',
        pk: true,
        required: true,
      },
      { key: 'end', label: '管理対象終了年月', kind: 'month', pk: true },
      {
        key: 'area',
        label: '管理対象エリア',
        kind: 'combo',
        pk: true,
        required: true,
        options: AREAS,
        multiCreate: true,
        radio: { choices: ['999'], restLabel: 'エリア指定' },
      },
      {
        key: 'kbn',
        label: '区分',
        kind: 'select',
        options: [
          { code: '1', name: '対象' },
          { code: '2', name: '対象外' },
        ],
        radio: {},
      },
    ],
    searchKeys: ['product', 'area', 'start'],
    generation: { startKey: 'start', endKey: 'end' },
    copyAction: true,
  });
  const fieldOf = (key: string) => {
    const f = RADIO_DEF.fields.find((x) => x.key === key);
    if (!f) throw new Error(`no field: ${key}`);
    return f;
  };
  const audit = {
    createdBy: 'u',
    createdAt: 't',
    updatedBy: 'u',
    updatedAt: 't',
  };
  const AREA_STATE = radioStateKey('area');
  const base = { product: 'P1', start: '2027/04', end: END_OF_MONTH, kbn: '' };
  const nationwide: MasterRow = {
    id: 'r1',
    product: 'P1',
    start: '2026/04',
    end: '2027/03',
    area: '999',
    kbn: '1',
    ...audit,
  };

  it('ラジオボタンの項目の判定と、ラジオボタンに並べる候補・残りの候補', () => {
    expect(isRadioField(fieldOf('area'))).toBe(true);
    expect(isRadioField(fieldOf('kbn'))).toBe(true);
    expect(isRadioField(fieldOf('product'))).toBe(false);
    expect(hasRadioRest(fieldOf('area'))).toBe(true);
    expect(hasRadioRest(fieldOf('kbn'))).toBe(false);
    expect(radioChoiceOptions(fieldOf('area'))).toEqual([
      { code: '999', name: '全国' },
    ]);
    expect(radioRestOptions(fieldOf('area')).map((o) => o.code)).toEqual([
      'A1',
      'A2',
    ]);
    // choices 未指定は候補のすべてをラジオボタンに並べ、残りは無い
    expect(radioChoiceOptions(fieldOf('kbn')).map((o) => o.code)).toEqual([
      '1',
      '2',
    ]);
    expect(radioRestOptions(fieldOf('kbn'))).toEqual([]);
  });
  it('ペインを開くときの選択：登録は未選択。更新・コピーは行の値で決まる', () => {
    expect(emptyDraft(RADIO_DEF)[AREA_STATE]).toBe('');
    expect(draftFromRow(RADIO_DEF, nationwide)[AREA_STATE]).toBe('999');
    expect(
      draftFromRow(RADIO_DEF, { ...nationwide, area: 'A1' })[AREA_STATE]
    ).toBe(RADIO_REST_VALUE);
    // 残りの候補をまとめない項目は、項目の値がそのまま選択になる（別のキーは持たない）
    expect(emptyDraft(RADIO_DEF)[radioStateKey('kbn')]).toBeUndefined();
    expect(radioStateOf(fieldOf('kbn'), { kbn: '2' })).toBe('2');
    expect(radioStateOf(fieldOf('kbn'), { kbn: '' })).toBe('');
    expect(
      radioStateOf(fieldOf('area'), {
        area: '',
        [AREA_STATE]: RADIO_REST_VALUE,
      })
    ).toBe(RADIO_REST_VALUE);
  });
  it('必須：未選択は項目名で、「エリア指定」を選んで候補を選んでいないときは「エリア指定」で示す', () => {
    expect(
      validateDrafts(
        RADIO_DEF,
        { ...base, area: '', [AREA_STATE]: '' },
        [],
        'create',
        null
      )
    ).toEqual([masterMessage('MSG-E-015', '管理対象エリア')]);
    expect(
      validateDrafts(
        RADIO_DEF,
        { ...base, area: '', [AREA_STATE]: RADIO_REST_VALUE },
        [],
        'create',
        null
      )
    ).toEqual([masterMessage('MSG-E-015', 'エリア指定')]);
  });
  it('全国は 1 件で登録し、エリア指定は選んだエリアごとに 1 件ずつ登録する', () => {
    const all = { ...base, area: '999', [AREA_STATE]: '999' };
    expect(expandDrafts(RADIO_DEF, all, 'create').map((d) => d.area)).toEqual([
      '999',
    ]);
    const each = {
      ...base,
      area: joinMultiValue(['A1', 'A2']),
      [AREA_STATE]: RADIO_REST_VALUE,
    };
    expect(expandDrafts(RADIO_DEF, each, 'create').map((d) => d.area)).toEqual([
      'A1',
      'A2',
    ]);
    // 全国どうしで、既存の世代より前に始まり期間が重なるとエラー。全国とエリア指定は業務キーが違うため重なりを見ない
    expect(
      validateDrafts(
        RADIO_DEF,
        { ...all, start: '2026/01' },
        [nationwide],
        'create',
        null
      )
    ).toEqual([masterMessage('MSG-E-016', '管理対象商品の世代', '登録')]);
    expect(
      validateDrafts(
        RADIO_DEF,
        { ...each, start: '2026/01' },
        [nationwide],
        'create',
        null
      )
    ).toEqual([]);
    // 既存の全国の世代より後に始まる全国の登録は、既存の世代を前月で終わらせるためエラーにしない（SR-018 ④）
    expect(
      validateDrafts(
        RADIO_DEF,
        { ...all, start: '2027/01' },
        [nationwide],
        'create',
        null
      )
    ).toEqual([]);
    expect(
      predecessorOf(RADIO_DEF, [nationwide], { ...all, start: '2027/01' })?.id
    ).toBe('r1');
  });
  it('未保存の入力の判定に使うキーに、ラジオボタンの選択（残りの候補をまとめる項目）を含める', () => {
    expect(draftKeysOf(RADIO_DEF)).toContain(AREA_STATE);
    expect(draftKeysOf(RADIO_DEF)).not.toContain(radioStateKey('kbn'));
    expect(draftKeysOf(RADIO_DEF)).toContain('area');
  });
  it('一覧・確認ダイアログでは、全国も候補の名称で示す', () => {
    expect(optionName(fieldOf('area'), '999')).toBe('全国');
    expect(businessKeyDisplay(RADIO_DEF, nationwide)).toBe(
      'P1:商品1 / 999:全国'
    );
  });
});

describe('適用期間を過ぎた行は編集できない（SR-018 ③。画面ごとの指定 lockExpired）', () => {
  const base: MasterScreenDef = {
    routeId: 'expired-test',
    title: '管理対象商品マスタ',
    entityLabel: '管理対象商品',
    fields: [
      { key: 'product', label: 'サマリ商品', kind: 'text', pk: true },
      { key: 'start', label: '管理対象開始年月', kind: 'month', pk: true },
      { key: 'end', label: '管理対象終了年月', kind: 'month', pk: true },
    ],
    searchKeys: ['product'],
    generation: { startKey: 'start', endKey: 'end' },
  };
  const locked: MasterScreenDef = { ...base, lockExpired: true };
  const row = (end: string) => ({ product: 'P1', start: '2025/04', end });

  it('システム日付（年月）＞終了年月の行だけ編集できない（同じ月・先の月・4000/12 は編集できる）', () => {
    expect(isExpiredRow(locked, row('2026/10'), '2026/11')).toBe(true);
    expect(isExpiredRow(locked, row('2026/11'), '2026/11')).toBe(false);
    expect(isExpiredRow(locked, row('2027/03'), '2026/11')).toBe(false);
    expect(isExpiredRow(locked, row(END_OF_MONTH), '2026/11')).toBe(false);
  });
  it('指定の無い画面・世代管理の無い画面では効かない', () => {
    expect(isExpiredRow(base, row('2020/01'), '2026/11')).toBe(false);
    expect(
      isExpiredRow(
        { ...locked, generation: undefined },
        row('2020/01'),
        '2026/11'
      )
    ).toBe(false);
  });
  it('年月日のマスタは年月日で比べる', () => {
    const daily: MasterScreenDef = {
      ...locked,
      fields: [
        { key: 'product', label: '商品', kind: 'text', pk: true },
        { key: 'start', label: '適用開始年月日', kind: 'date', pk: true },
        { key: 'end', label: '適用終了年月日', kind: 'date' },
      ],
    };
    expect(isExpiredRow(daily, row('2026/11/16'), '2026/11/17')).toBe(true);
    expect(isExpiredRow(daily, row('2026/11/17'), '2026/11/17')).toBe(false);
    expect(isExpiredRow(daily, row(END_OF_TIME), '2026/11/17')).toBe(false);
  });
});

describe('2026-11-25 Q&A QC-025・QC-026・QC-035・QC-036 の回答', () => {
  const def = resolveMasterDef(DEF);
  it('検索条件のラベルは searchLabel があればそれ、無ければ項目名（QC-025）', () => {
    const f = def.fields[0];
    expect(searchLabelOf(f)).toBe('商品');
    expect(searchLabelOf({ ...f, searchLabel: '商品コード・名称' })).toBe(
      '商品コード・名称'
    );
  });

  it('lockOnEdit の項目は、コピー登録・更新では変更不可で、登録では入力できる（QC-035）', () => {
    const lockDef: MasterScreenDef = {
      ...def,
      fields: def.fields.map((f) =>
        f.key === 'net' ? { ...f, lockOnEdit: true } : f
      ),
    };
    const net = lockDef.fields.find((f) => f.key === 'net')!;
    expect(isLockedOnEdit(net, 'create')).toBe(false);
    expect(isLockedOnEdit(net, 'copy')).toBe(true);
    expect(isLockedOnEdit(net, 'update')).toBe(true);
    expect(isFieldLocked(lockDef, net, 'update')).toBe(true);
    // 更新で変更できる項目から外れる（世代管理の終了は残る）
    expect(updatableFields(lockDef).map((f) => f.key)).toEqual(['end']);
    expect(updatableFields(def).map((f) => f.key)).toEqual(['end', 'net']);
  });

  it('コピー登録の適用開始は、同じ業務キーの最新世代の適用開始より後（QC-036）', () => {
    expect(latestStartOf(def, ROWS, 'P1|D1')).toBe('2026/04/01');
    const draft = (start: string) => ({
      product: 'P1',
      office: 'O1',
      dept: 'D1',
      start,
      end: END_OF_TIME,
      net: '1',
    });
    // 最新世代と同じ日・前の日はエラー（重なりのエラーは重ねて出さない）
    const err = masterMessage(
      'MSG-E-008',
      '適用開始年月日は、最新世代の適用開始年月日（2026/04/01）より後にしてください。'
    );
    expect(validateDraft(def, draft('2026/04/01'), ROWS, 'copy', null)).toEqual(
      [err]
    );
    expect(validateDraft(def, draft('2025/10/01'), ROWS, 'copy', null)).toEqual(
      [err]
    );
    // 最新世代より後なら通る（前の世代は前日で終わらせる）
    expect(validateDraft(def, draft('2026/04/02'), ROWS, 'copy', null)).toEqual(
      []
    );
    // 登録（新規）では見ない（同じ業務キーとの重なりは MSG-E-016）
    expect(
      validateDraft(def, draft('2026/04/01'), ROWS, 'create', null)
    ).toEqual([masterMessage('MSG-E-016', 'テストの世代', '登録')]);
    // 業務キーの行が無ければ見ない
    expect(
      validateDraft(
        def,
        { ...draft('2020/01/01'), dept: 'D2', office: 'O2' },
        ROWS,
        'copy',
        null
      )
    ).toEqual([]);
  });

  it('既定の並び順は defaultSort、無ければ defaultSortKey の昇順、どちらも無ければ並べない（QC-026）', () => {
    expect(defaultSortOf(def)).toEqual([]);
    expect(defaultSortOf({ ...def, defaultSortKey: 'net' })).toEqual([
      { key: 'net', dir: 'asc' },
    ]);
    expect(sortRowsByDefault(def, ROWS)).toBe(ROWS);
  });

  it('世代管理は業務キーの最新世代の値で並べ、同じ業務キーの中は最新世代 → 適用開始の新しい順（QC-026）', () => {
    const sortDef: MasterScreenDef = {
      ...def,
      defaultSort: [
        { key: 'start', dir: 'desc' },
        { key: 'product', dir: 'asc' },
      ],
    };
    const rows: MasterRow[] = [
      row('p1-old', 'P1', '2025/04/01', '2026/03/31'),
      row('p2-a', 'P2', '2024/04/01', '2025/03/31'),
      row('p1-new', 'P1', '2026/04/01', END_OF_TIME),
      row('p2-b', 'P2', '2025/04/01', END_OF_TIME),
      row('p3', 'P3', '2026/04/01', END_OF_TIME),
    ];
    // 最新世代の開始：P1＝2026/04/01、P3＝2026/04/01、P2＝2025/04/01 → 開始の降順、同じ開始は商品の昇順
    expect(sortRowsByDefault(sortDef, rows).map((r) => r.id)).toEqual([
      'p1-new',
      'p1-old',
      'p3',
      'p2-b',
      'p2-a',
    ]);
    // 元の配列は変えない
    expect(rows[0].id).toBe('p1-old');
  });

  it('値の無い行は昇順の末尾・降順の先頭（PostgreSQL の既定と同じ）。数値は数値で比べる', () => {
    const plain: MasterScreenDef = {
      routeId: 'plain',
      title: 'プレーン',
      entityLabel: 'プレーン',
      fields: [
        { key: 'code', label: 'コード', kind: 'text', pk: true },
        { key: 'n', label: '数値', kind: 'number' },
      ],
      searchKeys: ['code'],
    };
    const r = (id: string, n: number | null): MasterRow => ({
      id,
      code: id,
      n,
      createdBy: '',
      createdAt: '',
      updatedBy: '',
      updatedAt: '',
    });
    const rows = [r('a', 10), r('b', null), r('c', 9), r('d', 100)];
    expect(
      sortRowsByDefault(
        { ...plain, defaultSort: [{ key: 'n', dir: 'asc' }] },
        rows
      ).map((x) => x.id)
    ).toEqual(['c', 'a', 'd', 'b']);
    expect(
      sortRowsByDefault(
        { ...plain, defaultSort: [{ key: 'n', dir: 'desc' }] },
        rows
      ).map((x) => x.id)
    ).toEqual(['b', 'd', 'a', 'c']);
  });

  it('無効化の解除：無効化済みの行を除いて一意の組が、ほかの有効な行と同じならエラー（QC-024）', () => {
    const ruleDef: MasterScreenDef = {
      routeId: 'rule',
      title: 'ルール',
      entityLabel: 'ルール',
      fields: [
        { key: 'id', label: 'ID', kind: 'text', pk: true, hideInGrid: true },
        { key: 'brand', label: 'ブランド', kind: 'text' },
      ],
      searchKeys: ['brand'],
      inactivation: true,
      uniqueGroups: [{ keys: ['brand'], activeOnly: true }],
    };
    const r = (id: string, brand: string, inactive: boolean): MasterRow => ({
      id,
      brand,
      inactive,
      createdBy: '',
      createdAt: '',
      updatedBy: '',
      updatedAt: '',
    });
    const rows = [r('a', 'B1', false), r('b', 'B1', true), r('c', 'B2', true)];
    expect(reactivateErrors(ruleDef, rows, rows[1])).toEqual([
      masterMessage('MSG-E-012', 'ブランド', 'ルール', '無効化を解除'),
    ]);
    expect(reactivateErrors(ruleDef, rows, rows[2])).toEqual([]);
    // activeOnly でない組・組の無い画面は見ない（無効化済みの行も一意の判定に入っているため）
    expect(
      reactivateErrors(
        { ...ruleDef, uniqueGroups: [{ keys: ['brand'] }] },
        rows,
        rows[1]
      )
    ).toEqual([]);
  });
});
