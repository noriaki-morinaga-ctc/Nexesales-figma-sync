import { Label } from '@/components/ui/label';
import { MultiCombobox } from '@/components/ui/multi-combobox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { SingleCombobox } from '@/components/ui/single-combobox';

import {
  RADIO_REST_VALUE,
  hasRadioRest,
  radioChoiceOptions,
  radioRestOptions,
  radioStateKey,
  radioStateOf,
} from './masterRadio';
import type {
  MasterDraft,
  MasterFieldDef,
  MasterPaneMode,
} from './masterTypes';
import {
  isMultiCreateField,
  joinMultiValue,
  splitMultiValue,
  toComboOptions,
} from './masterUtils';

// ラジオボタン：縦並び（要件定義フェーズの画面と同じ）。上下の余白で 1 つ目をラベル（高さ 2.375rem）の中央にそろえる
const RADIO_GROUP_CLASS = 'flex flex-col gap-3 py-2.25';
// ラジオボタンの選択肢の名前（要件定義フェーズの画面と同じ。非活性のときは薄くする）
const RADIO_LABEL_CLASS = 'cursor-pointer text-sm font-normal';
// 「残りの候補から選ぶ」ラジオボタンの下の入力欄（左に線を引いて字下げする。要件定義フェーズの画面と同じ）
const RADIO_REST_CLASS = 'flex flex-col gap-1 border-l-2 border-blue-200 pl-6';

interface MasterRadioFieldProps {
  field: MasterFieldDef;
  // 入力欄の id（ラベルは `${id}-label`）
  id: string;
  disabled: boolean;
  mode: MasterPaneMode;
  draft: MasterDraft;
  onChange: (key: string, value: string) => void;
}

// 右ペインのラジオボタン（縦並び）。「残りの候補から選ぶ」を選んだときだけ、その下に入力欄を出す（修正依頼 SR-018）。
// MasterEditPane から分けた（→ 03 ファイルと関数の大きさ）
export function MasterRadioField({
  field,
  id,
  disabled,
  mode,
  draft,
  onChange,
}: MasterRadioFieldProps) {
  // ラジオボタンの選択：候補を選んだらその値にする。「残りの候補から選ぶ」を選んだら値を空にして、下の入力欄で選び直す
  const handleRadioChange = (selected: string) => {
    if (hasRadioRest(field)) onChange(radioStateKey(field.key), selected);
    onChange(field.key, selected === RADIO_REST_VALUE ? '' : selected);
  };

  const value = draft[field.key] ?? '';
  const selected = radioStateOf(field, draft);
  const restLabel = field.radio?.restLabel;
  const restId = `${id}-rest-input`;
  return (
    <div className="flex flex-col gap-1">
      <RadioGroup
        id={id}
        value={selected}
        onValueChange={handleRadioChange}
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
              placeholder=""
              id={restId}
              options={toComboOptions(radioRestOptions(field))}
              value={splitMultiValue(value)}
              onChange={(v) => onChange(field.key, joinMultiValue(v))}
              disabled={disabled}
            />
          ) : (
            <SingleCombobox
              id={restId}
              options={toComboOptions(radioRestOptions(field))}
              value={value}
              onChange={(v) => onChange(field.key, v)}
              ariaRequired={field.required}
              disabled={disabled}
              searchable={field.kind === 'combo'}
            />
          )}
        </div>
      )}
    </div>
  );
}
