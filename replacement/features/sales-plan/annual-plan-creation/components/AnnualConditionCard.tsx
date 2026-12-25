// 年間計画作成の条件選択のカード（対象年・メタブランド・容器容量G）。
// タイトル「条件選択」の付いた開閉できるカードにし、畳んだときは選んだ条件を見出しの行に要約して出す
//（UI/UX分科会 第4回 決定18・UX-267。右ペインは使わない → UX-243）
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { MultiCombobox } from '@/components/ui/multi-combobox';
import { SingleCombobox } from '@/components/ui/single-combobox';
import {
  buildSearchSummary,
  formatSummaryValues,
} from '@/components/ui/search-summary';

// 対象年の選択肢：過去2年・当年・翌年の4年分（当年はシステム日付の年）。
// システムは過去3年分のデータを保持し、計画の箱は翌年まで作成されるため（決定事項13）。
const CURRENT_YEAR = new Date().getFullYear();
const TARGET_YEAR_OPTIONS = [-2, -1, 0, 1].map((offset) =>
  String(CURRENT_YEAR + offset)
);

// 条件（メタブランド・容器容量G）の選択肢。
const ANNUAL_META_BRAND_OPTIONS = [
  { label: '三ツ矢', value: '三ツ矢', code: 'MB001' },
  { label: 'ワンダ', value: 'ワンダ', code: 'MB006' },
  { label: 'ウィルキンソン', value: 'ウィルキンソン', code: 'MB003' },
  { label: '十六茶', value: '十六茶', code: 'MB004' },
  { label: '水', value: '水', code: 'MB007' },
  { label: 'カルピスコンク', value: 'カルピスコンク', code: 'MB002' },
  { label: 'カルピスストレート', value: 'カルピスストレート', code: 'MB009' },
  { label: 'モンスター', value: 'モンスター', code: 'MB005' },
  { label: 'ヘルスケア', value: 'ヘルスケア', code: 'MB010' },
  { label: 'PB', value: 'PB', code: 'MB011' },
  { label: 'その他', value: 'その他', code: 'MB099' },
  { label: '和紅茶', value: '和紅茶', code: 'MB012' },
];
const ANNUAL_CONTAINER_OPTIONS = [
  { label: 'PET・ボトル缶500', value: 'PET・ボトル缶500', code: 'CG001' },
  {
    label: 'PET・ボトル缶280・350',
    value: 'PET・ボトル缶280・350',
    code: 'CG002',
  },
  { label: '水PET500', value: '水PET500', code: 'CG003' },
  { label: 'PET1.5', value: 'PET1.5', code: 'CG004' },
  { label: 'PET2L', value: 'PET2L', code: 'CG005' },
  { label: '水PET2L', value: '水PET2L', code: 'CG006' },
  { label: 'コーヒー缶', value: 'コーヒー缶', code: 'CG007' },
  { label: '250缶', value: '250缶', code: 'CG008' },
  { label: 'その他', value: 'その他', code: 'CG099' },
  { label: '250缶（20）', value: '250缶（20）', code: 'CG009' },
  { label: 'Lパック', value: 'Lパック', code: 'CG010' },
  { label: 'ギフト', value: 'ギフト', code: 'CG011' },
];

// 選択値（value）から表示名（label）を引く。選んだ条件をチップで出すのに使う。
const labelOfOption = (
  options: { label: string; value: string }[],
  value: string
): string => options.find((option) => option.value === value)?.label ?? value;

interface AnnualConditionCardProps {
  // 対象年（確定値。選ぶとすぐ反映する）
  selectedYear: string;
  onYearChange: (year: string) => void;
  // 入力中のメタブランド・容器容量G（プルダウンを開いている間の下書き）
  draftMetaBrands: string[];
  onDraftMetaBrandsChange: (values: string[]) => void;
  draftContainerCapacities: string[];
  onDraftContainerCapacitiesChange: (values: string[]) => void;
  // プルダウンの開閉（閉じたときに下書きを確定値へ反映する）
  onConditionOpenChange: (open: boolean) => void;
  // 確定済みのメタブランド・容器容量G（チップと畳んだときの要約に出す）
  selectedMetaBrands: string[];
  selectedContainerCapacities: string[];
}

export function AnnualConditionCard({
  selectedYear,
  onYearChange,
  draftMetaBrands,
  onDraftMetaBrandsChange,
  draftContainerCapacities,
  onDraftContainerCapacitiesChange,
  onConditionOpenChange,
  selectedMetaBrands,
  selectedContainerCapacities,
}: AnnualConditionCardProps) {
  // 畳んだときに見出しの行へ出す要約（選んだ条件。→ ui/search-summary）
  const conditionSummary = buildSearchSummary([
    { label: '対象年', value: selectedYear },
    {
      label: 'メタブランド',
      value: formatSummaryValues(selectedMetaBrands, ANNUAL_META_BRAND_OPTIONS),
    },
    {
      label: '容器容量G',
      value: formatSummaryValues(
        selectedContainerCapacities,
        ANNUAL_CONTAINER_OPTIONS
      ),
    },
  ]);

  return (
    <CollapsibleCard
      title="条件選択"
      // 画面が低くても縮めない（足りない分は画面側がスクロールする）
      className="shrink-0"
      collapsedSummary={conditionSummary}
    >
      <div className="px-4 py-3">
        <div className="flex items-center gap-3 flex-wrap">
          {/* 対象年 */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <label className="text-sm text-gray-700 font-medium whitespace-nowrap">
              対象年:
            </label>
            {/* 選択肢は過去2年・当年・翌年の4年分（10/20手売りセッション 決定事項13） */}
            <SingleCombobox
              ariaLabel="対象年"
              className="w-28"
              options={[
                ...TARGET_YEAR_OPTIONS.map((year) => ({
                  value: year,
                  label: year,
                })),
              ]}
              value={selectedYear}
              onChange={onYearChange}
              searchable={false}
            />
          </div>
          {/* メタブランド・容器容量G（プルダウンを閉じた時点で表に反映する。
              「すべてリセット」は設けない。条件を変えるときは選び直す（10/20手売りセッション 決定事項34）） */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <label
              htmlFor="annual-meta-brand"
              className="text-sm text-gray-700 font-medium whitespace-nowrap"
            >
              メタブランド:
            </label>
            <MultiCombobox
              id="annual-meta-brand"
              className="w-48"
              options={ANNUAL_META_BRAND_OPTIONS}
              value={draftMetaBrands}
              onChange={onDraftMetaBrandsChange}
              onOpenChange={onConditionOpenChange}
            />
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <label
              htmlFor="annual-container"
              className="text-sm text-gray-700 font-medium whitespace-nowrap"
            >
              容器容量G:
            </label>
            <MultiCombobox
              id="annual-container"
              className="w-48"
              options={ANNUAL_CONTAINER_OPTIONS}
              value={draftContainerCapacities}
              onChange={onDraftContainerCapacitiesChange}
              onOpenChange={onConditionOpenChange}
            />
          </div>
        </div>
        {/* 選んだ条件（確定済み）をすべてチップで出す。プルダウンのボタンは「先頭 他N件」までしか出ないため。
            メタブランドと容器容量Gは別の行にする（メタブランドは青・容器容量Gは緑。選んでいない項目の行は出さない → UX-243） */}
        {selectedMetaBrands.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            <span className="w-20 shrink-0 text-xs text-gray-700">
              メタブランド:
            </span>
            {selectedMetaBrands.map((value) => (
              <span
                key={`meta-${value}`}
                className="rounded px-2 py-0.5 text-xs bg-blue-50 text-blue-700"
              >
                {labelOfOption(ANNUAL_META_BRAND_OPTIONS, value)}
              </span>
            ))}
          </div>
        )}
        {selectedContainerCapacities.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1">
            <span className="w-20 shrink-0 text-xs text-gray-700">
              容器容量G:
            </span>
            {selectedContainerCapacities.map((value) => (
              <span
                key={`capacity-${value}`}
                className="rounded px-2 py-0.5 text-xs bg-green-50 text-green-700"
              >
                {labelOfOption(ANNUAL_CONTAINER_OPTIONS, value)}
              </span>
            ))}
          </div>
        )}
      </div>
    </CollapsibleCard>
  );
}
