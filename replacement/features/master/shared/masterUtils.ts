// 型1 マスタメンテ画面の共通ロジック（検索・世代の集約・入力チェック・採番・UL用シート）。
// 画面固有の業務ロジックは持たず、MasterScreenDef の定義だけで動く。
// メッセージの文言は共通メッセージ一覧（constants/masterMessages.ts）から引く（文言をここに書かない）。
// 2026-11-25 Q&A QC-035〜QC-037 の回答（朝比奈 11/25）：コピー登録・更新で変更できない項目（lockOnEdit）、世代管理のコピー登録の適用開始のチェック（最新世代より後）、
// 世代管理のマスタの一意制約を適用期間の重なりで判定。既定の並び順（QC-026）は masterSort.ts。

import * as XLSX from 'xlsx';
import type { SingleComboboxOption } from '@/components/ui/single-combobox';
import { masterMessage } from '@/utils/common/masterMessages';
import type {
  MasterCodeNameOption,
  MasterCriteria,
  MasterCriteriaValue,
  MasterDraft,
  MasterFieldDef,
  MasterGridRow,
  MasterPaneMode,
  MasterRow,
  MasterScreenDef,
  MasterUniqueGroup,
} from './masterTypes';

/** モックのログインユーザー（共通ヘッダーの表示名に合わせる） */
export const MOCK_USER_NAME = 'アサヒ太郎';

/** 無効化フラグの検索条件のキー（項目ではないため予約キーで扱う。値は active／inactive の配列） */
export const INACTIVE_CRITERIA_KEY = '__inactive';

/** 有効なデータの適用終了年月日。適用終了は必ず設定する（Q&A No.34⑧、現行と同じ） */
export const END_OF_TIME = '4000/12/31';
/** 適用期間が年月のマスタの、有効なデータの適用終了年月 */
export const END_OF_MONTH = '4000/12';

/** 適用期間の粒度（適用終了の項目が年月なら month） */
export const periodKind = (def: MasterScreenDef): 'date' | 'month' =>
  def.generation && fieldByKey(def, def.generation.endKey)?.kind === 'month'
    ? 'month'
    : 'date';

/** 画面ごとの「有効なデータの適用終了」（年月日は 4000/12/31、年月は 4000/12） */
export const endOfTimeOf = (def: MasterScreenDef): string =>
  periodKind(def) === 'month' ? END_OF_MONTH : END_OF_TIME;

/** 世代管理の適用開始の検索条件（From〜To）のキー */
export const startFromKey = (def: MasterScreenDef): string =>
  `${def.generation?.startKey ?? ''}From`;
export const startToKey = (def: MasterScreenDef): string =>
  `${def.generation?.startKey ?? ''}To`;

const pad2 = (n: number): string => String(n).padStart(2, '0');

/** 今日（YYYY/MM/DD） */
export const todayString = (): string => {
  const d = new Date();
  return `${d.getFullYear()}/${pad2(d.getMonth() + 1)}/${pad2(d.getDate())}`;
};

/** 現在日時（YYYY/MM/DD HH:mm）。作成日時・更新日時に使う */
export const nowString = (): string => {
  const d = new Date();
  return `${todayString()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

/** システム日付（適用期間の粒度に合わせる。年月日は YYYY/MM/DD、年月は YYYY/MM） */
export const currentPeriod = (def: MasterScreenDef): string =>
  periodKind(def) === 'month' ? todayString().slice(0, 7) : todayString();

/**
 * 適用期間を過ぎたため編集できない行か（lockExpired の画面だけ。世代管理の終了がシステム日付より前）。
 * 例：管理対象商品マスタ＝システム日付（年月）＞管理対象終了年月（修正依頼 SR-018 ③、Q&A QM-052）
 */
export const isExpiredRow = (
  def: MasterScreenDef,
  row: Record<string, unknown>,
  today: string = currentPeriod(def)
): boolean => {
  const gen = def.generation;
  if (!def.lockExpired || !gen) return false;
  const end = String(row[gen.endKey] ?? '');
  return end !== '' && end < today;
};

/** 日付入力（YYYY/MM/DD）の形式チェック */
export const isValidDateString = (value: string): boolean =>
  /^\d{4}\/\d{2}\/\d{2}$/.test(value);

/** 年月入力（YYYY/MM）の形式チェック */
export const isValidMonthString = (value: string): boolean =>
  /^\d{4}\/\d{2}$/.test(value);

/** 項目の種類に応じた形式チェック（date＝年月日、month＝年月） */
export const isValidPeriodValue = (
  kind: MasterFieldDef['kind'],
  value: string
): boolean =>
  kind === 'month' ? isValidMonthString(value) : isValidDateString(value);

/** 検索条件のラベル（searchLabel があればそれ、無ければ項目名。Q&A QC-025） */
export const searchLabelOf = (field: MasterFieldDef): string =>
  field.searchLabel ?? field.label;

export const fieldByKey = (
  def: MasterScreenDef,
  key: string
): MasterFieldDef | undefined => def.fields.find((f) => f.key === key);

/** 入力項目（右ペインに出す項目） */
export const formFields = (def: MasterScreenDef): MasterFieldDef[] =>
  def.fields.filter((f) => !f.hideInForm);

/**
 * 主キーの項目へ親としてつながる項目か（事業場→部署→社員の事業場・部署など）。
 * 主キーを絞り込むための項目で、主キーが変更不可のときは一緒に変更不可になる
 */
export const isAncestorOfPk = (def: MasterScreenDef, key: string): boolean =>
  def.fields.some(
    (c) => c.parentKey === key && (c.pk === true || isAncestorOfPk(def, c.key))
  );

/** 複数選択の入力値（multiCreate の項目）を 1 つの文字列で持つときの区切り（コードに現れない文字） */
const MULTI_VALUE_SEPARATOR = '\t';
/** 複数選択の入力値を値の並びへ（未選択は空の並び） */
export const splitMultiValue = (value: string): string[] =>
  value === '' ? [] : value.split(MULTI_VALUE_SEPARATOR);
/** 値の並びを複数選択の入力値へ */
export const joinMultiValue = (values: string[]): string =>
  values.join(MULTI_VALUE_SEPARATOR);

/**
 * 登録・コピー登録のペインで複数選択にし、選んだ値ごとに 1 件ずつ登録する項目か（Q&A QC-016）。
 * 更新ペインは 1 件を直すため対象外（単一選択）
 */
export const isMultiCreateField = (
  field: MasterFieldDef,
  mode: MasterPaneMode
): boolean =>
  field.multiCreate === true &&
  mode !== 'update' &&
  (field.kind === 'combo' || field.kind === 'select');

/** 右ペインの入力をラジオボタンにする項目か（combo／select で radio の指定があるもの。修正依頼 SR-018） */
export const isRadioField = (field: MasterFieldDef): boolean =>
  field.radio !== undefined &&
  (field.kind === 'combo' || field.kind === 'select');

/** 残りの候補を 1 つのラジオボタンにまとめる項目か（radio.restLabel があるもの。例：「エリア指定」） */
export const hasRadioRest = (field: MasterFieldDef): boolean =>
  isRadioField(field) && Boolean(field.radio?.restLabel);

/** ラジオボタンに並べる候補（radio.choices の順。未指定は候補のすべて） */
export const radioChoiceOptions = (
  field: MasterFieldDef
): MasterCodeNameOption[] => {
  const all = field.options ?? [];
  const codes = field.radio?.choices;
  if (!codes) return all;
  return codes
    .map((code) => all.find((o) => o.code === code))
    .filter((o): o is MasterCodeNameOption => Boolean(o));
};

/** 残りの候補（ラジオボタンに並べた候補を除く）。「残りの候補から選ぶ」ラジオボタンの下の入力欄に出す */
export const radioRestOptions = (
  field: MasterFieldDef
): MasterCodeNameOption[] => {
  const choiceCodes = radioChoiceOptions(field).map((o) => o.code);
  return (field.options ?? []).filter((o) => !choiceCodes.includes(o.code));
};

/** 「残りの候補から選ぶ」ラジオボタンを選んでいることを表す値（候補のコードに現れない値） */
export const RADIO_REST_VALUE = '__rest';

/**
 * ラジオボタンの選択を入力値（MasterDraft）に持つときのキー。
 * 「残りの候補から選ぶ」を選んで、まだ候補を選んでいない状態を区別するために、項目の値とは別に持つ（行には保存しない）
 */
export const radioStateKey = (key: string): string => `${key}__radio`;

/** 項目の値からラジオボタンの選択を求める（空＝未選択、候補のコード、RADIO_REST_VALUE） */
export const radioStateFromValue = (
  field: MasterFieldDef,
  value: string
): string => {
  if (value === '') return '';
  if (radioChoiceOptions(field).some((o) => o.code === value)) return value;
  return hasRadioRest(field) ? RADIO_REST_VALUE : '';
};

/** 入力値からラジオボタンの選択を求める（残りの候補をまとめる項目は別のキーで持つ。それ以外は項目の値そのもの） */
export const radioStateOf = (
  field: MasterFieldDef,
  draft: MasterDraft
): string =>
  hasRadioRest(field)
    ? (draft[radioStateKey(field.key)] ?? '')
    : radioStateFromValue(field, draft[field.key] ?? '');

/** 入力値のキー（項目のキー＋ラジオボタンの選択のキー）。未保存の入力があるかの判定に使う */
export const draftKeysOf = (def: MasterScreenDef): string[] => [
  ...def.fields.map((f) => f.key),
  ...def.fields.filter(hasRadioRest).map((f) => radioStateKey(f.key)),
];

/** ラジオボタンの選択を入力値に足す（ペインを開くとき。項目の値から求める） */
const withRadioState = (
  def: MasterScreenDef,
  draft: MasterDraft
): MasterDraft =>
  def.fields.filter(hasRadioRest).reduce<MasterDraft>(
    (acc, f) => ({
      ...acc,
      [radioStateKey(f.key)]: radioStateFromValue(f, acc[f.key] ?? ''),
    }),
    draft
  );

/**
 * 主キーの項目を変更不可にするか。
 * ・更新：世代管理の終了以外の主キー（終了は適用期間を途中で終えるために変更できる。Q&A QC-017。型1 ルール R-32）
 * ・コピー登録：適用期間（開始・終了）と、複数選択して値ごとに登録する項目以外の主キー（Q&A No.34⑦、QC-016）
 * ・登録：変更不可にしない
 */
export const isPkLocked = (
  def: MasterScreenDef,
  field: MasterFieldDef,
  mode: MasterPaneMode
): boolean => {
  if (field.pk !== true) return false;
  const gen = def.generation;
  if (mode === 'update') return field.key !== gen?.endKey;
  if (mode === 'copy')
    return (
      field.key !== gen?.startKey &&
      field.key !== gen?.endKey &&
      !isMultiCreateField(field, mode)
    );
  return false;
};

/**
 * コピー登録・更新では変更できない項目か（画面定義の lockOnEdit。登録では入力できる）。
 * 型1 の標準ではなく画面ごとの指定（Q&A QC-035。一般卸メッシュのユニーク制約の 4 項目＝修正依頼 SR-037）
 */
export const isLockedOnEdit = (
  field: MasterFieldDef,
  mode: MasterPaneMode
): boolean => field.lockOnEdit === true && mode !== 'create';

/** 右ペインで変更できない項目か（主キーの変更不可＋コピー登録・更新では変更不可の指定。固定値は呼び出し側で見る） */
export const isFieldLocked = (
  def: MasterScreenDef,
  field: MasterFieldDef,
  mode: MasterPaneMode
): boolean => isPkLocked(def, field, mode) || isLockedOnEdit(field, mode);

/**
 * 更新ペインで変更できる項目（主キー・固定値・表示のみ・主キーの親（絞り込み用の項目）・更新では変更不可の項目を除く。
 * 世代管理の終了は主キーに含まれていても変更できる）
 */
export const updatableFields = (def: MasterScreenDef): MasterFieldDef[] =>
  formFields(def).filter(
    (f) =>
      !isFieldLocked(def, f, 'update') &&
      !f.readOnly &&
      f.fixedValue === undefined &&
      !isAncestorOfPk(def, f.key)
  );

/**
 * 更新ペイン（操作列の編集アイコン・行のダブルクリック）を設けるか。
 * 変更できる項目が無いマスタ（主キーと無効化フラグだけ。システム管理者設定など）は
 * 登録・無効化・削除だけにする（Q&A QM-033。型1 ルール R-63）。画面定義では指定せず、項目から判定する
 */
export const hasUpdate = (def: MasterScreenDef): boolean =>
  updatableFields(def).length > 0;

/** 幅の広い入力欄にする文字数（この文字数以上の text と textarea。Q&A QM-034） */
export const WIDE_TEXT_LENGTH = 40;
export const isWideField = (field: MasterFieldDef): boolean =>
  field.kind === 'textarea' ||
  (field.kind === 'text' && (field.maxLength ?? 0) >= WIDE_TEXT_LENGTH);

/** 複数行の入力欄の行数（約 50 文字で 1 行。3〜6 行） */
export const textareaRows = (field: MasterFieldDef): number =>
  Math.min(6, Math.max(3, Math.ceil((field.maxLength ?? 150) / 50)));

/** 右ペインの幅（rem）。幅の広い入力欄を持つ画面は広げて開く（利用者はドラッグで変えられる） */
export const PANE_WIDTH_REM = 34;
export const PANE_WIDTH_WIDE_REM = 44;
export const paneWidthOf = (def: MasterScreenDef): number =>
  formFields(def).some(isWideField) ? PANE_WIDTH_WIDE_REM : PANE_WIDTH_REM;

/** 検索条件の値を配列にそろえる（複数選択の項目は配列、それ以外は空文字＝未入力） */
export const criteriaValues = (
  value: MasterCriteriaValue | undefined
): string[] => (Array.isArray(value) ? value : value ? [value] : []);

/** 検索条件に値が入っているか */
export const hasCriteriaValue = (
  value: MasterCriteriaValue | undefined
): boolean => (Array.isArray(value) ? value.length > 0 : Boolean(value));

/**
 * 全マスタ共通のルールを画面定義に当てる（画面ごとの定義で外せないようにする）。
 * ・適用終了は必須（Q&A No.34⑧）
 * ・適用終了は検索条件にしない（適用開始の From〜To だけ。Q&A No.34②）
 */
export const resolveMasterDef = (def: MasterScreenDef): MasterScreenDef => {
  const gen = def.generation;
  if (!gen) return def;
  return {
    ...def,
    fields: def.fields.map((f) =>
      f.key === gen.endKey ? { ...f, required: true } : f
    ),
    searchKeys: def.searchKeys.filter((k) => k !== gen.endKey),
  };
};

/**
 * 親項目の選択値で子の候補を絞る（親が未選択なら全件）。
 * 検索条件は親が複数選択のため配列を受け付ける（選んだ親のいずれかに属する候補）
 */
export const childOptions = (
  field: MasterFieldDef,
  parentValue: MasterCriteriaValue | undefined
): { code: string; name: string }[] => {
  const all = field.options ?? [];
  const parents = criteriaValues(parentValue);
  if (!field.parentOf || parents.length === 0) return all;
  return all.filter((o) => parents.includes(field.parentOf?.[o.code] ?? ''));
};

/** 業務キーを構成する項目（主キーのうち世代管理の適用開始・終了を除く。自動採番のコードも業務キー） */
export const businessKeyFields = (def: MasterScreenDef): MasterFieldDef[] =>
  def.fields.filter(
    (f) =>
      f.pk &&
      f.key !== def.generation?.startKey &&
      f.key !== def.generation?.endKey
  );

/** ユニーク制約の項目（主キーとは別に重複を禁じる組）。fields の unique を 1 つの組として扱う */
export const uniqueKeyFields = (def: MasterScreenDef): MasterFieldDef[] =>
  def.fields.filter((f) => f.unique);

/** 一意制約の組の一覧（fields の unique ＋ uniqueGroups） */
export const uniqueGroupsOf = (def: MasterScreenDef): MasterUniqueGroup[] => {
  const groups: MasterUniqueGroup[] = [];
  const uniq = uniqueKeyFields(def);
  if (uniq.length > 0) groups.push({ keys: uniq.map((f) => f.key) });
  return groups.concat(def.uniqueGroups ?? []);
};

/** 確認ダイアログ・メッセージで行を示す項目（displayKeys があればそれ、無ければ業務キー） */
export const displayKeyFields = (def: MasterScreenDef): MasterFieldDef[] =>
  def.displayKeys
    ? def.displayKeys
        .map((k) => fieldByKey(def, k))
        .filter((f): f is MasterFieldDef => Boolean(f))
    : businessKeyFields(def);

/** 行の業務キー（表示・重複判定に使う） */
export const businessKeyOf = (
  def: MasterScreenDef,
  row: Record<string, unknown>
): string =>
  businessKeyFields(def)
    .map((f) => String(row[f.key] ?? ''))
    .join('|');

/** 項目名を「・」でつなぐ（メッセージの差し込み用） */
const labelsOf = (fields: MasterFieldDef[]): string =>
  fields.map((f) => f.label).join('・');

/** combo／select のコードに対応する名称。値が無いときは emptyLabel（例：「指定なし」） */
export const optionName = (field: MasterFieldDef, code: unknown): string => {
  const c = String(code ?? '');
  if (!c) return field.emptyLabel ?? '';
  return field.options?.find((o) => o.code === c)?.name ?? c;
};

/** コード・名称の候補を検索付きコンボボックスの選択肢へ変換する（value＝コード） */
export const toComboOptions = (
  options: { code: string; name: string }[] | undefined
): SingleComboboxOption[] =>
  (options ?? []).map((o) => ({ value: o.code, label: o.name, code: o.code }));

/** 数値の表示書式（一覧・右ペインの表示用。入力欄は生の文字列のまま） */
export const formatNumber = (field: MasterFieldDef, value: unknown): string => {
  if (value === null || value === undefined || value === '') return '';
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  switch (field.format) {
    case 'decimal2':
      return n.toLocaleString('ja-JP', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    case 'decimal4':
      return n.toLocaleString('ja-JP', {
        minimumFractionDigits: 4,
        maximumFractionDigits: 4,
      });
    default:
      return n.toLocaleString('ja-JP', { maximumFractionDigits: 0 });
  }
};

/**
 * 親子の連動を当てた値を返す（検索条件・右ペイン共通）。
 * 子を選ぶと親を自動で設定し（検索条件は所属する親を追加し）、親を変えたら親に合わない子をクリアする
 * （画面設計標準 3.2 2/2・02 §9-2 のルール①②④）。
 * 親子は 2 段以上でもよい（事業場→部署→社員。Q&A QM-032）：子を選ぶと親の親まで設定し、親を変えると子の子まで見直す
 */
export const withCascade = <T extends Record<string, MasterCriteriaValue>>(
  def: MasterScreenDef,
  values: T,
  key: string,
  value: MasterCriteriaValue
): T => {
  const next: Record<string, MasterCriteriaValue> = { ...values, [key]: value };
  // 子を選んだら所属する親を設定する（検索条件＝配列は親に追加、右ペイン＝文字列は置き換え）。親の親へも順に
  let child = fieldByKey(def, key);
  let childValue: MasterCriteriaValue = value;
  while (child?.parentKey && child.parentOf && hasCriteriaValue(childValue)) {
    const parentOf = child.parentOf;
    const parentKey = child.parentKey;
    const parents = criteriaValues(childValue)
      .map((v) => parentOf[v])
      .filter((p): p is string => Boolean(p));
    if (Array.isArray(childValue)) {
      const current = criteriaValues(next[parentKey]);
      next[parentKey] = [
        ...current,
        ...parents.filter((p) => !current.includes(p)),
      ];
    } else if (parents[0]) {
      next[parentKey] = parents[0];
    }
    childValue = next[parentKey];
    child = fieldByKey(def, parentKey);
  }
  // 親を変えたら、親に合わない子（子の子も）の値を外す。親が未選択なら子は絞らない
  const ancestorValues = criteriaValues(next[key]);
  if (ancestorValues.length === 0) return next as T;
  const descendants = (k: string): MasterFieldDef[] =>
    def.fields
      .filter((f) => f.parentKey === k)
      .flatMap((c) => [c, ...descendants(c.key)]);
  descendants(key).forEach((d) => {
    const dv = next[d.key];
    if (!hasCriteriaValue(dv)) return;
    // 子の値から親を順にたどって、変更した項目の値に当たるものを求める
    const toAncestor = (v: string): string => {
      let f: MasterFieldDef | undefined = d;
      let code = v;
      while (f && f.key !== key) {
        code = f.parentOf?.[code] ?? '';
        f = f.parentKey ? fieldByKey(def, f.parentKey) : undefined;
      }
      return code;
    };
    const belongs = (v: string) => ancestorValues.includes(toAncestor(v));
    if (Array.isArray(dv)) next[d.key] = dv.filter(belongs);
    else if (!belongs(dv)) next[d.key] = '';
  });
  return next as T;
};

/** 新規登録の初期値（固定値の項目はその値、適用終了は 4000/12/31（年月は 4000/12）、他は空） */
export const emptyDraft = (def: MasterScreenDef): MasterDraft =>
  withRadioState(
    def,
    Object.fromEntries(
      def.fields.map((f) => {
        if (f.fixedValue !== undefined) return [f.key, f.fixedValue];
        if (f.key === def.generation?.endKey) return [f.key, endOfTimeOf(def)];
        return [f.key, ''];
      })
    )
  );

/** 行から入力値へ（更新・コピーの初期値） */
export const draftFromRow = (
  def: MasterScreenDef,
  row: MasterRow
): MasterDraft =>
  withRadioState(
    def,
    Object.fromEntries(
      def.fields.map((f) => [
        f.key,
        row[f.key] == null ? '' : String(row[f.key]),
      ])
    )
  );

/** 入力値から行の項目値へ（number は数値に変換） */
export const rowValuesFromDraft = (
  def: MasterScreenDef,
  draft: MasterDraft
): Record<string, unknown> =>
  Object.fromEntries(
    def.fields.map((f) => {
      const v = draft[f.key] ?? '';
      if (f.kind === 'number') return [f.key, v === '' ? null : Number(v)];
      return [f.key, v];
    })
  );

/** 業務キーごとの最新世代（適用開始が最も新しい世代） */
export const latestGenerationByKey = (
  def: MasterScreenDef,
  rows: MasterRow[]
): Map<string, MasterRow> => {
  const startKey = def.generation?.startKey ?? '';
  const latest = new Map<string, MasterRow>();
  rows.forEach((row) => {
    const group = businessKeyOf(def, row);
    const current = latest.get(group);
    if (
      !current ||
      String(row[startKey] ?? '') > String(current[startKey] ?? '')
    ) {
      latest.set(group, row);
    }
  });
  return latest;
};

/**
 * 検索条件を適用する（検索ボタンは無く、条件変更のたびに呼ばれる）。
 * 選択肢のある項目は複数選択（いずれかに一致。未選択＝条件なし）、他の条件とは AND。
 * 世代管理のマスタは各業務キーの最新世代で判定し、当てはまった業務キーは全世代を返す
 * （展開すれば過去の世代も見られる。Q&A No.34②）。
 */
export const applyCriteria = (
  def: MasterScreenDef,
  rows: MasterRow[],
  criteria: MasterCriteria
): MasterRow[] => {
  const active = Object.entries(criteria).filter(([, v]) =>
    hasCriteriaValue(v)
  );
  if (active.length === 0) return rows;
  const fromKey = startFromKey(def);
  const toKey = startToKey(def);
  const matches = (row: MasterRow): boolean =>
    active.every(([key, value]) => {
      if (key === INACTIVE_CRITERIA_KEY) {
        // 有効・無効の複数選択（両方なら条件なし）
        const states = criteriaValues(value);
        if (states.includes('active') && states.includes('inactive'))
          return true;
        return states.includes('inactive')
          ? row.inactive === true
          : !row.inactive;
      }
      if (def.generation && (key === fromKey || key === toKey)) {
        // 適用開始の From〜To（両端を含む）
        const start = String(row[def.generation.startKey] ?? '');
        const v = String(value);
        return key === fromKey ? start >= v : start <= v;
      }
      const field = fieldByKey(def, key);
      if (!field) return true;
      const cell = String(row[key] ?? '');
      if (Array.isArray(value)) return value.includes(cell);
      switch (field.kind) {
        case 'text':
        case 'textarea': {
          const keys = [key, ...(field.searchAlsoKeys ?? [])];
          return keys.some((k) => String(row[k] ?? '').includes(value));
        }
        default:
          return cell === value;
      }
    });
  if (!def.generation) return rows.filter(matches);
  const hitKeys = new Set<string>();
  latestGenerationByKey(def, rows).forEach((row, group) => {
    if (matches(row)) hitKeys.add(group);
  });
  return rows.filter((row) => hitKeys.has(businessKeyOf(def, row)));
};

/**
 * 世代の情報を付ける。業務キーごとに最新世代（適用開始が最も新しい世代）を
 * 集約行（親）とし、それ以外の世代（過去の世代）を子にする。世代管理を持たない画面は全行が親になる。
 */
export const withGenerationInfo = (
  def: MasterScreenDef,
  rows: MasterRow[]
): MasterGridRow[] => {
  const gen = def.generation;
  if (!gen) {
    return rows.map((row) => ({
      ...row,
      generationGroup: row.id,
      isLatestGeneration: true,
      treePath: [row.id],
    }));
  }
  const latestByGroup = latestGenerationByKey(def, rows);
  return rows.map((row) => {
    const group = businessKeyOf(def, row);
    const isLatest = latestByGroup.get(group)?.id === row.id;
    return {
      ...row,
      generationGroup: group,
      isLatestGeneration: isLatest,
      treePath: isLatest ? [group] : [group, row.id],
    };
  });
};

/** 同じ業務キーの最新世代の適用開始（その業務キーの行が無ければ空） */
export const latestStartOf = (
  def: MasterScreenDef,
  rows: MasterRow[],
  businessKey: string
): string => {
  const gen = def.generation;
  if (!gen) return '';
  return rows
    .filter((r) => businessKeyOf(def, r) === businessKey)
    .reduce((acc, r) => {
      const s = String(r[gen.startKey] ?? '');
      return s > acc ? s : acc;
    }, '');
};

/** 自動採番（既存の最大番号＋1。採番ルールは業務チームへ確認中） */
export const nextAutoNumber = (
  rows: MasterRow[],
  key: string,
  prefix: string,
  width = 4
): string => {
  const max = rows.reduce((acc, row) => {
    const v = String(row[key] ?? '');
    if (!v.startsWith(prefix)) return acc;
    const n = Number(v.slice(prefix.length));
    return Number.isNaN(n) ? acc : Math.max(acc, n);
  }, 0);
  return `${prefix}${String(max + 1).padStart(width, '0')}`;
};

/** 日付（YYYY/MM/DD）の前日 */
export const dayBefore = (date: string): string => {
  const [y, m, d] = date.split('/').map(Number);
  const dt = new Date(y, m - 1, d - 1);
  return `${dt.getFullYear()}/${pad2(dt.getMonth() + 1)}/${pad2(dt.getDate())}`;
};

/** 年月（YYYY/MM）の前月 */
export const monthBefore = (month: string): string => {
  const [y, m] = month.split('/').map(Number);
  const dt = new Date(y, m - 2, 1);
  return `${dt.getFullYear()}/${pad2(dt.getMonth() + 1)}`;
};

/** 適用期間の粒度に応じた「ひとつ前」（年月日なら前日、年月なら前月） */
export const periodBefore = (def: MasterScreenDef, value: string): string =>
  periodKind(def) === 'month' ? monthBefore(value) : dayBefore(value);

/**
 * 新しい世代を登録したときに、適用終了を自動で前日（前月）にする前の世代（10/21 朝比奈決定）。
 * 同じ業務キーで、新しい世代の適用開始より前に始まる最も新しい世代のうち、期間が重なるもの。
 * 適用終了が主キーに含まれるマスタ（管理対象商品）も対象にする（修正依頼 SR-018 ④、朝比奈 2026-11-17。
 * 世代管理の終了は主キーに含まれていても更新できるため＝Q&A QC-017。それまでは対象外で、重なりはエラーだった）。
 */
export const predecessorOf = (
  def: MasterScreenDef,
  rows: MasterRow[],
  draft: MasterDraft
): MasterRow | undefined => {
  const gen = def.generation;
  if (!gen) return undefined;
  const start = draft[gen.startKey] ?? '';
  if (!isValidPeriodValue(fieldByKey(def, gen.startKey)?.kind ?? 'date', start))
    return undefined;
  const key = businessKeyOf(def, draft);
  const prev = rows
    .filter(
      (r) =>
        businessKeyOf(def, r) === key && String(r[gen.startKey] ?? '') < start
    )
    .sort((a, b) =>
      String(b[gen.startKey] ?? '').localeCompare(String(a[gen.startKey] ?? ''))
    )[0];
  return prev && String(prev[gen.endKey] ?? '') >= start ? prev : undefined;
};

/** 数値入力の整数部の桁数（符号・小数は数えない） */
export const integerDigitsOf = (value: string): number =>
  value.replace(/^-/, '').split('.')[0].length;

/** 項目ごとの入力チェック（必須・形式・文字数・桁と範囲）。他の行は見ない */
const validateFieldValues = (
  def: MasterScreenDef,
  draft: MasterDraft
): string[] => {
  const errors: string[] = [];
  formFields(def).forEach((f) => {
    if (f.readOnly) return;
    const v = (draft[f.key] ?? '').trim();
    if (f.required && v === '') {
      // 「残りの候補から選ぶ」ラジオボタン（例：「エリア指定」）を選んで候補を選んでいないときは、その入力欄の名前で示す
      const label =
        hasRadioRest(f) && radioStateOf(f, draft) === RADIO_REST_VALUE
          ? (f.radio?.restLabel ?? f.label)
          : f.label;
      errors.push(masterMessage('MSG-E-015', label));
      return;
    }
    if (v === '') return;
    if (f.kind === 'number') {
      const n = Number(v);
      if (Number.isNaN(n)) {
        errors.push(masterMessage('MSG-E-004', f.label));
      } else if (f.min !== undefined && n < f.min) {
        // 決定事項で決めた業務上の下限（例：適用優先順は 1 以上）
        errors.push(masterMessage('MSG-E-013', f.label, String(f.min)));
      } else if (
        (f.max !== undefined && n > f.max) ||
        (f.maxDigits !== undefined && integerDigitsOf(v) > f.maxDigits)
      ) {
        // 上限・桁の超過（共通メッセージに上限専用の文言が無いため「値が正しくありません」）
        errors.push(masterMessage('MSG-E-004', f.label));
      }
    }
    if (
      (f.kind === 'text' || f.kind === 'textarea') &&
      f.maxLength !== undefined &&
      [...v].length > f.maxLength
    ) {
      // 文字数の上限（入力欄でも超える文字を受け付けない。共通メッセージに文字数専用の文言が無いため「値が正しくありません」）
      errors.push(masterMessage('MSG-E-004', f.label));
    }
    if (f.kind === 'date' && !isValidDateString(v)) {
      errors.push(
        masterMessage(
          'MSG-E-008',
          `${f.label}は YYYY/MM/DD の形式で入力してください。`
        )
      );
    }
    if (f.kind === 'month' && !isValidMonthString(v)) {
      errors.push(
        masterMessage(
          'MSG-E-008',
          `${f.label}は YYYY/MM の形式で入力してください。`
        )
      );
    }
  });
  return errors;
};

/** 他の行との関係のチェック（適用期間の前後・コピー登録の適用開始・業務キーの重複・一意制約・世代の期間重複） */
const validateAgainstRows = (
  def: MasterScreenDef,
  draft: MasterDraft,
  rows: MasterRow[],
  mode: MasterPaneMode,
  editingId: string | null
): string[] => {
  const errors: string[] = [];
  const op = mode === 'update' ? '更新' : '登録';
  const others = rows.filter((r) => r.id !== editingId || mode !== 'update');
  const gen = def.generation;
  const bizFields = businessKeyFields(def);
  const keyOfDraft = businessKeyOf(def, draft);
  // 自動採番のコードが業務キーのとき、新規登録ではまだ値が無いので業務キーの重複は見ない
  const keyKnown = bizFields.every((f) => (draft[f.key] ?? '') !== '');
  // 前の世代は登録時に適用終了を前日（前月）にするため、重なりの判定から外す
  const predecessor =
    gen && mode !== 'update' ? predecessorOf(def, rows, draft) : undefined;
  if (gen) {
    const start = draft[gen.startKey] ?? '';
    const end = draft[gen.endKey] ?? '';
    const startLabel = fieldByKey(def, gen.startKey)?.label ?? '適用開始';
    if (start && end < start) {
      const endLabel = fieldByKey(def, gen.endKey)?.label ?? '適用終了';
      errors.push(
        masterMessage(
          'MSG-E-008',
          `${endLabel}は${startLabel}以降にしてください。`
        )
      );
    }
    // コピー登録：新しい世代の適用開始は、同じ業務キーの最新世代の適用開始より後にする
    // （以前だと前の世代の適用終了が適用開始より前になり、世代が壊れる。Q&A QC-036。修正依頼 SR-038）。
    // このエラーのときは、最新世代との期間の重なりのエラーは重ねて出さない
    const latestStart =
      mode === 'copy' && keyKnown && start
        ? latestStartOf(def, others, keyOfDraft)
        : '';
    const notAfterLatest = latestStart !== '' && start <= latestStart;
    if (notAfterLatest) {
      errors.push(
        masterMessage(
          'MSG-E-008',
          `${startLabel}は、最新世代の${startLabel}（${latestStart}）より後にしてください。`
        )
      );
    }
    const overlapped =
      !notAfterLatest &&
      keyKnown &&
      others.find((r) => {
        if (r.id === predecessor?.id) return false;
        if (businessKeyOf(def, r) !== keyOfDraft) return false;
        const rs = String(r[gen.startKey] ?? '');
        const re = String(r[gen.endKey] ?? '');
        return rs <= end && start <= re;
      });
    if (overlapped) {
      errors.push(masterMessage('MSG-E-016', `${def.entityLabel}の世代`, op));
    }
  } else if (keyKnown) {
    const duplicated = others.some((r) => businessKeyOf(def, r) === keyOfDraft);
    if (duplicated) {
      errors.push(
        masterMessage('MSG-E-012', labelsOf(bizFields), def.entityLabel, op)
      );
    }
  }
  // 一意制約：同じ値の組を重複して登録できない（未設定も同じ値として比べる）。
  // 世代管理のマスタは、同じ値の組で適用期間が重なる、業務キーが違うデータがあればエラー（Q&A QC-037。修正依頼 SR-039）。
  // 同じ業務キーの世代どうしの重なりは、上の世代の期間重複（MSG-E-016）で見る
  uniqueGroupsOf(def).forEach((group) => {
    const fields = group.keys
      .map((k) => fieldByKey(def, k))
      .filter((f): f is MasterFieldDef => Boolean(f));
    if (fields.length === 0) return;
    const sameValues = (r: MasterRow): boolean =>
      (!group.activeOnly || r.inactive !== true) &&
      fields.every((f) => String(r[f.key] ?? '') === (draft[f.key] ?? ''));
    if (!gen) {
      if (others.some(sameValues))
        errors.push(
          masterMessage('MSG-E-012', labelsOf(fields), def.entityLabel, op)
        );
      return;
    }
    const start = draft[gen.startKey] ?? '';
    const end = draft[gen.endKey] ?? '';
    const periodOverlaps = (r: MasterRow): boolean =>
      String(r[gen.startKey] ?? '') <= end &&
      start <= String(r[gen.endKey] ?? '');
    const conflicted = others.some(
      (r) =>
        businessKeyOf(def, r) !== keyOfDraft &&
        sameValues(r) &&
        periodOverlaps(r)
    );
    if (conflicted) {
      errors.push(
        masterMessage(
          'MSG-E-012',
          labelsOf(fields),
          `${def.entityLabel}（適用期間が重なるもの）`,
          op
        )
      );
    }
  });
  return errors;
};

/**
 * 入力チェック（フロント側）。
 * 必須・形式・文字数・桁と範囲・適用期間の前後・業務キーの重複・一意制約・世代の期間重複を検査し、
 * エラー文言（共通メッセージ一覧）の配列を返す（右ペイン上部にまとめて表示する）。
 */
export const validateDraft = (
  def: MasterScreenDef,
  draft: MasterDraft,
  rows: MasterRow[],
  mode: MasterPaneMode,
  editingId: string | null
): string[] => {
  const fieldErrors = validateFieldValues(def, draft);
  if (fieldErrors.length > 0) return fieldErrors;
  return validateAgainstRows(def, draft, rows, mode, editingId);
};

/**
 * 複数選択して値ごとに登録する項目（multiCreate）の入力値を、値ごとの入力値に分ける。
 * 複数選択の項目が無い・1 つしか選んでいないときは元の 1 件をそのまま返す（Q&A QC-016）
 */
export const expandDrafts = (
  def: MasterScreenDef,
  draft: MasterDraft,
  mode: MasterPaneMode
): MasterDraft[] =>
  formFields(def)
    .filter((f) => isMultiCreateField(f, mode))
    .reduce<MasterDraft[]>(
      (acc, f) => {
        const values = splitMultiValue(draft[f.key] ?? '');
        if (values.length <= 1) return acc;
        return acc.flatMap((d) => values.map((v) => ({ ...d, [f.key]: v })));
      },
      [draft]
    );

/**
 * 入力チェック（複数選択して値ごとに登録する項目に対応した版。画面はこちらを使う）。
 * 項目ごとのチェックは 1 回、他の行との関係のチェック（重複・適用期間の重なり）は値ごとに行い、
 * 複数の値を選んでいるときはエラー文言の前に値の名称を付ける（どの値のエラーかが分かるようにする）。
 * 同じ登録の中の行どうしも重複・重なりを見る。1 件でもエラーがあれば呼び出し側はどれも登録しない
 */
export const validateDrafts = (
  def: MasterScreenDef,
  draft: MasterDraft,
  rows: MasterRow[],
  mode: MasterPaneMode,
  editingId: string | null
): string[] => {
  const fieldErrors = validateFieldValues(def, draft);
  if (fieldErrors.length > 0) return fieldErrors;
  const drafts = expandDrafts(def, draft, mode);
  if (drafts.length === 1)
    return validateAgainstRows(def, drafts[0], rows, mode, editingId);
  const multiFields = formFields(def).filter((f) =>
    isMultiCreateField(f, mode)
  );
  const errors: string[] = [];
  let known = rows;
  drafts.forEach((d, i) => {
    const valueLabel = multiFields
      .map((f) => optionName(f, d[f.key]))
      .join('・');
    validateAgainstRows(def, d, known, mode, editingId).forEach((message) =>
      errors.push(`${valueLabel}：${message}`)
    );
    known = [
      ...known,
      {
        ...rowValuesFromDraft(def, d),
        id: `__multi-create-${i}`,
        createdBy: '',
        createdAt: '',
        updatedBy: '',
        updatedAt: '',
      },
    ];
  });
  return errors;
};

/**
 * 無効化の解除のチェック（Q&A QC-024。型1 ルール R-21）。
 * 無効化済みの行を除いて一意の組（uniqueGroups の activeOnly。商品分類導出の判断軸の組など）は、
 * 有効に戻すとほかの有効な行と同じ組になることがあるため、同じ組の有効な行があればエラーにする
 */
export const reactivateErrors = (
  def: MasterScreenDef,
  rows: MasterRow[],
  target: MasterRow
): string[] =>
  uniqueGroupsOf(def)
    .filter((g) => g.activeOnly)
    .flatMap((g) => {
      const fields = g.keys
        .map((k) => fieldByKey(def, k))
        .filter((f): f is MasterFieldDef => Boolean(f));
      const duplicated = rows.some(
        (r) =>
          r.id !== target.id &&
          r.inactive !== true &&
          fields.every(
            (f) => String(r[f.key] ?? '') === String(target[f.key] ?? '')
          )
      );
      return duplicated
        ? [
            masterMessage(
              'MSG-E-012',
              labelsOf(fields),
              def.entityLabel,
              '無効化を解除'
            ),
          ]
        : [];
    });

/** 行を示す表示（「コード:名称」で並べる。displayKeys があればその項目、無ければ業務キー。適用開始・終了は含まない） */
export const businessKeyDisplay = (
  def: MasterScreenDef,
  row: MasterRow
): string =>
  displayKeyFields(def)
    .map((f) => {
      const code = String(row[f.key] ?? '');
      if (f.kind === 'combo' || f.kind === 'select') {
        const name = optionName(f, code);
        if (!code) return name;
        return name && name !== code ? `${code}:${name}` : code;
      }
      if (f.kind === 'number') return formatNumber(f, code);
      return code;
    })
    .filter((s) => s !== '')
    .join(' / ');

/** 削除確認に出すキー。世代管理のマスタは適用開始も主キーのため併せて出す（10/21 戦略NET レビュー） */
export const deleteKeyDisplay = (
  def: MasterScreenDef,
  row: MasterRow
): string => {
  const key = businessKeyDisplay(def, row);
  const gen = def.generation;
  if (!gen) return key;
  const startLabel = fieldByKey(def, gen.startKey)?.label ?? '適用開始年月日';
  return `${key} / ${startLabel} ${String(row[gen.startKey] ?? '')}`;
};

/**
 * アップロード用シート（UL用シート）をダウンロードする。
 * 全件ダウンロード（右クリックのエクスポート）とは別物で、一括アップロードの
 * フォーマット（項目を削らせないヘッダ行）を取得する（10/2 決定1・6）。
 */
export const downloadUploadSheet = (def: MasterScreenDef): string => {
  const headers = def.uploadSheetColumns ?? formFields(def).map((f) => f.label);
  const sheet = XLSX.utils.aoa_to_sheet([headers]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, def.entityLabel.slice(0, 31));
  const stamp = nowString().replace(/[/ :]/g, '');
  const fileName = `${def.title}_アップロード用シート_${stamp}.xlsx`;
  XLSX.writeFile(book, fileName);
  return fileName;
};
