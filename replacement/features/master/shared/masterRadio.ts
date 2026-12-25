// 型1 マスタメンテ画面の右ペインのラジオボタン（combo／select で radio の指定がある項目。修正依頼 SR-018）の判定と、
// 入力値（MasterDraft）でのラジオボタンの選択の持ち方。masterUtils.ts から分けた（→ 03 ファイルと関数の大きさ）。

import type {
  MasterCodeNameOption,
  MasterDraft,
  MasterFieldDef,
  MasterScreenDef,
} from './masterTypes';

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
export const withRadioState = (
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
