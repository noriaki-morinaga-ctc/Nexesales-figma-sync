import { useState } from 'react';

// 支払詳細(商流販売店紐づけなし)画面の基本情報。
// 本画面は商流販売店に紐づかない支払（②商流のみ／③販売店のみ／④末端組織）を扱う。
// パターンをラジオで選び、対象の販売店／一次店／三次店／末端組織を入力すると、その作成単位
// （一次店 × 三次店 × 販売店 × 末端組織。権限整理 P4）の拡売費計画（ヘッダ）が定まる。
// パターンごとにどれがダミーコードになるかは権限整理 P9〜P11 に従う（storeInputAvailability）。
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import {
  BASIC_INFO_BODY_CLASS,
  DISPLAY_VALUE_CLASS,
  FORM_ROW_DIVIDER_CLASS,
  SEARCH_GRID_CLASS,
  SEARCH_LABEL_CLASS,
} from '@/styles/commonStyles';
import {
  SingleCombobox,
  type SingleComboboxOption,
} from '@/components/ui/single-combobox';
import { optionLabelOf } from '@/utils/common/optionLabel';
import { BasicInfoCollapsedSummary } from '@/components/shared/common/BasicInfoCollapsedSummary';
import {
  StatusLabel,
  PAYMENT_STATUS_ICONS,
} from '@/components/shared/common/StatusLabel';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import {
  DEALER_OPTIONS_DUMMY,
  FIRST_STORE_OPTIONS_DUMMY,
  THIRD_STORE_OPTIONS_DUMMY,
} from '@/mocks/common/storeTier';
import {
  SALES_PERSON_OPTIONS,
  OFFICE_OPTIONS,
  DEPARTMENT_OPTIONS,
  TERMINAL_ORG_OPTIONS,
} from '@/mocks/common/salesSelection';
import {
  NO_LINK_PATTERN,
  DUMMY_STORE_LABEL,
  storeInputAvailability,
  type NoLinkPattern,
} from '@/features/payment/payment-detail-unlinked/utils';
import { SplitTransferMarks } from '@/features/payment/shared/payment-detail/PaymentStatusIcons';

interface SearchPaneProps {
  onImport: () => void;
  // 表示している支払回のステータス（支払無しの回は「支払無し」）。閉じたときの見出しの要約に出す
  status: string;
}

// 選んでいる値の表示名（入力欄に出ている名前と同じ）。ダミー固定の項目はダミーの表示、未選択は空
const storeLabelOf = (
  isInputAvailable: boolean,
  options: SingleComboboxOption[],
  value: string
) => (isInputAvailable ? optionLabelOf(options, value) : DUMMY_STORE_LABEL);

// 対象年月（請求を起点に決まるため参照専用）。
// 拡売費計画選択ペインの対象年月の初期値としても参照するため export する。
export const TARGET_MONTH = '2025年10月';

// 参照専用の項目値（モック）。他の支払詳細画面と表記を揃える。
// 支払回数追加（引用）（QuoteSelectionPane）の引用元の支払Noにも使うため export する。
export const PAYMENT_STATEMENT_NO = 'C2400NTO5'; // 支払No
// 申請側の組織（申請事業場・申請部署・申請末端組織・申請者）・申請日は
// 支払回ごとの情報のため、支払情報エリア（PaymentDetailPane）へ移動した
// （支払詳細(追加口請求書有)と同じ持ち方）。
// 分割・振替有無（支払詳細(追加口請求書有)の基本情報と同じ項目）。
// 本支払は拡売費に分割先の明細があるため分割済み。振替は発生していない。
const IS_SPLIT = true;
const IS_TRANSFER = false;

// ラジオの選択肢（②③④）。
const PATTERN_OPTIONS: { value: NoLinkPattern; id: string }[] = [
  { value: NO_LINK_PATTERN.distributionOnly, id: 'pattern-distribution' },
  { value: NO_LINK_PATTERN.dealerOnly, id: 'pattern-dealer' },
  { value: NO_LINK_PATTERN.terminalOrgOnly, id: 'pattern-terminal-org' },
];

// ダミーコード固定の項目の表示（非活性・コンボボックスを出さない）。
function DummyStoreValue() {
  return (
    <div className="flex-1 h-8 flex items-center rounded-md border border-gray-200 bg-gray-100 px-3 text-sm text-gray-600">
      {DUMMY_STORE_LABEL}
    </div>
  );
}

// 画面単体のエクスポートは不要のため持たない（レビュー指摘 2026/7/22）。
// props は親が保持する計画書インポート用のみで、本コンポーネントでは使用しない。
export function SearchPane({ status }: SearchPaneProps) {
  const [isOpen, setIsOpen] = useState(true);

  // 作成単位パターン（②③④）。初期表示は④（末端組織のみに紐づく）。
  const [pattern, setPattern] = useState<NoLinkPattern>(
    NO_LINK_PATTERN.terminalOrgOnly
  );

  // 組織（事業場 → 部署 → 末端組織 → 営業担当者 の階層）。
  // 作成単位は末端組織（第6階層）まで。
  // ※ここで選ぶのは拡売費計画を担当する組織であり、伝票を入力した申請側の組織
  //   （申請事業場・申請部署・申請末端組織・申請者）とは分けて持つ
  //   （→ 20260804_第26回 決定事項18／課題 No.0956）。
  const [office, setOffice] = useState('首都圏本部');
  const [department, setDepartment] = useState('首都圏営業第二部');
  const [terminalOrg, setTerminalOrg] = useState('東京第一営業所');
  // 営業担当者は単一（構造 B-6：支払ヘッダの担当者）。
  const [salesRep, setSalesRep] = useState('山田 太郎');

  // 商流販売店。本画面は商流販売店に紐づかないため、選択肢はダミーの一覧を使う。
  const [dealer, setDealer] = useState('');
  const [firstStore, setFirstStore] = useState('');
  const [thirdStore, setThirdStore] = useState('');

  // パターンごとの入力可否（権限整理 P9〜P11）。
  const available = storeInputAvailability(pattern);

  // パターン変更時：ダミーになる項目の入力値をクリアする。
  const handlePatternChange = (next: NoLinkPattern) => {
    setPattern(next);
    const nextAvailable = storeInputAvailability(next);
    if (!nextAvailable.dealer) setDealer('');
    if (!nextAvailable.firstStore) setFirstStore('');
    if (!nextAvailable.thirdStore) setThirdStore('');
  };

  // 事業場の変更時：紐づく部署・末端組織・営業担当者をクリアする。
  const handleOfficeChange = (next: string) => {
    setOffice(next);
    setDepartment('');
    setTerminalOrg('');
    setSalesRep('');
  };

  // 部署の変更時：紐づく末端組織・営業担当者をクリアする。
  const handleDepartmentChange = (next: string) => {
    setDepartment(next);
    setTerminalOrg('');
    setSalesRep('');
  };

  // 末端組織の変更時：紐づく営業担当者をクリアする。
  const handleTerminalOrgChange = (next: string) => {
    setTerminalOrg(next);
    setSalesRep('');
  };

  return (
    <CollapsibleCard
      title="基本情報"
      open={isOpen}
      onOpenChange={setIsOpen}
      // 閉じている間は、見出しの行に主な項目（対象年月・ステータス・販売店・三次店・一次店）を出す。
      // ステータスは支払回ごとの項目のため、表示している回のもの（UI/UX分科会 第4回 決定3。UX-270 → 02 §10.3）
      headerActions={
        !isOpen && (
          <BasicInfoCollapsedSummary
            items={[
              { label: '対象年月', value: TARGET_MONTH },
              {
                label: 'ステータス',
                value: (
                  <StatusLabel status={status} config={PAYMENT_STATUS_ICONS} />
                ),
              },
              {
                label: '販売店',
                value: storeLabelOf(
                  available.dealer,
                  DEALER_OPTIONS_DUMMY,
                  dealer
                ),
              },
              {
                label: '三次店',
                value: storeLabelOf(
                  available.thirdStore,
                  THIRD_STORE_OPTIONS_DUMMY,
                  thirdStore
                ),
              },
              {
                label: '一次店',
                value: storeLabelOf(
                  available.firstStore,
                  FIRST_STORE_OPTIONS_DUMMY,
                  firstStore
                ),
              },
            ]}
          />
        )
      }
    >
      <div className={BASIC_INFO_BODY_CLASS}>
        {/* 1行目: 作成単位パターン（②③④のラジオ）を最上部に配置。
              選んだパターンにより、どの商流販売店項目がダミーコードになるかが決まる。 */}
        <div className={`flex items-start gap-2 ${FORM_ROW_DIVIDER_CLASS}`}>
          <label className={`${SEARCH_LABEL_CLASS} pt-1.5`}>作成単位</label>
          <RadioGroup
            value={pattern}
            onValueChange={(v) => handlePatternChange(v as NoLinkPattern)}
            className="flex flex-wrap items-center gap-x-8 gap-y-2 pt-1.5"
          >
            {PATTERN_OPTIONS.map((opt) => (
              <div key={opt.id} className="flex items-center space-x-2">
                <RadioGroupItem value={opt.value} id={opt.id} />
                <Label htmlFor={opt.id} className="text-sm text-gray-900">
                  {opt.value}
                </Label>
              </div>
            ))}
          </RadioGroup>
        </div>

        {/* 2行目: 販売店 / 三次店 / 一次店。パターンによりダミーコード固定になる（権限 P9-11）。 */}
        <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>販売店</label>
            {available.dealer ? (
              <div className="flex-1">
                <SingleCombobox
                  options={DEALER_OPTIONS_DUMMY}
                  value={dealer}
                  onChange={setDealer}
                  clearable
                />
              </div>
            ) : (
              <DummyStoreValue />
            )}
          </div>

          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>三次店</label>
            {available.thirdStore ? (
              <div className="flex-1">
                <SingleCombobox
                  options={THIRD_STORE_OPTIONS_DUMMY}
                  value={thirdStore}
                  onChange={setThirdStore}
                  clearable
                />
              </div>
            ) : (
              <DummyStoreValue />
            )}
          </div>

          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>一次店</label>
            {available.firstStore ? (
              <div className="flex-1">
                <SingleCombobox
                  options={FIRST_STORE_OPTIONS_DUMMY}
                  value={firstStore}
                  onChange={setFirstStore}
                  clearable
                />
              </div>
            ) : (
              <DummyStoreValue />
            )}
          </div>

          <div className="flex items-center gap-2"></div>
        </div>

        {/* 3行目: 事業場 / 部署 / 末端組織 / 営業担当者（組織階層順・上段＝販売計画側） */}
        <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>事業場</label>
            <div className="flex-1 min-w-0">
              <SingleCombobox
                options={OFFICE_OPTIONS}
                value={office}
                onChange={handleOfficeChange}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>部署</label>
            <div className="flex-1 min-w-0">
              <SingleCombobox
                options={DEPARTMENT_OPTIONS}
                value={department}
                onChange={handleDepartmentChange}
              />
            </div>
          </div>

          {/* 末端組織（第6階層）。全パターンで作成単位に含まれる（権限整理 P4）。 */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>末端組織</label>
            <div className="flex-1 min-w-0">
              <SingleCombobox
                options={TERMINAL_ORG_OPTIONS}
                value={terminalOrg}
                onChange={handleTerminalOrgChange}
                clearable
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>営業担当者</label>
            <div className="flex-1 min-w-0">
              <SingleCombobox
                options={SALES_PERSON_OPTIONS}
                value={salesRep}
                onChange={setSalesRep}
              />
            </div>
          </div>
        </div>

        {/* 4行目: 対象年月 / 支払No / 分割・振替有無。作成単位・商流販売店・組織が決まると計画が定まるため、
              選択の流れに合わせて最後に配置する（レビュー指摘 2026/7/22）。
              計画書No は本画面で使わないため項目自体を置かない
              （→ 本コメントスレッド返信 渡邊 2026-08-04）。 */}
        <div className={SEARCH_GRID_CLASS}>
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>対象年月</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS} px-2`}>
              {TARGET_MONTH}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>支払No</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS} px-2`}>
              {PAYMENT_STATEMENT_NO}
            </div>
          </div>

          {/* 分割・振替有無（支払詳細(追加口請求書有)と同じアイコン＋文字の表示 → UX-176） */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>分割・振替有無</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS} px-2`}>
              <SplitTransferMarks isSplit={IS_SPLIT} isTransfer={IS_TRANSFER} />
            </div>
          </div>
        </div>
      </div>
    </CollapsibleCard>
  );
}
