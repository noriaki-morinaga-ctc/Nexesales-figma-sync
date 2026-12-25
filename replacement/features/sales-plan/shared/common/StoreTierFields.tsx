import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { NameCodeValue, PlanStoreTier } from '@/types/planDetail';
import { joinCodeName } from '@/utils/common/nameCode';
import { ExpandArea } from '@/components/shared/common/ExpandArea';
import {
  DISPLAY_VALUE_HEIGHT_CLASS,
  FORM_VALUE_CLASS,
  SEARCH_LABEL_CLASS,
} from '@/styles/commonStyles';

interface StoreTierFieldsProps {
  // 表示する三次店・一次店の組。先頭の組を代表として常に表示し、2件目以降は開いたときだけ表示する。
  tiers: PlanStoreTier[];
  // 一次店の項目が占める列数のクラス（例：col-span-2）。右に別の項目が並ぶときは省略して1列にする。
  firstStoreColSpanClass?: string;
}

const codeName = (v: NameCodeValue) => joinCodeName(v.code, v.name);

// 項目名のクラス（基本情報エリアのほかの項目・計画一覧の検索条件と同じ幅・書式。値の高さに合わせて縦中央）
const LABEL_CLASS = `${SEARCH_LABEL_CLASS} ${DISPLAY_VALUE_HEIGHT_CLASS} items-center`;

// 開いた一覧の値。項目名の幅（5.625rem）＋間隔（0.5rem）だけ右にずらし、上の代表の値の左端にそろえる
const REST_VALUE_CLASS = `ml-[6.125rem] min-w-0 ${DISPLAY_VALUE_HEIGHT_CLASS} flex items-center ${FORM_VALUE_CLASS}`;

// 基本情報エリア（計画詳細／販売計画シミュレーション／年間計画作成）の「三次店」「一次店」。
// 5列のグリッドの中に、三次店・一次店の2つの項目（グリッドのセル）として並べる（自販機の基本情報と同じ並び）。
// 参照専用の複数件のため、プルダウンの体裁は使わない。代表（先頭の組）を出し、一次店の右の「他N件」で
// 残りの組を開閉する。開いた一覧は次の行に、三次店は三次店の値の真下、一次店は一次店の値の真下から並べる
// （親の5列のグリッドの列をそのまま使う subgrid。「/」でつながない。UI/UX UX-142 → 02 §10.4）。
// 1行目の2列目（販売店の右）から置く前提のため、開いた一覧のセルは2行目（row-start-2）の col-start-2 から右端までを使う
// （行を指定して先に置くことで、右に並ぶ三次店企業・担当エリアが1行目に残る）。
export function StoreTierFields({
  tiers,
  firstStoreColSpanClass = '',
}: StoreTierFieldsProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  // 開閉トグルと展開領域を aria-controls で紐づけるための ID。
  const restListId = useId();

  const [representative, ...restTiers] = tiers;
  const hasRest = restTiers.length > 0;

  const value = (v: NameCodeValue | undefined) =>
    v ? (
      <span className={`${FORM_VALUE_CLASS} truncate`} title={codeName(v)}>
        {codeName(v)}
      </span>
    ) : (
      <span className={FORM_VALUE_CLASS}>-</span>
    );

  return (
    <>
      {/* 三次店：代表（先頭の組）の三次店 */}
      <div className="flex items-start gap-2 min-w-0">
        <label className={LABEL_CLASS}>三次店</label>
        <div
          className={`flex-1 min-w-0 ${DISPLAY_VALUE_HEIGHT_CLASS} flex items-center`}
        >
          {value(representative?.third)}
        </div>
      </div>

      {/* 一次店：代表の組の一次店＋残りの件数のトグル */}
      <div
        className={`flex items-start gap-2 min-w-0 ${firstStoreColSpanClass}`}
      >
        <label className={LABEL_CLASS}>一次店</label>
        <div
          className={`flex-1 min-w-0 ${DISPLAY_VALUE_HEIGHT_CLASS} flex items-center gap-2`}
        >
          {value(representative?.first)}
          {hasRest && (
            <button
              type="button"
              onClick={() => setIsExpanded(!isExpanded)}
              aria-expanded={isExpanded}
              aria-controls={restListId}
              className="shrink-0 flex items-center gap-1 text-sm text-brand-blue hover:text-brand-blue-dark focus:ring-2 focus:ring-blue-500 focus:outline-none rounded px-1"
            >
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-500 ease-in-out motion-reduce:transition-none ${
                  isExpanded ? 'rotate-180' : ''
                }`}
              />
              {isExpanded ? '閉じる' : `他${restTiers.length}件`}
            </button>
          )}
        </div>
      </div>

      {/* 開いたときの残りの組。次の行の2列目から右端までを使い、三次店の値の左端（ラベル幅 5.625rem＋間隔 0.5rem）にそろえる。
          開閉は開閉カードと同じ動き（ExpandArea。UX-250） */}
      {hasRest && (
        <ExpandArea
          open={isExpanded}
          id={restListId}
          className="row-start-2 col-start-2 col-span-4 -mt-2 grid grid-cols-subgrid"
          contentClassName="col-span-4 grid grid-cols-subgrid"
        >
          <ul className="col-span-4 grid grid-cols-subgrid pt-1 border-t border-gray-200 max-h-80 overflow-y-auto">
            {restTiers.map((tier, index) => (
              <li
                key={`${index}:${tier.third.code}:${tier.first.code}`}
                className="col-span-4 grid grid-cols-subgrid"
              >
                {/* 三次店の値の真下 */}
                <span className={REST_VALUE_CLASS} title={codeName(tier.third)}>
                  <span className="truncate">{codeName(tier.third)}</span>
                </span>
                {/* 一次店の値の真下（代表の一次店と同じ列幅） */}
                <span
                  className={`${REST_VALUE_CLASS} ${firstStoreColSpanClass}`}
                  title={codeName(tier.first)}
                >
                  <span className="truncate">{codeName(tier.first)}</span>
                </span>
              </li>
            ))}
          </ul>
        </ExpandArea>
      )}
    </>
  );
}
