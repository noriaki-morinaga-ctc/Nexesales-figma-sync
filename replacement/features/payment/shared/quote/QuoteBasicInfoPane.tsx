import { Download } from 'lucide-react';
import { useState } from 'react';

// 支払詳細(見積)・(見積入力)共通の基本情報エリア（→ 02 §12.2）
import { CollapsibleCard } from '@/components/ui/collapsible-card';
import { SingleCombobox } from '@/components/ui/single-combobox';
import { MonthYearPicker } from '@/components/ui/month-year-picker';
import type {
  QuoteBasicInfo,
  QuoteStoreOptions,
} from '@/utils/payment/quote/quoteBasicInfo';

import {
  BASIC_INFO_BODY_CLASS,
  BASIC_INFO_WIDE_CELL_CLASS,
  BUTTON_BASE,
  BUTTON_STYLES,
  DISPLAY_VALUE_CLASS,
  FORM_ROW_DIVIDER_CLASS,
  SEARCH_GRID_CLASS,
  SEARCH_LABEL_CLASS,
} from '@/styles/commonStyles';
interface SearchPaneProps {
  onExport: () => void;
  // 基本情報の初期値（支払一覧の引用ペインで入力された値を既定値で補完したもの。画面が渡す）
  basicInfo: QuoteBasicInfo;
  // 販売店・一次店・三次店の選択肢（画面がマスタから取得して渡す）
  storeOptions: QuoteStoreOptions;
  // 販売店・一次店・三次店を選べるコンボにする（支払詳細(見積)）。
  // 省略時は引用ペインで選択済みの内容を文字で表示する（支払詳細(見積入力)）
  storesEditable?: boolean;
}

export function QuoteBasicInfoPane({
  onExport,
  basicInfo,
  storeOptions,
  storesEditable = false,
}: SearchPaneProps) {
  const [isOpen, setIsOpen] = useState(true);
  // 引用ペインの入力値をプリフィル初期値に使う。
  const resolved = basicInfo;
  // 販売計画書Noの選択State（先頭を初期選択）
  const [planNoValue, setPlanNoValue] = useState('0');

  // 販売計画書Noのリスト
  const planNoList = [
    'D2420TK08',
    'D2420TK09',
    'D2420TK10',
    'D2421TK01',
    'D2421TK02',
  ];
  // 対象年月（カレンダー入力・YYYY/MM 形式）
  const [targetMonth, setTargetMonth] = useState(resolved.targetMonth);

  // 販売店／一次店／三次店（storesEditable のとき：名称・コード検索可能なシングルコンボボックス）。
  // 選択肢は画面から受け取る（storeOptions）。
  const [dealer, setDealer] = useState(resolved.dealer);
  const [firstStore, setFirstStore] = useState(resolved.firstStore);
  const [thirdStore, setThirdStore] = useState(resolved.thirdStore);
  // 販売店・一次店の項目の箱。文字で表示するときだけ2列分に広げる（選べるコンボは1列分のまま → 05）
  const storeWideClass = storesEditable ? '' : BASIC_INFO_WIDE_CELL_CLASS;

  // 販売店／一次店／三次店は引用ペインで選択済みの内容を「コード:名前」でテキスト表示する（編集不可）。
  // 選択肢（storeOptions）から value に対応する code・名称を引く。
  const findStoreLabel = (
    options: { value: string; label: string; code?: string }[],
    value: string
  ) => {
    const found = options.find((o) => o.value === value);
    if (!found) return value;
    return found.code ? `${found.code}:${found.label}` : found.label;
  };
  const dealerLabel = findStoreLabel(storeOptions.dealer, resolved.dealer);
  const firstStoreLabel = findStoreLabel(
    storeOptions.first,
    resolved.firstStore
  );
  const thirdStoreLabel = findStoreLabel(
    storeOptions.third,
    resolved.thirdStore
  );

  return (
    <CollapsibleCard
      title="基本情報"
      open={isOpen}
      onOpenChange={setIsOpen}
      headerActions={
        <>
          <button
            className={`${BUTTON_STYLES.outline} ${BUTTON_BASE} flex items-center gap-2 px-3 py-1 whitespace-nowrap text-sm`}
            aria-label="エクスポート"
            onClick={onExport}
          >
            <Download className="h-4 w-4" />
            エクスポート
          </button>
        </>
      }
    >
      <div className={BASIC_INFO_BODY_CLASS}>
        {/* 1行目: 5列グリッド */}
        <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
          {/* 販売計画書 No. */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>販売計画書 No.</label>
            <div className="w-40">
              <SingleCombobox
                options={planNoList.map((no, index) => ({
                  value: String(index),
                  label: no,
                }))}
                value={planNoValue}
                onChange={setPlanNoValue}
                filterOnType
              />
            </div>
          </div>

          {/* 対象年月 */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>対象年月</label>
            <MonthYearPicker
              value={targetMonth}
              onChange={setTargetMonth}
              clearable={storesEditable}
            />
          </div>

          {/* 空白セル（4列目・計上年月は支払明細情報へ移動） */}
          <div className="flex items-center gap-2"></div>
        </div>

        {/* 2行目: 事業場 / 部署 / 営業担当者。
            組織名・担当者名は長いため、空いている4・5列目を使って部署・営業担当者を2列分にし、折り返しを減らす（→ 05） */}
        <div className={`${SEARCH_GRID_CLASS} ${FORM_ROW_DIVIDER_CLASS}`}>
          {/* 事業場 */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>事業場</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
              10000623:首都圏本部
            </div>
          </div>

          {/* 部署 */}
          <div
            className={`flex items-center gap-2 ${BASIC_INFO_WIDE_CELL_CLASS}`}
          >
            <label className={SEARCH_LABEL_CLASS}>部署</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
              10002990:首都圏営業第二部
            </div>
          </div>

          {/* 営業担当者 */}
          <div
            className={`flex items-center gap-2 ${BASIC_INFO_WIDE_CELL_CLASS}`}
          >
            <label className={SEARCH_LABEL_CLASS}>営業担当者</label>
            <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
              5172733:アサヒ　太郎
            </div>
          </div>
        </div>

        {/* 3行目: 販売店 / 一次店 / 三次店（最終行のため下区切り罫線なし）。
            文字で表示するとき（見積入力）は店名が長いため、空いている4・5列目を使って販売店・一次店を2列分にする（→ 05）。
            選べるコンボ（見積）は入力欄の幅を変えないよう1列分のまま */}
        <div className={SEARCH_GRID_CLASS}>
          {/* 販売店（見積入力＝引用ペインで選択済みの内容を文字で表示／見積＝選べるコンボ） */}
          <div className={`flex items-center gap-2 ${storeWideClass}`}>
            <label className={SEARCH_LABEL_CLASS}>販売店</label>
            {storesEditable ? (
              <div className="w-[calc((100%-6.125rem)*0.8)]">
                <SingleCombobox
                  options={storeOptions.dealer}
                  value={dealer}
                  onChange={setDealer}
                  ariaLabel="販売店"
                  placeholder="販売店を選択／検索"
                  clearable
                />
              </div>
            ) : (
              <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
                {dealerLabel}
              </div>
            )}
          </div>

          {/* 一次店（見積入力＝引用ペインで選択済みの内容を文字で表示／見積＝選べるコンボ） */}
          <div className={`flex items-center gap-2 ${storeWideClass}`}>
            <label className={SEARCH_LABEL_CLASS}>一次店</label>
            {storesEditable ? (
              <div className="w-[calc((100%-6.125rem)*0.8)]">
                <SingleCombobox
                  options={storeOptions.first}
                  value={firstStore}
                  onChange={setFirstStore}
                  ariaLabel="一次店"
                  placeholder="一次店を選択／検索"
                  clearable
                />
              </div>
            ) : (
              <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
                {firstStoreLabel}
              </div>
            )}
          </div>

          {/* 三次店（見積入力＝引用ペインで選択済みの内容を文字で表示／見積＝選べるコンボ） */}
          <div className="flex items-center gap-2">
            <label className={SEARCH_LABEL_CLASS}>三次店</label>
            {storesEditable ? (
              <div className="w-[calc((100%-6.125rem)*0.8)]">
                <SingleCombobox
                  options={storeOptions.third}
                  value={thirdStore}
                  onChange={setThirdStore}
                  ariaLabel="三次店"
                  placeholder="三次店を選択／検索"
                  clearable
                />
              </div>
            ) : (
              <div className={`flex-1 ${DISPLAY_VALUE_CLASS}`}>
                {thirdStoreLabel}
              </div>
            )}
          </div>
        </div>
      </div>
    </CollapsibleCard>
  );
}
