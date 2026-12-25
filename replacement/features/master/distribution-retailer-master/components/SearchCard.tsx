// 商流販売店マスタ：検索条件カード。
// ・検索ボタンは設けず、条件を変えるたびに一覧を絞り込む。クリアは見出しの右（初期値に戻す）
// ・表示基準月・全期間表示は検索条件に置かない（本文の 1 行目。ViewSwitchBar）。クリアでも変えない
// ・選択肢のある項目は複数選択（未選択＝条件なし）。販売店・三次店・一次店はコード・名称のどちらでも探せる
// ・事業場 → 部署 → 営業担当 は共通の連動（useOrgCascadeSearch）。事業場を選ぶと部署の候補を絞り、部署を選ぶと事業場を自動で設定する
// ・並び（全画面共通の 5 列）：1 段目 チャネル・販売店・三次店・一次店、2 段目 事業場・部署・営業担当・（空き）・取引制度区分（右端）
// ・ラベル列は型1 と同じく、その列の最長ラベルに合わせる（→ 05 ラベルが幅に収まらない画面）

import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { CopyableArea } from '@/components/ui/copyable-area';
import {
  MultiCombobox,
  type MultiComboboxOption,
} from '@/components/ui/multi-combobox';
import { SearchClearButton } from '@/components/ui/search-clear-button';
import {
  buildSearchSummary,
  formatSummaryValues,
} from '@/components/ui/search-summary';
import {
  toOrgComboOptions,
  type useOrgCascadeSearch,
} from '@/components/ui/use-org-cascade-search';
import { toComboOptions } from '@/features/master/shared';
import { FORM_LABEL_CLASS } from '@/styles/commonStyles';
import type { OrgLevel } from '@/types/organization';
import {
  TRADE_SYSTEM_OPTIONS,
  TRADE_SYSTEM_UNSET_KEY,
  TRADE_SYSTEM_UNSET_LABEL,
} from '@/features/master/distribution-retailer-master/constants';
import {
  CHANNEL_OPTIONS,
  PRIMARY_WHOLESALER_OPTIONS,
  RETAILER_OPTIONS,
  TERTIARY_WHOLESALER_OPTIONS,
} from '@/features/master/distribution-retailer-master/masterOptions';
import { SearchCardTitle } from '@/components/ui/search-card-title';

/** 検索条件の入力欄の ID の頭 */
export const SEARCH_ID_PREFIX = 'distribution-retailer-search';

// 検索条件の並び：ラベル列（その列で最も長いラベル）＋入力列（残りを 5 列で等分）を 5 組
const SEARCH_FORM_CLASS =
  'grid grid-cols-[repeat(5,max-content_minmax(0,1fr))] items-center gap-x-2 gap-y-2.5';
// ラベル（右寄せ・折り返さない・固定幅なし）。2 列目以降は左余白を足し、入力欄と次のラベルの間隔をそろえる
const SEARCH_ITEM_LABEL_CLASS = `${FORM_LABEL_CLASS} flex items-center justify-end whitespace-nowrap pl-3 nth-[10n+1]:pl-0`;

// 5 列の中の空き（ラベルと入力の 2 つ分。grid の子の数をそろえ、ラベルの左余白の位置をずらさない）
const EMPTY_SLOT = (
  <>
    <div aria-hidden="true" />
    <div aria-hidden="true" />
  </>
);

const RETAILER_COMBO_OPTIONS = toComboOptions(RETAILER_OPTIONS);
const TERTIARY_COMBO_OPTIONS = toComboOptions(TERTIARY_WHOLESALER_OPTIONS);
const PRIMARY_COMBO_OPTIONS = toComboOptions(PRIMARY_WHOLESALER_OPTIONS);
const CHANNEL_COMBO_OPTIONS = toComboOptions(CHANNEL_OPTIONS);
// 取引制度区分は 3 区分＋「未設定」（表示基準月の時点で設定が無い計画単位）
const TRADE_SYSTEM_COMBO_OPTIONS: MultiComboboxOption[] = [
  ...TRADE_SYSTEM_OPTIONS.map((o) => ({ value: o.code, label: o.name })),
  { value: TRADE_SYSTEM_UNSET_KEY, label: TRADE_SYSTEM_UNSET_LABEL },
];

/** 検索条件のうち、組織項目（連動のフックが持つ）以外の値 */
export interface SearchValues {
  retailerCodes: string[];
  tertiaryWholesalerCodes: string[];
  primaryWholesalerCodes: string[];
  channelCodes: string[];
  tradeSystemKeys: string[];
}

interface SearchCardProps {
  values: SearchValues;
  /** 組織項目（事業場・部署・営業担当）の連動 */
  org: ReturnType<typeof useOrgCascadeSearch>;
  onChange: (patch: Partial<SearchValues>) => void;
  onClear: () => void;
}

export function SearchCard({
  values,
  org,
  onChange,
  onClear,
}: SearchCardProps) {
  // 折り畳んだときに見出しの行へ出す要約（値が入っている項目だけ）
  // 並びは入力欄と同じ（チャネル・販売店・三次店・一次店・事業場・部署・営業担当・取引制度区分）
  const searchSummary = buildSearchSummary([
    {
      label: 'チャネル',
      value: formatSummaryValues(values.channelCodes, CHANNEL_COMBO_OPTIONS),
    },
    {
      label: '販売店',
      value: formatSummaryValues(values.retailerCodes, RETAILER_COMBO_OPTIONS),
    },
    {
      label: '三次店',
      value: formatSummaryValues(
        values.tertiaryWholesalerCodes,
        TERTIARY_COMBO_OPTIONS
      ),
    },
    {
      label: '一次店',
      value: formatSummaryValues(
        values.primaryWholesalerCodes,
        PRIMARY_COMBO_OPTIONS
      ),
    },
    ...org.summaryItems(),
    {
      label: '取引制度区分',
      value: formatSummaryValues(
        values.tradeSystemKeys,
        TRADE_SYSTEM_COMBO_OPTIONS
      ),
    },
  ]);

  // 複数選択の 1 項目（ラベルと入力欄は grid の直接の子にする）
  const renderMultiField = (
    key: string,
    label: string,
    options: MultiComboboxOption[],
    value: string[],
    handleChange: (next: string[]) => void,
    unit?: string
  ) => (
    <>
      <label
        htmlFor={`${SEARCH_ID_PREFIX}-${key}`}
        className={SEARCH_ITEM_LABEL_CLASS}
      >
        {label}
      </label>
      <div className="min-w-0">
        <MultiCombobox
          id={`${SEARCH_ID_PREFIX}-${key}`}
          options={options}
          value={value}
          onChange={handleChange}
          unit={unit}
        />
      </div>
    </>
  );

  // 組織項目（事業場・部署・営業担当）。選択肢と連動は共通のフックが持つ
  const renderOrgField = (level: OrgLevel, label: string, unit?: string) =>
    renderMultiField(
      level,
      label,
      toOrgComboOptions(org.options(level), 'nameCode'),
      org.values(level),
      (next) => org.change(level, next),
      unit
    );

  return (
    <CopyableArea className="shrink-0">
      <CollapsibleCard
        title={<SearchCardTitle />}
        // 画面が低くても一覧カードに押しつぶされないよう縮めない
        className="shrink-0"
        headerActions={<SearchClearButton onClick={onClear} />}
        collapsedSummary={searchSummary}
      >
        <div className="px-4 py-1.5">
          <div className={SEARCH_FORM_CLASS}>
            {/* 1 段目：チャネル・販売店・三次店・一次店（5 列目は空き） */}
            {renderMultiField(
              'channel',
              'チャネル',
              CHANNEL_COMBO_OPTIONS,
              values.channelCodes,
              (next) => onChange({ channelCodes: next })
            )}
            {renderMultiField(
              'retailer',
              '販売店',
              RETAILER_COMBO_OPTIONS,
              values.retailerCodes,
              (next) => onChange({ retailerCodes: next })
            )}
            {renderMultiField(
              'tertiary-wholesaler',
              '三次店',
              TERTIARY_COMBO_OPTIONS,
              values.tertiaryWholesalerCodes,
              (next) => onChange({ tertiaryWholesalerCodes: next })
            )}
            {renderMultiField(
              'primary-wholesaler',
              '一次店',
              PRIMARY_COMBO_OPTIONS,
              values.primaryWholesalerCodes,
              (next) => onChange({ primaryWholesalerCodes: next })
            )}
            {EMPTY_SLOT}
            {/* 2 段目：事業場・部署・営業担当（4 列目は空き）・取引制度区分（右端） */}
            {renderOrgField('office', '事業場')}
            {renderOrgField('department', '部署')}
            {renderOrgField('salesRep', '営業担当', '名')}
            {EMPTY_SLOT}
            {renderMultiField(
              'trade-system',
              '取引制度区分',
              TRADE_SYSTEM_COMBO_OPTIONS,
              values.tradeSystemKeys,
              (next) => onChange({ tradeSystemKeys: next })
            )}
          </div>
        </div>
      </CollapsibleCard>
    </CopyableArea>
  );
}
