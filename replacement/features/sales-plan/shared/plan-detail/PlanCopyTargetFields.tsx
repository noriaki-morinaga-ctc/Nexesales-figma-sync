import { Checkbox } from '@/components/ui/checkbox';

// 計画のコピーの右ペイン（PlanCopyPane）のコピー対象。
// 画面の「販売計画(詳細)｜拡売費計画」と同じ階層（販売計画(詳細) › 商品区分、拡売費計画 › 拡売費）で選ばせ、
// 確認のステップの「選択内容」も同じ階層で見せる（UI/UX UX-115・UX-143 → 02 §10.4 PlanCopyPane）。

// 拡売費のラベル（商品区分とは区分けして表示する）
export const EXPENSE_LABEL = '拡売費';
const PLAN_SECTION_LABEL = '販売計画(詳細)';
const EXPENSE_SECTION_LABEL = '拡売費計画';
const CATEGORY_GROUP_LABEL = '商品区分';

interface PlanCopyTargetFieldsProps {
  // コピー対象の商品区分（拡売費を除く）と、選ばれている商品区分
  categories: string[];
  selectedCategories: string[];
  onToggleCategory: (category: string, checked: boolean) => void;
  // 拡売費計画を出すか・選ばれているか
  includeExpense: boolean;
  isExpenseSelected: boolean;
  onExpenseChange: (checked: boolean) => void;
  // 「すべて」（販売計画(詳細)・拡売費計画の両方に効く）
  allSelected: boolean;
  onToggleAll: (checked: boolean) => void;
}

/** ステップ「コピー対象」の選択欄 */
export function PlanCopyTargetFields({
  categories,
  selectedCategories,
  onToggleCategory,
  includeExpense,
  isExpenseSelected,
  onExpenseChange,
  allSelected,
  onToggleAll,
}: PlanCopyTargetFieldsProps) {
  return (
    <>
      <div className="flex items-center justify-end">
        {/* 「すべて」は販売計画(詳細)・拡売費計画の両方に効く */}
        <label className="flex cursor-pointer items-center gap-2">
          <Checkbox
            checked={allSelected}
            onCheckedChange={(checked) => onToggleAll(checked === true)}
          />
          <span className="text-sm text-gray-700">すべて</span>
        </label>
      </div>

      {/* 販売計画(詳細) › 商品区分 */}
      <section
        aria-label={PLAN_SECTION_LABEL}
        className="rounded-lg border border-gray-200 p-4"
      >
        <span className="mb-2 block text-sm font-bold text-gray-900">
          {PLAN_SECTION_LABEL}
        </span>
        <span className="mb-2 block text-xs text-gray-500">
          {CATEGORY_GROUP_LABEL}
        </span>
        <div className="grid grid-cols-2 gap-2">
          {categories.map((category) => (
            <label
              key={category}
              className="flex cursor-pointer items-center gap-2"
            >
              <Checkbox
                checked={selectedCategories.includes(category)}
                onCheckedChange={(checked) =>
                  onToggleCategory(category, checked === true)
                }
              />
              <span className="text-sm text-gray-900">{category}</span>
            </label>
          ))}
        </div>
      </section>

      {/* 拡売費計画 › 拡売費（販売計画(詳細)と同じ階層の枠） */}
      {includeExpense && (
        <section
          aria-label={EXPENSE_SECTION_LABEL}
          className="rounded-lg border border-gray-200 p-4"
        >
          <span className="mb-2 block text-sm font-bold text-gray-900">
            {EXPENSE_SECTION_LABEL}
          </span>
          <span className="mb-2 block text-xs text-gray-500">
            {EXPENSE_LABEL}
          </span>
          <label className="flex cursor-pointer items-center gap-2">
            <Checkbox
              checked={isExpenseSelected}
              onCheckedChange={(checked) => onExpenseChange(checked === true)}
            />
            <span className="text-sm text-gray-900">{EXPENSE_LABEL}</span>
          </label>
        </section>
      )}
    </>
  );
}

interface PlanCopyTargetSummaryProps {
  selectedCategories: string[];
  includeExpense: boolean;
  isExpenseSelected: boolean;
}

/** 確認のステップの「選択内容」のうちコピー対象（<dl> の中に置く） */
export function PlanCopyTargetSummary({
  selectedCategories,
  includeExpense,
  isExpenseSelected,
}: PlanCopyTargetSummaryProps) {
  return (
    <>
      <div>
        <dt className="font-bold text-gray-900">{PLAN_SECTION_LABEL}</dt>
        <dd className="mt-1 flex gap-2 pl-4">
          <span className="w-20 shrink-0 text-gray-500">
            {CATEGORY_GROUP_LABEL}
          </span>
          <span className="flex flex-wrap gap-1">
            {selectedCategories.length === 0 ? (
              <span className="text-gray-900">未選択</span>
            ) : (
              selectedCategories.map((category) => (
                <span
                  key={category}
                  className="rounded bg-white px-2 py-0.5 text-gray-900 ring-1 ring-blue-200"
                >
                  {category}
                </span>
              ))
            )}
          </span>
        </dd>
      </div>
      {/* 拡売費計画は販売計画(詳細)と同じ階層に出し、拡売費をコピーするかどうかを示す */}
      {includeExpense && (
        <div>
          <dt className="font-bold text-gray-900">{EXPENSE_SECTION_LABEL}</dt>
          <dd className="mt-1 flex gap-2 pl-4">
            <span className="w-20 shrink-0 text-gray-500">{EXPENSE_LABEL}</span>
            <span className="text-gray-900">
              {isExpenseSelected ? 'コピーする' : 'コピーしない'}
            </span>
          </dd>
        </div>
      )}
    </>
  );
}
