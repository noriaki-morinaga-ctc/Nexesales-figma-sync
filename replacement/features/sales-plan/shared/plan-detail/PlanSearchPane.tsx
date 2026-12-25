import { useState } from 'react';

import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { MonthStripPicker } from '@/components/ui/month-strip-picker';
import { StoreTierFields } from '@/features/sales-plan/shared/common/StoreTierFields';
import { BasicInfoCollapsedSummary } from '@/components/shared/common/BasicInfoCollapsedSummary';
import type { PlanBasicInfo } from '@/types/planDetail';
import { joinCodeName } from '@/utils/common/nameCode';
import {
  BASIC_INFO_BODY_CLASS,
  DISPLAY_VALUE_CLASS,
  FORM_ROW_DIVIDER_CLASS,
  SEARCH_GRID_CLASS,
  SEARCH_LABEL_CLASS,
} from '@/styles/commonStyles';
import { EmptyValue } from '@/components/ui/empty-value';
import {
  StatusLabel,
  PLAN_STATUS_ICONS,
} from '@/components/shared/common/StatusLabel';

interface PlanSearchPaneProps {
  // ステータスを表示するか（既定: 表示）。
  // 年間計画作成のように単月のステータスを持たない画面では false にする。
  showStatus?: boolean;
  // 計画の基本情報（画面が取得して渡す）
  basicInfo: PlanBasicInfo;
  // 対象年月（親で制御する場合に渡す。集計エリアと共有するため）
  targetYearMonth?: string;
  onChangeTargetYearMonth?: (value: string) => void;
  // 対象年月を表示するか（既定: 表示）。
  // 年間計画作成のように単月を対象としない画面では false にする。
  showTargetYearMonth?: boolean;
  // 取引制度・チャネルの行を表示するか（既定: 表示）。
  showTradingSystemAndChannel?: boolean;
  // 三次店企業・担当エリアを、下段の一次店の右に並べるか（既定: 上段の作成者の並び）。
  // 年間計画作成で指定する（10/20手売りセッション 決定事項12。その他販売店のときにセットで使うため）。
  placeCompanyAndAreaAfterStores?: boolean;
}

export function PlanSearchPane({
  showStatus = true,
  showTargetYearMonth = true,
  showTradingSystemAndChannel = true,
  basicInfo,
  targetYearMonth: targetYearMonthProp,
  onChangeTargetYearMonth,
  placeCompanyAndAreaAfterStores = false,
}: PlanSearchPaneProps) {
  const [isOpen, setIsOpen] = useState(true);
  // 対象年月（カレンダー入力）。親から渡された場合は制御コンポーネントとして共有する。
  const [internalYearMonth, setInternalYearMonth] = useState('2025/10');
  const targetYearMonth = targetYearMonthProp ?? internalYearMonth;
  const setTargetYearMonth = onChangeTargetYearMonth ?? setInternalYearMonth;

  // 三次店・一次店の組
  const firstThirdList = basicInfo.storeTiers;

  // 販売店の表示値
  const dealerLabel = joinCodeName(
    basicInfo.dealer.code,
    basicInfo.dealer.name
  );

  // 担当エリア（placeCompanyAndAreaAfterStores で表示位置が変わるため変数にまとめる）
  const areaField = (
    <div className="flex items-center gap-2">
      <label className={SEARCH_LABEL_CLASS}>担当エリア</label>
      <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
        {joinCodeName(basicInfo.area.code, basicInfo.area.name)}
      </div>
    </div>
  );

  // 三次店企業。販売店が「その他販売店」の計画だけ値を持ち、他は「-」
  const tertiaryCompanyField = (
    <div className="flex items-center gap-2">
      <label className={SEARCH_LABEL_CLASS}>三次店企業</label>
      <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
        {basicInfo.tertiaryCompany ? (
          joinCodeName(
            basicInfo.tertiaryCompany.code,
            basicInfo.tertiaryCompany.name
          )
        ) : (
          <EmptyValue />
        )}
      </div>
    </div>
  );

  // 三次店・一次店の代表（開いているときに出ている先頭の組）。畳んだときの見出しにも出す
  const [representativeTier] = firstThirdList;

  // 折り畳み時に見出しへ出す主要項目（開いている間は本文に表示されるため出さない）。
  // 計画詳細＝対象年月・販売店・三次店・一次店、年間計画作成（対象年月なし）＝販売店・三次店・一次店。
  // 三次店・一次店は代表の1件だけで、他の件数は出さない（UI/UX分科会 第4回 決定3・4。UX-270 → 02 §10.3）
  const collapsedSummary = !isOpen ? (
    <BasicInfoCollapsedSummary
      items={[
        ...(showTargetYearMonth
          ? [{ label: '対象年月', value: targetYearMonth }]
          : []),
        { label: '販売店', value: dealerLabel },
        {
          label: '三次店',
          value:
            representativeTier &&
            joinCodeName(
              representativeTier.third.code,
              representativeTier.third.name
            ),
        },
        {
          label: '一次店',
          value:
            representativeTier &&
            joinCodeName(
              representativeTier.first.code,
              representativeTier.first.name
            ),
        },
      ]}
    />
  ) : undefined;

  return (
    <CollapsibleCard
      title="基本情報"
      open={isOpen}
      onOpenChange={setIsOpen}
      headerActions={collapsedSummary}
    >
      <div className={BASIC_INFO_BODY_CLASS}>
        {/* 1行目: 対象年月（月ストリップ）とステータス。
            どちらも持たない画面（年間計画作成）では行ごと出力しない。 */}
        {/* ステータスの位置は対象年月の col-span で制御する（等幅5列を維持）。
            月ストリップの必要幅（ラベル 5.625rem＋間隔＋ストリップ1048px）に対し、
            3列では最大1113px（1920px幅）で収まらずステータスに重なるため、
            収まる唯一の span が col-span-4。ステータスは5列目に固定され、
            2行目以降の列位置とも縦に揃う。 */}
        {(showTargetYearMonth || showStatus) && (
          <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
            {/* 対象年月 */}
            {showTargetYearMonth ? (
              <div className="col-span-4 flex items-center gap-2">
                <label className={SEARCH_LABEL_CLASS}>対象年月</label>
                <div className="min-w-0">
                  <MonthStripPicker
                    disabledMonths={basicInfo.noDataMonths}
                    value={targetYearMonth}
                    onChange={setTargetYearMonth}
                  />
                </div>
              </div>
            ) : (
              <div className="col-span-4 flex items-center gap-2" />
            )}

            {/* ステータス（コメント履歴はフッターのコメント欄の「履歴」から開く。UI/UX UX-107）。
              showStatus=false の画面では5列目を空セルにして列位置だけ揃える。 */}
            {showStatus ? (
              <div className="flex items-center gap-2">
                <label className={SEARCH_LABEL_CLASS}>ステータス</label>
                <div
                  className={`${DISPLAY_VALUE_CLASS} whitespace-nowrap px-2`}
                >
                  {/* 計画一覧と同じアイコン・色（Figma 支払詳細(追加口請求書有) #100・UI/UX UX-180） */}
                  <StatusLabel
                    status={basicInfo.status}
                    config={PLAN_STATUS_ICONS}
                  />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2" />
            )}
          </div>
        )}

        {/* 2行目: 5列グリッド。取引制度・チャネルを持たない画面では行ごと出力しない。 */}
        {showTradingSystemAndChannel && (
          <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
            {/* 取引制度 */}
            <div className="flex items-center gap-2">
              <label className={SEARCH_LABEL_CLASS}>取引制度</label>
              <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
                {joinCodeName(
                  basicInfo.tradingSystem.code,
                  basicInfo.tradingSystem.name
                )}
              </div>
            </div>

            {/* チャネル */}
            <div className="flex items-center gap-2">
              <label className={SEARCH_LABEL_CLASS}>チャネル</label>
              <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
                {joinCodeName(basicInfo.channel.code, basicInfo.channel.name)}
              </div>
            </div>

            {/* 空白セル */}
            <div className="flex items-center gap-2"></div>
            <div className="flex items-center gap-2"></div>
            <div className="flex items-center gap-2"></div>
          </div>
        )}

        {/* 3行目: 5列グリッド（作成者の真横に三次店企業を並べる） */}
        <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
          {/* 事業場 */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>事業場</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
              {joinCodeName(basicInfo.office.code, basicInfo.office.name)}
            </div>
          </div>

          {/* 部署 */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>部署</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
              {joinCodeName(
                basicInfo.department.code,
                basicInfo.department.name
              )}
            </div>
          </div>

          {/* 担当エリア */}
          {!placeCompanyAndAreaAfterStores && areaField}

          {/* 作成者 */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>作成者</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
              {joinCodeName(basicInfo.creator.code, basicInfo.creator.name)}
            </div>
          </div>

          {/* 三次店企業（作成者の真横） */}
          {!placeCompanyAndAreaAfterStores && tertiaryCompanyField}
        </div>

        {/* 4行目: 5列グリッド（最終行のため下区切り罫線なし）。
            三次店・一次店を開くと行が伸びるため、items-start で他セルを
            1行目の高さに固定して縦位置のズレを防ぐ。 */}
        <div className={`${SEARCH_GRID_CLASS} items-start`}>
          {/* 販売店 */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>販売店</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>{dealerLabel}</div>
          </div>

          {/* 三次店・一次店（自販機の基本情報と同じ並び。三次店は代表＋「他N件」で残りを開閉する）。
              三次店企業・担当エリアを右に並べる場合は、一次店を1列にして収める。 */}
          <StoreTierFields
            tiers={firstThirdList}
            firstStoreColSpanClass={
              placeCompanyAndAreaAfterStores ? '' : 'col-span-2'
            }
          />

          {/* 一次店の右に三次店企業、さらにその右に担当エリア（年間計画作成） */}
          {placeCompanyAndAreaAfterStores && tertiaryCompanyField}
          {placeCompanyAndAreaAfterStores && areaField}
        </div>
      </div>
    </CollapsibleCard>
  );
}
