// 型1 マスタメンテ画面の入力チェック（項目ごとの形式・桁、他の行との関係〔適用期間の前後・業務キーの重複・一意制約〕、
// 複数選択の登録の展開、無効化の解除のチェック）。masterUtils.ts から分けた（→ 03 ファイルと関数の大きさ）。
// メッセージの文言は共通メッセージ一覧（constants/masterMessages.ts）から引く（文言をここに書かない）。

import { masterMessage } from '@/utils/common/masterMessages';

import {
  isValidDateString,
  isValidMonthString,
  fieldByKey,
  formFields,
  splitMultiValue,
  isMultiCreateField,
  businessKeyFields,
  uniqueGroupsOf,
  businessKeyOf,
  labelsOf,
  optionName,
  rowValuesFromDraft,
  latestStartOf,
  predecessorOf,
} from './masterUtils';
import { hasRadioRest, RADIO_REST_VALUE, radioStateOf } from './masterRadio';
import type {
  MasterDraft,
  MasterFieldDef,
  MasterPaneMode,
  MasterRow,
  MasterScreenDef,
} from './masterTypes';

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
