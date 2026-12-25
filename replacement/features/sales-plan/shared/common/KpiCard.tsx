import { kpiRateColor } from '@/utils/sales-plan/common/aggregationCardColors';

interface KpiCardProps {
  // 指標の名前（例：函数・売上高・拡売費（売上連動拡売費＋直接固定費））
  name: string;
  // 値の見出し（計画値／計画/実績）
  valueLabel: string;
  // 値（単位付きで整形済み。末尾の単位〔千円・円・函・%〕は小さく出す → splitUnit）
  valueText: string;
  // 予算比・前年比（％。色の判定に使う）と、その表示文字・差の表示文字（整形済み）
  budgetRate: number;
  budgetRateText: string;
  budgetDiffText: string;
  previousYearRate: number;
  previousYearRateText: string;
  previousYearDiffText: string;
  // コスト項目（拡売費）。少ないほど良いため、率の色の向きを逆にする
  isCost?: boolean;
}

/** 値の文字を数値と末尾の単位に分ける（例：「¥12,345 千円」→「¥12,345」「千円」）。単位が無ければ単位は空 */
const splitUnit = (text: string): { num: string; unit: string } => {
  const m = text.match(/^(.*?\d)\s*([^\d\s]+)$/);
  return m ? { num: m[1], unit: m[2] } : { num: text, unit: '' };
};

// 販売計画(集計)の KPI カード（→ 02 §10.4）。
// 見出しの行に指標の名前と値（黒の太字）を並べ、その下に「予算比・予算差」「前年比・前年差」を1行ずつ出す。
// 値の単位（千円・函など）は数値より小さく、値の見出し（計画値・計画/実績）と同じ大きさにする。背景は白（グラデーションにしない）
// （UI/UX UX-140。Figma コメント 計画詳細(NET) #53）。予算比・予算差・前年比・前年差の行も同じく、数値だけを太字にし、
// 項目名と単位は数値より小さい細字にする（UI/UX UX-253。Figma 計画詳細(NET) #112）。
// カードの左右の余白は 0.5rem（px-1.5）。「円」表示で 1280 幅に6枚並べても率と差が1行に収まるよう、余白・すき間を詰めている。
// グラフ（棒）は置かない。率と差は閾値の色（100%以上＝紺／90%以上＝オレンジ／90%未満＝赤。
// コスト項目は 100%以下＝紺／110%以下＝オレンジ／110%超＝赤）にする。
export function KpiCard({
  name,
  valueLabel,
  valueText,
  budgetRate,
  budgetRateText,
  budgetDiffText,
  previousYearRate,
  previousYearRateText,
  previousYearDiffText,
  isCost = false,
}: KpiCardProps) {
  const budgetColor = kpiRateColor(budgetRate, isCost);
  const previousYearColor = kpiRateColor(previousYearRate, isCost);
  const value = splitUnit(valueText);

  // 率・差の値。見出しの行の値と同じく、数値だけを太字にし、末尾の単位（%・千円・函など）は
  // 項目名と同じ小さい細字にする（Figma 計画詳細(NET) #112・UI/UX UX-253）
  const rateValue = (text: string, color: string) => {
    const { num, unit } = splitUnit(text);
    return (
      <span className={`text-sm font-bold ${color}`}>
        {num}
        {unit && (
          <span className="text-xs font-normal text-gray-500">{unit}</span>
        )}
      </span>
    );
  };

  // 率と差の1行。折り返さず、常に1段目＝予算比・予算差、2段目＝前年比・前年差にする。
  // 項目名と単位は text-xs、数値は text-sm の太字にし、数値より一回り小さくする（#112・UX-253）。
  // 狭いカードでも1行に収まるよう、率と差の間のすき間は付けず（justify-between で左右に寄せる）、
  // 項目名と数値の間は gap-px、数値と単位の間は空けない
  const rateRow = (
    rateLabel: string,
    rateText: string,
    diffLabel: string,
    diffText: string,
    color: string
  ) => (
    <div className="flex items-baseline justify-between whitespace-nowrap">
      <span className="flex min-w-0 items-baseline gap-px">
        <span className="text-xs text-gray-600">{rateLabel}</span>
        {rateValue(rateText, color)}
      </span>
      <span className="flex min-w-0 items-baseline gap-px">
        <span className="text-xs text-gray-500">{diffLabel}</span>
        {rateValue(diffText, color)}
      </span>
    </div>
  );

  return (
    <div className="min-w-0 rounded-lg border border-gray-300 bg-white px-1.5 pt-2 pb-3">
      <div className="mb-2 flex items-baseline justify-between gap-2 border-b border-blue-100 pb-1.5">
        <span
          className="min-w-0 truncate text-sm font-bold text-gray-700"
          title={name}
        >
          {name}
        </span>
        <span className="flex items-baseline gap-1 whitespace-nowrap">
          <span className="text-xs text-gray-500">{valueLabel}</span>
          <span className="text-base font-bold text-gray-900">
            {value.num}
            {value.unit && (
              <span className="ml-0.5 text-xs font-normal text-gray-500">
                {value.unit}
              </span>
            )}
          </span>
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {rateRow(
          '予算比',
          budgetRateText,
          '予算差',
          budgetDiffText,
          budgetColor
        )}
        {rateRow(
          '前年比',
          previousYearRateText,
          '前年差',
          previousYearDiffText,
          previousYearColor
        )}
      </div>
    </div>
  );
}
