// 型1 マスタメンテ画面の右ペイン（登録／更新）。
// ・登録と更新は別ペイン（同じ部品を mode で切り替える）。1ペインに同居させない（9/17 宿題1700）
// ・登録ボタン：チェック → 登録 → 完了表示 → 入力をクリアして続けて登録できる。連続追加ボタンは設けない（9/24 決定3・4）
// ・エラーはペイン上部にまとめて表示する（マスタ画面標準化 p.7「エラー表示・チェック」）
// ・更新時は業務キー（PK）を変更不可にし、作成者・最終更新者と日時を表示する（7/30 決定7）
// ・コピー登録は新規登録と別の種類で、適用開始年月日以外の主キーを変更不可にする（Q&A No.34⑦）
// ・固定値の項目（共通会社など）は登録・更新とも変更不可（Q&A No.35①）
// 2026-10-30 画面設計標準 ver0.3・guidelines（10/28〜29）への準拠：
// ・未保存の入力の破棄確認は RightPane の dirty に渡す（×・Esc・別のペインを開いたとき。→ 02 §13.1）
// ・入力欄は TEXT_INPUT_CLASS、数値は NumericInput、区分は SingleCombobox（searchable なし）。shadcn の Select は使わない（→ 02 §4・§9）
// ・ラベルは左・入力欄は右の横並び（→ 05 フォーム項目レイアウト）
// 2026-10-30（2回目）Q&A の回答への対応：
// ・数値はマイナスを入力できない（型1 の標準。allowNegative の項目だけ許す。QM-020・026）
// ・長い文字の項目：複数行の入力欄（textarea）と文字数の上限（maxLength）。幅の広い入力欄を持つ画面は右ペインを 44rem で開く（QM-034）
// 2026-11-05 Q&A QM-043 の対応：
// ・ラベル列は固定幅（w-32）をやめ、そのペインで最も長いラベルに合わせる（2 列 grid の max-content）。
//   固定幅だと長いラベルが justify-end で左へはみ出し、ペイン本体がスクロール領域のため左端で切れていた（→ 05 右ペインのフォーム）
// 2026-11-17 Q&A QC-016・QC-017 の対応：
// ・multiCreate の項目は、登録・コピー登録では複数選択（MultiCombobox）にし、選んだ値ごとに 1 件ずつ登録する。更新は単一選択のまま（QC-016）
// ・世代管理の終了は、主キーに含まれていても更新ペインで変更できる（適用期間を途中で終える操作。QC-017。型1 ルール R-32）
// 2026-11-17（2回目）修正依頼 SR-018（Q&A QM-051 の回答）の対応：
// ・radio の項目はラジオボタン（ui/radio-group。縦並び）にする。「残りの候補から選ぶ」ラジオボタン（例：「エリア指定」）を選んだときだけ、
//   その下に入力欄を出す。見た目は要件定義フェーズの画面（管理対象商品一覧）に合わせる。新しく作る画面では使わない（型1 ルール R-68）
// 2026-11-25 Q&A QC-035（修正依頼 SR-037）：コピー登録・更新では変更できない項目（lockOnEdit。画面ごとの指定）を非活性にする

import { Fragment } from 'react';
import { Save } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';
import { MASTER_MESSAGES } from '@/constants/masterMessages';
import { RightPane } from '@/components/ui/right-pane';
import { DateMonthYearPicker } from '@/components/ui/date-month-year-picker';
import { MonthYearPicker } from '@/components/ui/month-year-picker';
import { MultiCombobox } from '@/components/ui/multi-combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumericInput } from '@/components/ui/numeric-input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { RequiredBadge } from '@/components/ui/required-badge';
import { SingleCombobox } from '@/components/ui/single-combobox';
import { FORM_LABEL_CLASS, TEXT_INPUT_CLASS } from '@/styles/commonStyles';
import type {
  MasterDraft,
  MasterFieldDef,
  MasterPaneMode,
  MasterRow,
  MasterScreenDef,
} from './masterTypes';
import {
  RADIO_REST_VALUE,
  childOptions,
  formFields,
  hasRadioRest,
  integerDigitsOf,
  isMultiCreateField,
  isFieldLocked,
  isRadioField,
  joinMultiValue,
  paneWidthOf,
  radioChoiceOptions,
  radioRestOptions,
  radioStateKey,
  radioStateOf,
  splitMultiValue,
  textareaRows,
  toComboOptions,
} from './masterUtils';

// 項目の並び：ラベル列＝そのペインの最長ラベルの幅（max-content）、値列＝残り（minmax(0,1fr)。入力欄を縮められるよう最小 0）（→ 05 右ペインのフォーム）
const PANE_FORM_CLASS =
  'grid grid-cols-[max-content_minmax(0,1fr)] items-start gap-x-2 gap-y-3';
// ラベル（右寄せ・折り返さない・入力欄と同じ高さ）。固定幅は付けない（ペインの左端で切れる。Q&A QM-043）
const PANE_LABEL_CLASS = `${FORM_LABEL_CLASS} flex h-9.5 items-center justify-end whitespace-nowrap`;

// ラジオボタン：縦並び（要件定義フェーズの画面と同じ）。上下の余白で 1 つ目をラベル（高さ 2.375rem）の中央にそろえる
const RADIO_GROUP_CLASS = 'flex flex-col gap-3 py-2.25';
// ラジオボタンの選択肢の名前（要件定義フェーズの画面と同じ。非活性のときは薄くする）
const RADIO_LABEL_CLASS = 'cursor-pointer text-sm font-normal';
// 「残りの候補から選ぶ」ラジオボタンの下の入力欄（左に線を引いて字下げする。要件定義フェーズの画面と同じ）
const RADIO_REST_CLASS = 'flex flex-col gap-1 border-l-2 border-blue-200 pl-6';

// 数値の入力欄の小数桁（整数は小数点を入力させない）
const FRACTION_DIGITS: Record<string, number> = {
  integer: 0,
  decimal2: 2,
  decimal4: 4,
};

interface MasterEditPaneProps {
  def: MasterScreenDef;
  open: boolean;
  mode: MasterPaneMode;
  draft: MasterDraft;
  /** 未保存の入力があるか（RightPane の破棄確認に渡す） */
  dirty: boolean;
  errors: string[];
  /** 更新対象の行（作成者・更新者の表示用。登録時は undefined） */
  current?: MasterRow;
  onChange: (key: string, value: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}

export function MasterEditPane({
  def,
  open,
  mode,
  draft,
  dirty,
  errors,
  current,
  onChange,
  onSubmit,
  onClose,
}: MasterEditPaneProps) {
  const actionLabel = mode === 'update' ? '更新' : '登録';
  const paneTitle =
    mode === 'copy'
      ? `${def.entityLabel} コピー登録`
      : `${def.entityLabel} ${actionLabel}`;

  // 変更不可の判定：固定値の項目は常に。主キーは、更新では世代管理の終了以外、
  // コピー登録では適用期間（開始・終了）と複数選択して値ごとに登録する項目以外（masterUtils.isPkLocked）。
  // コピー登録・更新では変更不可と指定した項目（lockOnEdit。Q&A QC-035）も値を表示したまま非活性（masterUtils.isFieldLocked）
  const isLocked = (field: MasterFieldDef): boolean =>
    field.fixedValue !== undefined || isFieldLocked(def, field, mode);
  // 親項目（事業場など）は、子（部署など）が変更不可なら一緒に変更不可にする（子の子が変更不可でも同じ）
  const isDisabled = (field: MasterFieldDef): boolean =>
    isLocked(field) ||
    def.fields.some((c) => c.parentKey === field.key && isDisabled(c));

  // 数値の入力：桁の上限を超える入力は受け付けない（Q&A QM-029）。マイナスは allowNegative の項目以外は受け付けない（型1 の標準。QM-020・026）
  const handleNumberChange = (field: MasterFieldDef, raw: string) => {
    const value = field.allowNegative ? raw : raw.replace(/-/g, '');
    if (
      field.maxDigits !== undefined &&
      integerDigitsOf(value) > field.maxDigits
    )
      return;
    onChange(field.key, value);
  };

  // ラジオボタンの選択：候補を選んだらその値にする。「残りの候補から選ぶ」を選んだら値を空にして、下の入力欄で選び直す
  const handleRadioChange = (field: MasterFieldDef, selected: string) => {
    if (hasRadioRest(field)) onChange(radioStateKey(field.key), selected);
    onChange(field.key, selected === RADIO_REST_VALUE ? '' : selected);
  };

  // ラジオボタン（縦並び）。「残りの候補から選ぶ」を選んだときだけ、その下に入力欄を出す（修正依頼 SR-018）
  const renderRadio = (
    field: MasterFieldDef,
    id: string,
    disabled: boolean
  ) => {
    const value = draft[field.key] ?? '';
    const selected = radioStateOf(field, draft);
    const restLabel = field.radio?.restLabel;
    const restId = `${id}-rest-input`;
    return (
      <div className="flex flex-col gap-1">
        <RadioGroup
          id={id}
          value={selected}
          onValueChange={(v) => handleRadioChange(field, v)}
          disabled={disabled}
          required={field.required}
          aria-labelledby={`${id}-label`}
          className={RADIO_GROUP_CLASS}
        >
          {radioChoiceOptions(field).map((option) => (
            <div key={option.code} className="flex items-center gap-2">
              <RadioGroupItem
                value={option.code}
                id={`${id}-${option.code}`}
                className="peer"
              />
              <Label
                htmlFor={`${id}-${option.code}`}
                className={RADIO_LABEL_CLASS}
              >
                {option.name}
              </Label>
            </div>
          ))}
          {restLabel && (
            <div className="flex items-center gap-2">
              <RadioGroupItem
                value={RADIO_REST_VALUE}
                id={`${id}-rest`}
                className="peer"
              />
              <Label htmlFor={`${id}-rest`} className={RADIO_LABEL_CLASS}>
                {restLabel}
              </Label>
            </div>
          )}
        </RadioGroup>
        {restLabel && selected === RADIO_REST_VALUE && (
          <div className={RADIO_REST_CLASS}>
            {/* 入力欄の名前は「残りの候補から選ぶ」ラジオボタンと同じ（画面には出さず、読み上げ用に付ける） */}
            <label htmlFor={restId} className="sr-only">
              {restLabel}
            </label>
            {isMultiCreateField(field, mode) ? (
              <MultiCombobox
                id={restId}
                options={toComboOptions(radioRestOptions(field))}
                value={splitMultiValue(value)}
                onChange={(v) => onChange(field.key, joinMultiValue(v))}
                placeholder="選択してください"
                disabled={disabled}
              />
            ) : (
              <SingleCombobox
                id={restId}
                options={toComboOptions(radioRestOptions(field))}
                value={value}
                onChange={(v) => onChange(field.key, v)}
                placeholder={
                  field.kind === 'combo'
                    ? 'コード または 名称で検索...'
                    : '選択してください'
                }
                ariaRequired={field.required}
                disabled={disabled}
                searchable={field.kind === 'combo'}
              />
            )}
            {isMultiCreateField(field, mode) && (
              <p className="text-xs text-gray-500">
                複数選択できます。選んだ{field.label}ごとに 1 件ずつ登録します。
              </p>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderControl = (field: MasterFieldDef) => {
    const id = `${def.routeId}-form-${field.key}`;
    const value = draft[field.key] ?? '';
    const disabled = isDisabled(field);
    if (field.readOnly) {
      return (
        <div
          id={id}
          role="textbox"
          aria-readonly="true"
          aria-labelledby={`${id}-label`}
          className="flex h-9.5 items-center rounded-md border border-gray-200 bg-gray-50 px-3 text-sm text-gray-700"
        >
          {value || (mode !== 'update' ? '登録時に自動採番' : '-')}
        </div>
      );
    }
    if (isRadioField(field)) return renderRadio(field, id, disabled);
    if (isMultiCreateField(field, mode)) {
      // 複数選択して、選んだ値ごとに 1 件ずつ登録する（登録・コピー登録。入力値は区切り文字でつないだ文字列で持つ。Q&A QC-016）
      return (
        <MultiCombobox
          id={id}
          options={toComboOptions(field.options)}
          value={splitMultiValue(value)}
          onChange={(v) => onChange(field.key, joinMultiValue(v))}
          placeholder="選択してください"
          disabled={disabled}
        />
      );
    }
    switch (field.kind) {
      case 'combo':
        return (
          <SingleCombobox
            id={id}
            options={toComboOptions(
              childOptions(field, draft[field.parentKey ?? ''] ?? '')
            )}
            value={value}
            onChange={(v) => onChange(field.key, v)}
            // 任意の判断軸は未設定＝「指定なし」を表示し、クリアで未設定に戻せる
            placeholder={field.emptyLabel ?? 'コード または 名称で検索...'}
            clearable={!field.required}
            ariaRequired={field.required}
            disabled={disabled}
          />
        );
      case 'select':
        // 短い固定リストは絞り込み欄なしのコンボボックス（shadcn の Select は使わない → 02 §4）
        return (
          <SingleCombobox
            id={id}
            options={toComboOptions(field.options)}
            value={value}
            onChange={(v) => onChange(field.key, v)}
            placeholder={field.emptyLabel ?? '選択してください'}
            clearable={!field.required}
            ariaRequired={field.required}
            disabled={disabled}
            searchable={false}
          />
        );
      case 'date':
        return (
          <DateMonthYearPicker
            id={id}
            value={value}
            onChange={(v) => onChange(field.key, v)}
            disabled={disabled}
            required={field.required}
            clearable={!field.required}
            ariaLabel={`${field.label}を選択`}
          />
        );
      case 'month':
        return (
          <MonthYearPicker
            id={id}
            value={value}
            onChange={(v) => onChange(field.key, v)}
            disabled={disabled}
            required={field.required}
            clearable={!field.required}
            ariaLabel={`${field.label}を選択`}
          />
        );
      case 'number':
        return (
          <div className="flex items-center gap-2">
            <NumericInput
              id={id}
              value={value}
              onChange={(e) => handleNumberChange(field, e.target.value)}
              placeholder={field.placeholder}
              aria-required={field.required}
              disabled={disabled}
              maxFractionDigits={FRACTION_DIGITS[field.format ?? 'integer']}
              min={field.min}
              max={field.max}
              className={`${TEXT_INPUT_CLASS} text-right`}
            />
            {field.unit && (
              <span className="shrink-0 text-sm text-gray-600">
                {field.unit}
              </span>
            )}
          </div>
        );
      case 'textarea':
        // 複数行の文字入力（100 文字を超える本文など）。行数は文字数から決め、文字数の上限を超える入力は受け付けない（Q&A QM-034）
        return (
          <Textarea
            id={id}
            value={value}
            onChange={(e) => onChange(field.key, e.target.value)}
            placeholder={field.placeholder}
            aria-required={field.required}
            disabled={disabled}
            maxLength={field.maxLength}
            rows={textareaRows(field)}
            className={`${TEXT_INPUT_CLASS} h-auto`}
          />
        );
      default:
        return (
          <Input
            id={id}
            value={value}
            onChange={(e) => onChange(field.key, e.target.value)}
            placeholder={field.placeholder}
            aria-required={field.required}
            disabled={disabled}
            maxLength={field.maxLength}
            className={TEXT_INPUT_CLASS}
          />
        );
    }
  };

  return (
    <RightPane
      open={open}
      onClose={onClose}
      title={paneTitle}
      description={`${def.entityLabel}マスタの${actionLabel}を行います`}
      // 幅の広い入力欄（複数行・40 文字以上）を持つ画面は広げて開く（Q&A QM-034）
      initialWidth={paneWidthOf(def)}
      // 未保存の入力があれば、×・Esc・別のペインを開くときに破棄の確認を出す（画面設計標準 3.4）
      dirty={dirty}
      footer={
        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onSubmit}
            className="btn-action-base btn-action-blue"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {actionLabel}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {errors.length > 0 && (
          <div
            role="alert"
            className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-700"
          >
            <p className="font-bold">{MASTER_MESSAGES['MSG-E-007']}</p>
            <ul className="mt-1 list-disc pl-5">
              {errors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </div>
        )}
        {mode === 'create' && (
          <p className="text-xs text-gray-500">
            登録後は入力内容をクリアし、続けて登録できます。終了するときは右上の×で閉じてください。
          </p>
        )}
        <div className={PANE_FORM_CLASS}>
          {formFields(def).map((field) => (
            <Fragment key={field.key}>
              {field.readOnly || isRadioField(field) ? (
                // 表示のみの項目・ラジオボタンの項目は labelable 要素が無いため、label ではなく span で名前を付ける（→ 06）
                <span
                  id={`${def.routeId}-form-${field.key}-label`}
                  className={PANE_LABEL_CLASS}
                >
                  {field.label}
                  {!field.readOnly && field.required && <RequiredBadge />}
                </span>
              ) : (
                <label
                  htmlFor={`${def.routeId}-form-${field.key}`}
                  className={PANE_LABEL_CLASS}
                >
                  {field.label}
                  {field.required && <RequiredBadge />}
                </label>
              )}
              <div className="flex min-w-0 flex-col gap-1">
                {renderControl(field)}
                {isMultiCreateField(field, mode) && !isRadioField(field) && (
                  <p className="text-xs text-gray-500">
                    複数選択できます。選んだ{field.label}ごとに 1
                    件ずつ登録します。
                  </p>
                )}
                {field.note && (
                  <p className="text-xs text-gray-500">{field.note}</p>
                )}
              </div>
            </Fragment>
          ))}
        </div>
        {mode === 'update' && current && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1 border-t border-gray-200 pt-3 text-xs text-gray-600">
            <dt>作成者</dt>
            <dd>
              {current.createdBy} / {current.createdAt}
            </dd>
            <dt>最終更新者</dt>
            <dd>
              {current.updatedBy} / {current.updatedAt}
            </dd>
          </dl>
        )}
      </div>
    </RightPane>
  );
}
