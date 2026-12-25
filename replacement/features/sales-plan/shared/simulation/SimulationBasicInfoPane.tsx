import { useState } from 'react';

import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { BasicInfoCollapsedSummary } from '@/components/shared/common/BasicInfoCollapsedSummary';
import { StoreTierFields } from '@/features/sales-plan/shared/common/StoreTierFields';
import { EmptyValue } from '@/components/ui/empty-value';
import type { PlanBasicInfo } from '@/types/planDetail';
import { joinCodeName } from '@/utils/common/nameCode';
import {
  BASIC_INFO_BODY_CLASS,
  DISPLAY_VALUE_CLASS,
  FORM_ROW_DIVIDER_CLASS,
  SEARCH_GRID_CLASS,
  SEARCH_LABEL_CLASS,
} from '@/styles/commonStyles';

interface SimulationBasicInfoPaneProps {
  // 計画の基本情報（画面が取得して渡す。販売店は遷移元の計画詳細から引き継ぐ値）
  basicInfo: PlanBasicInfo;
}

// シミュレーション(マージン率固定)・(NET固定)共通の基本情報エリア（→ 02 §12.2）
export function SimulationBasicInfoPane({
  basicInfo,
}: SimulationBasicInfoPaneProps) {
  const [isOpen, setIsOpen] = useState(true);

  // 三次店・一次店の組
  const firstThirdList = basicInfo.storeTiers;

  // 販売店の表示値（見出しと本文で共用）。遷移元の計画詳細から引き継ぐ値を表示する
  const dealerLabel = joinCodeName(
    basicInfo.dealer.code,
    basicInfo.dealer.name
  );

  // 三次店企業（販売店から決まる。無ければ「-」）
  const tertiaryCompany = basicInfo.tertiaryCompany;

  // 三次店・一次店の代表（開いているときに出ている先頭の組）
  const [representativeTier] = firstThirdList;

  // 折り畳み時に見出しへ出す主要項目（開いている間は本文に表示されるため出さない）。
  // シミュレーションは販売店・三次店・一次店を出す（ステータスは 10/27 第4回 決定事項4 で削除）。
  // 三次店・一次店は代表の1件だけで、他の件数は出さない（UI/UX分科会 第4回 決定3・4。UX-270 → 02 §10.3）。
  // 対象期間は集計・詳細のそれぞれに持つため基本情報には出さない（10/27 第4回 決定事項5）。
  const collapsedSummary = !isOpen ? (
    <BasicInfoCollapsedSummary
      items={[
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
        {/* 1行目: 取引制度・チャネル */}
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
        </div>

        {/* 2行目: 事業場・部署・作成者 */}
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

          {/* 作成者 */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>作成者</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
              {joinCodeName(basicInfo.creator.code, basicInfo.creator.name)}
            </div>
          </div>
        </div>

        {/* 3行目: 5列グリッド（最終行のため下区切り罫線なし）。
            販売店・三次店・一次店の右に三次店企業、さらにその右に担当エリアを並べる（10/20 第2回 決定事項12）。
            三次店・一次店を開くと行が伸びるため、items-start で他セルを
            1行目の高さに固定して縦位置のズレを防ぐ。 */}
        <div className={`${SEARCH_GRID_CLASS} items-start`}>
          {/* 販売店 */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>販売店</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>{dealerLabel}</div>
          </div>

          {/* 三次店・一次店（自販機の基本情報と同じ並び。三次店は代表＋「他N件」で残りを開閉する） */}
          <StoreTierFields tiers={firstThirdList} />

          {/* 三次店企業。販売店が「その他販売店」の計画だけ表示し、それ以外は「-」 */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>三次店企業</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
              {tertiaryCompany ? (
                joinCodeName(tertiaryCompany.code, tertiaryCompany.name)
              ) : (
                <EmptyValue />
              )}
            </div>
          </div>

          {/* 担当エリア */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>担当エリア</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
              {joinCodeName(basicInfo.area.code, basicInfo.area.name)}
            </div>
          </div>
        </div>
      </div>
    </CollapsibleCard>
  );
}
