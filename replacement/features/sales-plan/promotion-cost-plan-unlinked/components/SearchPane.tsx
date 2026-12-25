import { useState } from 'react';

import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { MonthStripPicker } from '@/components/ui/month-strip-picker';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  SALES_PERSON_OPTIONS,
  OFFICE_OPTIONS,
  DEPARTMENT_OPTIONS,
  TERMINAL_ORG_OPTIONS,
} from '@/mocks/common/salesSelection';
import {
  NO_LINK_PATTERN_OPTIONS,
  DEFAULT_NO_LINK_PATTERN,
  SALES_ROLE_OPTIONS,
  DEFAULT_SALES_ROLE,
  OWN_DEPARTMENT,
  fieldControlOf,
  type NoLinkFieldControl,
  type NoLinkPattern,
  type SalesRole,
} from '@/features/sales-plan/promotion-cost-plan-unlinked/constants';
import {
  BASIC_INFO_STATUS,
  PLAN_NO_DATA_MONTHS,
} from '@/mocks/common/planBasicInfo';
import { SingleCombobox } from '@/components/ui/single-combobox';
import { optionLabelOf } from '@/utils/common/optionLabel';
import {
  BasicInfoCollapsedSummary,
  type BasicInfoSummaryItem,
} from '@/components/shared/common/BasicInfoCollapsedSummary';
import {
  BASIC_INFO_BODY_CLASS,
  DISPLAY_VALUE_CLASS,
  FORM_ROW_DIVIDER_CLASS,
  SEARCH_GRID_CLASS,
  SEARCH_LABEL_CLASS,
} from '@/styles/commonStyles';

// 基本情報カードを閉じている間だけ見出しの行に出す主な項目（対象年月・販売店・三次店・一次店・末端組織）。
// 値は入力欄で選んでいるもの（UI/UX分科会 第4回 決定3。UX-270 → 02 §10.3）
const summaryItemsOf = (
  targetYearMonth: string,
  control: NoLinkFieldControl,
  values: {
    dealer: string;
    thirdStore: string;
    firstStore: string;
    terminalOrg: string;
  }
): BasicInfoSummaryItem[] => [
  { label: '対象年月', value: targetYearMonth },
  {
    label: '販売店',
    value: optionLabelOf(control.dealerOptions, values.dealer),
  },
  {
    label: '三次店',
    value: optionLabelOf(control.thirdStoreOptions, values.thirdStore),
  },
  {
    label: '一次店',
    value: optionLabelOf(control.firstStoreOptions, values.firstStore),
  },
  {
    label: '末端組織',
    value: optionLabelOf(TERMINAL_ORG_OPTIONS, values.terminalOrg),
  },
];

interface SearchPaneProps {
  // 対象年月（親で制御する場合に渡す。コピー元の下ペインと共有するため）
  targetYearMonth?: string;
  onChangeTargetYearMonth?: (value: string) => void;
}

export function SearchPane({
  targetYearMonth: targetYearMonthProp,
  onChangeTargetYearMonth,
}: SearchPaneProps) {
  const [isOpen, setIsOpen] = useState(true);
  // 対象年月（カレンダー入力）。親から渡された場合は制御コンポーネントとして共有する。
  // 入力中のデータがあるときの確認は親が出す（usePlanTargetMonthGuard。何も入力していなければ確認しない）。
  const [internalYearMonth, setInternalYearMonth] = useState('2025/10');
  const targetYearMonth = targetYearMonthProp ?? internalYearMonth;
  const setTargetYearMonth = onChangeTargetYearMonth ?? setInternalYearMonth;
  // パターン（紐づけ種別）。既定は②商流のみに紐づく。
  const [pattern, setPattern] = useState<NoLinkPattern>(
    DEFAULT_NO_LINK_PATTERN
  );
  // パターン変更の確認（入力中データのリセットを確認してから反映）
  const [pendingPattern, setPendingPattern] = useState<NoLinkPattern | null>(
    null
  );
  // ロール（モック確認用）。営業企画／営業で部署の扱いが変わる。
  const [role, setRole] = useState<SalesRole>(DEFAULT_SALES_ROLE);
  // 事業場／部署（名称・コード検索可能なシングルコンボボックス）
  // 事業場は本画面では常に非活性で選択変更が発生しないため、単純な表示用の値として持つ
  // （将来 事業場 を活性化する場合はここを useState に戻し、下の SingleCombobox の
  // disabled と onChange を部署と同様の変更可能な形に戻す）。
  const office = '首都圏本部';
  const [department, setDepartment] = useState('首都圏営業第二部');
  // 末端組織（名称・コード検索可能なシングルコンボボックス）。初期表示は選択済み。
  const [terminalOrg, setTerminalOrg] = useState('東京第一営業所');
  // 作成者（名称・コード検索可能なシングルコンボボックス）。初期表示は1名選択済み。
  const [creator, setCreator] = useState('山田 太郎');

  const control = fieldControlOf(pattern);

  // 販売店・一次店・三次店（パターンで選択肢・値・活性が決まる）。
  // 値が null の項目（③の販売店、②の一次店・三次店）はユーザーの選択を保持する。
  const [dealer, setDealer] = useState('');
  const [firstStore, setFirstStore] = useState('');
  const [thirdStore, setThirdStore] = useState('');
  const dealerValue = control.dealerValue ?? dealer;
  const firstStoreValue = control.firstStoreValue ?? firstStore;
  const thirdStoreValue = control.thirdStoreValue ?? thirdStore;

  // 営業ロールは自部署を自動選択し、部署を非活性にする。
  const departmentEnabled = role === 'planning';
  const departmentValue = role === 'sales' ? OWN_DEPARTMENT : department;

  // 部署の選択変更時：紐づく末端組織・作成者をクリアする。
  const handleDepartmentChange = (next: string) => {
    setDepartment(next);
    setTerminalOrg('');
    setCreator('');
  };

  // 末端組織の選択変更時：紐づく作成者をクリアする。
  const handleTerminalOrgChange = (next: string) => {
    setTerminalOrg(next);
    setCreator('');
  };

  // パターン変更時：入力中データがリセットされるため確認を挟む。
  const handlePatternChange = (next: NoLinkPattern) => {
    if (next === pattern) return;
    setPendingPattern(next);
  };

  // 閉じている間だけ見出しの行に出す主な項目（→ summaryItemsOf）
  const summaryItems = summaryItemsOf(targetYearMonth, control, {
    dealer: dealerValue,
    thirdStore: thirdStoreValue,
    firstStore: firstStoreValue,
    terminalOrg,
  });

  return (
    <>
      <CollapsibleCard
        title="基本情報"
        open={isOpen}
        onOpenChange={setIsOpen}
        headerActions={
          !isOpen && <BasicInfoCollapsedSummary items={summaryItems} />
        }
      >
        <div className={BASIC_INFO_BODY_CLASS}>
          {/* 1行目: 対象年月（月ストリップ）とステータス */}
          {/* ステータスの位置は対象年月の col-span で制御する（等幅5列を維持）。
              月ストリップの必要幅（ラベル85px＋ストリップ1048px＝約1141px）に対し、
              3列では最大1113px（1920px幅）で収まらずステータスに重なるため、
              収まる唯一の span が col-span-4。ステータスは5列目に固定され、
              2行目以降の列位置とも縦に揃う。 */}
          <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
            {/* 対象年月 */}
            <div className="col-span-4 flex items-center gap-2">
              <label className={SEARCH_LABEL_CLASS}>対象年月</label>
              <div className="min-w-0">
                <MonthStripPicker
                  disabledMonths={PLAN_NO_DATA_MONTHS}
                  value={targetYearMonth}
                  onChange={setTargetYearMonth}
                />
              </div>
            </div>

            {/* ステータス（非活性。コメント履歴はフッターのコメント欄の「履歴」から開く。UI/UX UX-107） */}
            <div className="flex items-center gap-2">
              <label className={SEARCH_LABEL_CLASS}>ステータス</label>
              <div className={`${DISPLAY_VALUE_CLASS} whitespace-nowrap px-2`}>
                {BASIC_INFO_STATUS}
              </div>
            </div>
          </div>

          {/* 2行目: パターン（紐づけ種別）とロール */}
          {/* パターンの3択は「商流販売店に紐づかない」等の長いラベルがあり、既定のcol-span-2幅
              （1600px基準）のままだと1280pxでラベルが折り返す。2xl(1536px)未満はパターンを
              広く・ロールを狭くし、1600px（2xl）では従来のパターン/ロール比を維持する。 */}
          <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
            {/* パターンは変更時に自前の確認を出すため、画面の入力の見張りでは入力として数えない */}
            <fieldset
              className="col-span-3 2xl:col-span-2 flex items-center gap-2"
              data-input-activity-ignore
            >
              <legend className="sr-only">パターン（紐づけ種別）</legend>
              <span className={SEARCH_LABEL_CLASS}>パターン</span>
              <div className="flex flex-1 min-w-0 items-center gap-4">
                {NO_LINK_PATTERN_OPTIONS.map((o) => (
                  <label
                    key={o.value}
                    className="flex items-center gap-1.5 whitespace-nowrap text-sm text-gray-900 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="no-link-pattern"
                      value={o.value}
                      checked={pattern === o.value}
                      onChange={() => handlePatternChange(o.value)}
                      className="focus:ring-2 focus:ring-blue-500"
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {/* ロール（モック確認用。営業企画／営業で部署の扱いが変わる） */}
            {/* ロールはモック確認用の切替のため、入力として数えない */}
            <fieldset
              className="col-span-2 2xl:col-span-3 flex items-center gap-2"
              data-input-activity-ignore
            >
              <legend className="sr-only">ロール（モック確認用）</legend>
              <span className={SEARCH_LABEL_CLASS}>ロール</span>
              <div className="flex items-center gap-4">
                {SALES_ROLE_OPTIONS.map((o) => (
                  <label
                    key={o.value}
                    className="flex items-center gap-1.5 whitespace-nowrap text-sm text-gray-900 cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="sales-role"
                      value={o.value}
                      checked={role === o.value}
                      onChange={() => setRole(o.value)}
                      className="focus:ring-2 focus:ring-blue-500"
                    />
                    {o.label}
                  </label>
                ))}
                {/* モック確認用である旨は選択肢の後（営業の右隣）に置く。 */}
                <span className="whitespace-nowrap text-xs font-normal text-gray-500">
                  ※モック確認用
                </span>
              </div>
            </fieldset>
          </div>

          {/* 3行目: 事業場／部署／末端組織／作成者 */}
          <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
            {/* 事業場（本画面では常に非活性。販売店と同様、常時disabledのため onChange は no-op） */}
            <div className="flex items-center gap-2">
              <label htmlFor="search-office" className={SEARCH_LABEL_CLASS}>
                事業場
              </label>
              <div className="flex-1 min-w-0">
                <SingleCombobox
                  id="search-office"
                  options={OFFICE_OPTIONS}
                  value={office}
                  onChange={() => undefined}
                  disabled
                />
              </div>
            </div>

            {/* 部署（営業企画は選択可・営業は自部署を自動選択して非活性） */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="search-department-value"
                className={SEARCH_LABEL_CLASS}
              >
                部署
              </label>
              <div className="flex-1 min-w-0">
                <SingleCombobox
                  id="search-department-value"
                  options={DEPARTMENT_OPTIONS}
                  value={departmentValue}
                  onChange={handleDepartmentChange}
                  disabled={!departmentEnabled}
                />
              </div>
            </div>

            {/* 末端組織（名称・コード検索可能なシングルコンボボックス。全パターン活性） */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="search-terminal-org"
                className={SEARCH_LABEL_CLASS}
              >
                末端組織
              </label>
              <div className="flex-1 min-w-0">
                <SingleCombobox
                  id="search-terminal-org"
                  options={TERMINAL_ORG_OPTIONS}
                  value={terminalOrg}
                  onChange={handleTerminalOrgChange}
                  clearable
                />
              </div>
            </div>

            {/* 作成者（名称・コード検索可能なシングルコンボボックス。1名のみ選択） */}
            <div className="flex items-center gap-2">
              <label htmlFor="search-creator" className={SEARCH_LABEL_CLASS}>
                作成者
              </label>
              <div className="flex-1 min-w-0">
                <SingleCombobox
                  id="search-creator"
                  options={SALES_PERSON_OPTIONS}
                  value={creator}
                  onChange={setCreator}
                  clearable
                />
              </div>
            </div>

            {/* 空白セル（5列構成を維持） */}
            <div className="flex items-center gap-2"></div>
          </div>

          {/* 4行目: 販売店／一次店／三次店（最終行のため下区切り罫線なし。他行と同じ5列グリッド） */}
          <div className={SEARCH_GRID_CLASS}>
            {/* 販売店（③販売店のみ のときだけ通常コードから選択できる） */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="search-dealer-value"
                className={SEARCH_LABEL_CLASS}
              >
                販売店
              </label>
              <div className="flex-1 min-w-0">
                <SingleCombobox
                  id="search-dealer-value"
                  options={control.dealerOptions}
                  value={dealerValue}
                  onChange={setDealer}
                  disabled={!control.dealerEnabled}
                  clearable={control.dealerEnabled}
                />
              </div>
            </div>

            {/* 一次店（②商流のみ のときだけ通常コードかダミーから選択できる） */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="search-first-store-value"
                className={SEARCH_LABEL_CLASS}
              >
                一次店
              </label>
              <div className="flex-1 min-w-0">
                <SingleCombobox
                  id="search-first-store-value"
                  options={control.firstStoreOptions}
                  value={firstStoreValue}
                  onChange={setFirstStore}
                  disabled={!control.firstStoreEnabled}
                  clearable={control.firstStoreEnabled}
                />
              </div>
            </div>

            {/* 三次店（②商流のみ のときだけ通常コードかダミーから選択できる） */}
            <div className="flex items-center gap-2">
              <label
                htmlFor="search-third-store-value"
                className={SEARCH_LABEL_CLASS}
              >
                三次店
              </label>
              <div className="flex-1 min-w-0">
                <SingleCombobox
                  id="search-third-store-value"
                  options={control.thirdStoreOptions}
                  value={thirdStoreValue}
                  onChange={setThirdStore}
                  disabled={!control.thirdStoreEnabled}
                  clearable={control.thirdStoreEnabled}
                />
              </div>
            </div>

            {/* 空白セル */}
            <div className="flex items-center gap-2"></div>
            <div className="flex items-center gap-2"></div>
          </div>
        </div>
      </CollapsibleCard>

      {/* パターン変更の確認: 入力中データのリセットを確認 */}
      <ConfirmDialog
        open={pendingPattern !== null}
        title="パターン変更の確認"
        confirmLabel="変更"
        description="入力中のデータがリセットされます。本当によろしいですか？"
        onConfirm={() => {
          if (pendingPattern !== null) {
            setPattern(pendingPattern);
            // 紐づけ先が変わるため、ユーザーが選んだ販売店・一次店・三次店は破棄する。
            setDealer('');
            setFirstStore('');
            setThirdStore('');
          }
          setPendingPattern(null);
        }}
        onCancel={() => setPendingPattern(null)}
      />
    </>
  );
}
