// 商流販売店関連マスタ画面の表示用の組み立てと入力チェック（React に依存しない）。
// ・一覧の行（表示基準月の時点の取引制度区分・商品分類・計画単位の件数）と検索条件での絞り込み
// ・計画単位ビューの行・月別バー
// ・登録・編集ペインの入力チェック、枝番の採番とチェック
// ほかの置き場所：アップロード用シートは utilsUploadSheet.ts、登録・編集ペインの入力値と連動は utilsRetailerDraft.ts、
// 起きることと確認の文は utilsImpactLines.ts、取引制度区分の期間の並びの表示は utilsTradeSystemPeriods.ts

import { masterMessage } from '@/utils/common/masterMessages';
import type {
  BranchNumber,
  DistributionRetailer,
  ListCriteria,
  ListRow,
  MasterState,
  MonthBarCell,
  MonthRange,
  PlanUnit,
  PlanUnitMemberRow,
  RetailerDraft,
  RetailerPaneMode,
  TradeSystemPeriod,
} from './distributionRetailer.types';
import {
  ADDITIONAL_BILLING_LABEL,
  BEVERAGE_BUSINESS_OPTIONS,
  BRANCH_NUMBER_CODE_DIGITS,
  BRANCH_NUMBER_NAME_MAX_LENGTH,
  CENTER_FEE_LABEL,
  ENTITY_LABEL,
  KEY_CUSTOMER_LABEL,
  MARK_ON,
  MONTH_BAR_LENGTH,
  NOT_APPLICABLE_LABEL,
  OPERATION_MONTH,
  PRODUCT_CLASS_OPTIONS,
  SALES_TYPE_LABEL,
  TRADE_ROUTE_FIELD_LABEL,
  TRADE_SYSTEM_UNSET_KEY,
  TRADE_SYSTEM_UNSET_LABEL,
  tradeSystemName,
} from './constants';
import {
  CHANNEL_OPTIONS,
  DEPARTMENT_OPTIONS,
  OFFICE_OPTIONS,
  PRIMARY_WHOLESALER_OPTIONS,
  RETAILER_OPTIONS,
  SALES_REP_OPTIONS,
  TERMINAL_ORG_OPTIONS,
  TERTIARY_COMPANY_OPTIONS,
  TERTIARY_WHOLESALER_OPTIONS,
  departmentCodeOfTerminalOrg,
  isOperatorRetailer,
  nameOf,
  officeCodeOfTerminalOrg,
  tradeRouteCandidates,
} from './masterOptions';
import { addMonths, isMonthInRange, monthsFrom } from './utilsMonthRanges';
import {
  isPlanStartEditable,
  isVendingDraft,
  planStartLockedMessage,
  planUnitSalesRepError,
  privateCodeChannelOf,
} from './utilsRetailerDraft';
import {
  isVendingChannel,
  membersOfPlanUnit,
  planPeriodOf,
  planUnitKeyOf,
  planUnitOfRetailer,
  salesTypeOf,
  tradeSystemPeriodAt,
} from './utilsPlanUnit';
import { tradeSystemHistoryLines } from './utilsTradeSystemPeriods';

/** 削除の確認などに出す業務キー（一次店・三次店・販売店の名称） */
export const retailerKeyLabel = (
  retailer: Pick<
    DistributionRetailer,
    'retailerCode' | 'tertiaryWholesalerCode' | 'primaryWholesalerCode'
  >
): string =>
  [
    nameOf(PRIMARY_WHOLESALER_OPTIONS, retailer.primaryWholesalerCode),
    nameOf(TERTIARY_WHOLESALER_OPTIONS, retailer.tertiaryWholesalerCode),
    nameOf(RETAILER_OPTIONS, retailer.retailerCode),
  ]
    .filter((name) => name !== '')
    .join('／');

/** 計画単位の中で商流販売店を見分ける表示（三次店・一次店の名称） */
export const memberLabel = (
  retailer: Pick<
    DistributionRetailer,
    'tertiaryWholesalerCode' | 'primaryWholesalerCode'
  >
): string =>
  `${nameOf(TERTIARY_WHOLESALER_OPTIONS, retailer.tertiaryWholesalerCode)}・${nameOf(PRIMARY_WHOLESALER_OPTIONS, retailer.primaryWholesalerCode)}`;

/** 枝番の名称（枝番なし・見つからないときは空） */
export const branchNumberNameOf = (
  branchNumbers: BranchNumber[],
  code: string
): string => branchNumbers.find((b) => b.code === code)?.name ?? '';

// 検索条件の 1 項目：未選択は条件なし、選択があればいずれかに一致
const matchesAny = (selected: string[], value: string): boolean =>
  selected.length === 0 || selected.includes(value);

/** 一覧の行が検索条件に合うか（項目の中は OR、項目どうしは AND） */
export const matchesCriteria = (
  row: ListRow,
  criteria: ListCriteria
): boolean =>
  // 全期間表示がオフのときは、計画期間に表示基準月を含む行だけ
  (criteria.isAllPeriods || !row.isOutOfPeriod) &&
  matchesAny(criteria.retailerCodes, row.retailerCode) &&
  matchesAny(criteria.tertiaryWholesalerCodes, row.tertiaryWholesalerCode) &&
  matchesAny(criteria.primaryWholesalerCodes, row.primaryWholesalerCode) &&
  matchesAny(criteria.channelCodes, row.channelCode) &&
  matchesAny(criteria.officeCodes, row.officeCode) &&
  matchesAny(criteria.departmentCodes, row.departmentCode) &&
  matchesAny(criteria.salesRepCodes, row.salesRepCode) &&
  matchesAny(criteria.tradeSystemKeys, row.tradeSystemKey);

/** 一覧の初期の並び順のキー（販売店コード → 三次店コード → 一次店コード。いずれも昇順） */
const LIST_ORDER_KEYS = [
  'retailerCode',
  'tertiaryWholesalerCode',
  'primaryWholesalerCode',
] as const;

type ListOrderSource = Pick<ListRow, (typeof LIST_ORDER_KEYS)[number]>;

/**
 * 一覧の行を初期の並び順（販売店コード → 三次店コード → 一次店コードの昇順）に並べる。
 * 同じ値のときは元の順を保つ。
 * 本番ではデータの取得（SQL の ORDER BY 販売店コード, 三次店コード, 一次店コード）で並べる所。
 * モックでは一覧の行を組み立てるここで並べ、AG Grid の初期ソート（列定義の sort）は使わない
 */
export const sortListRows = <T extends ListOrderSource>(rows: T[]): T[] =>
  [...rows].sort((a, b) => {
    for (const key of LIST_ORDER_KEYS) {
      if (a[key] < b[key]) return -1;
      if (a[key] > b[key]) return 1;
    }
    return 0;
  });

/**
 * 一覧の行（表示基準月の時点の値で作り、検索条件で絞る。計画単位の表示中の件数も入れる）。
 * 行は初期の並び順に並べて返す（本番では SQL の ORDER BY で並べる所。sortListRows を参照）
 */
export const buildListRows = (
  state: MasterState,
  branchNumbers: BranchNumber[],
  criteria: ListCriteria
): ListRow[] => {
  const memberCounts = new Map<string, number>();
  const unitByRetailerId = new Map<string, PlanUnit>();
  state.retailers.forEach((retailer) => {
    const unit = planUnitOfRetailer(state.planUnits, retailer);
    if (!unit) return;
    unitByRetailerId.set(retailer.id, unit);
    memberCounts.set(unit.code, (memberCounts.get(unit.code) ?? 0) + 1);
  });

  const rows = state.retailers
    .map((retailer): ListRow => {
      const unit = unitByRetailerId.get(retailer.id);
      const key = planUnitKeyOf(retailer);
      const period = unit
        ? tradeSystemPeriodAt(unit.tradeSystemPeriods, criteria.baseMonth)
        : undefined;
      const owners = unit ? (state.ownersByPlanUnit[unit.code] ?? {}) : {};
      const tertiaryCompanyCode = key?.tertiaryCompanyCode ?? '';
      // 事業場・部署は末端組織から採算組織マスタの階層をたどって出す（保存するのは末端組織だけ。決定 Q-12。
      // 組織マスタに無いときは保存済みの値。検索の事業場・部署の絞り込みとアップロード用シートもこの値を使う）
      const officeCode =
        officeCodeOfTerminalOrg(retailer.terminalOrgCode) ||
        retailer.officeCode;
      const departmentCode =
        departmentCodeOfTerminalOrg(retailer.terminalOrgCode) ||
        retailer.departmentCode;
      return {
        id: retailer.id,
        salesTypeLabel: SALES_TYPE_LABEL[salesTypeOf(retailer.channelCode)],
        channelCode: retailer.channelCode,
        channelName: nameOf(CHANNEL_OPTIONS, retailer.channelCode),
        retailerCode: retailer.retailerCode,
        retailerName: nameOf(RETAILER_OPTIONS, retailer.retailerCode),
        // 三次店企業は、販売店が「その他販売店」のときだけ表示する
        tertiaryCompanyCode,
        tertiaryCompanyName: nameOf(
          TERTIARY_COMPANY_OPTIONS,
          tertiaryCompanyCode
        ),
        tertiaryWholesalerCode: retailer.tertiaryWholesalerCode,
        tertiaryWholesalerName: nameOf(
          TERTIARY_WHOLESALER_OPTIONS,
          retailer.tertiaryWholesalerCode
        ),
        primaryWholesalerCode: retailer.primaryWholesalerCode,
        primaryWholesalerName: nameOf(
          PRIMARY_WHOLESALER_OPTIONS,
          retailer.primaryWholesalerCode
        ),
        officeCode,
        officeName: nameOf(OFFICE_OPTIONS, officeCode),
        departmentCode,
        departmentName: nameOf(DEPARTMENT_OPTIONS, departmentCode),
        terminalOrgCode: retailer.terminalOrgCode,
        terminalOrgName: nameOf(TERMINAL_ORG_OPTIONS, retailer.terminalOrgCode),
        salesRepCode: retailer.salesRepCode,
        salesRepName: nameOf(SALES_REP_OPTIONS, retailer.salesRepCode),
        branchNumberName: branchNumberNameOf(
          branchNumbers,
          retailer.branchNumberCode
        ),
        planUnitCode: unit?.code ?? '',
        planUnitMemberCount: unit ? (memberCounts.get(unit.code) ?? 0) : 0,
        planUnitShownCount: 0,
        tradeSystemKey: unit
          ? (period?.tradeSystem ?? TRADE_SYSTEM_UNSET_KEY)
          : '',
        tradeSystemLabel: unit
          ? period
            ? tradeSystemName(period.tradeSystem)
            : TRADE_SYSTEM_UNSET_LABEL
          : NOT_APPLICABLE_LABEL,
        tradeSystemHistory: unit
          ? tradeSystemHistoryLines(unit.tradeSystemPeriods).join('\n') ||
            TRADE_SYSTEM_UNSET_LABEL
          : NOT_APPLICABLE_LABEL,
        additionalBillingLabel: retailer.hasAdditionalBilling
          ? ADDITIONAL_BILLING_LABEL.on
          : ADDITIONAL_BILLING_LABEL.off,
        centerFeeLabel: retailer.isCenterFeeTarget
          ? CENTER_FEE_LABEL.on
          : CENTER_FEE_LABEL.off,
        keyCustomerLabel: retailer.isKeyCustomer
          ? KEY_CUSTOMER_LABEL.on
          : KEY_CUSTOMER_LABEL.off,
        beverageBusinessLabel:
          BEVERAGE_BUSINESS_OPTIONS.find(
            (o) => o.code === retailer.beverageBusiness
          )?.name ?? '',
        planStartMonth: retailer.planStartMonth,
        planEndMonth: retailer.planEndMonth,
        productClassMarks: Object.fromEntries(
          PRODUCT_CLASS_OPTIONS.map((option) => [
            option.code,
            unit
              ? owners[option.code] === retailer.id
                ? MARK_ON
                : ''
              : NOT_APPLICABLE_LABEL,
          ])
        ),
        createdBy: retailer.createdBy,
        createdAt: retailer.createdAt,
        updatedBy: retailer.updatedBy,
        updatedAt: retailer.updatedAt,
        isOutOfPeriod:
          criteria.baseMonth !== '' &&
          !isMonthInRange(criteria.baseMonth, planPeriodOf(retailer)),
      };
    })
    .filter((row) => matchesCriteria(row, criteria));

  const shownCounts = new Map<string, number>();
  rows.forEach((row) => {
    if (row.planUnitCode)
      shownCounts.set(
        row.planUnitCode,
        (shownCounts.get(row.planUnitCode) ?? 0) + 1
      );
  });
  return sortListRows(
    rows.map((row) => ({
      ...row,
      planUnitShownCount: shownCounts.get(row.planUnitCode) ?? 0,
    }))
  );
};

/** 計画単位コードのセルに添える件数（例：3件。一部しか表示されていないときは 2/3件） */
export const planUnitCountLabel = (
  row: Pick<ListRow, 'planUnitMemberCount' | 'planUnitShownCount'>
): string =>
  row.planUnitShownCount < row.planUnitMemberCount
    ? `${row.planUnitShownCount}/${row.planUnitMemberCount}件`
    : `${row.planUnitMemberCount}件`;

/** 計画単位ビューのグリッドの行（全期間表示がオフのときは、計画期間に表示基準月を含む行だけ） */
export const buildPlanUnitMemberRows = (
  members: DistributionRetailer[],
  baseMonth: string,
  isAllPeriods: boolean
): PlanUnitMemberRow[] =>
  members
    .map((member) => ({
      id: member.id,
      tertiaryWholesalerCode: member.tertiaryWholesalerCode,
      tertiaryWholesalerName: nameOf(
        TERTIARY_WHOLESALER_OPTIONS,
        member.tertiaryWholesalerCode
      ),
      primaryWholesalerCode: member.primaryWholesalerCode,
      primaryWholesalerName: nameOf(
        PRIMARY_WHOLESALER_OPTIONS,
        member.primaryWholesalerCode
      ),
      salesRepName: nameOf(SALES_REP_OPTIONS, member.salesRepCode),
      planStartMonth: member.planStartMonth,
      planEndMonth: member.planEndMonth,
      additionalBillingLabel: member.hasAdditionalBilling
        ? ADDITIONAL_BILLING_LABEL.on
        : ADDITIONAL_BILLING_LABEL.off,
      isOutOfPeriod:
        baseMonth !== '' && !isMonthInRange(baseMonth, planPeriodOf(member)),
    }))
    .filter((row) => isAllPeriods || !row.isOutOfPeriod);

/** 月別バーの月（開始月から 24 か月。計画期間の外・未設定・区分と、その月に計画期間内の件数） */
export const buildMonthBarCells = (
  windowStartMonth: string,
  unitRange: MonthRange | null,
  periods: TradeSystemPeriod[],
  members: DistributionRetailer[],
  baseMonth: string
): MonthBarCell[] =>
  monthsFrom(windowStartMonth, MONTH_BAR_LENGTH).map((month) => {
    const isOutside = !unitRange || !isMonthInRange(month, unitRange);
    const period = tradeSystemPeriodAt(periods, month);
    return {
      month,
      state: isOutside
        ? 'outside'
        : (period?.tradeSystem ?? TRADE_SYSTEM_UNSET_KEY),
      activeCount: members.filter((member) =>
        isMonthInRange(month, planPeriodOf(member))
      ).length,
      isBaseMonth: month === baseMonth,
    };
  });

/**
 * 登録・編集ペインの入力チェック。エラーの文を返す（無ければ空）。
 * isTradeSystemRequired：新しい計画単位になり、取引制度区分の選択が要るとき true
 */
export const validateRetailerDraft = (
  state: MasterState,
  mode: RetailerPaneMode,
  draft: RetailerDraft,
  original: DistributionRetailer | undefined,
  isTradeSystemRequired: boolean
): string[] => {
  const errors: string[] = [];
  const isVending = isVendingDraft(draft);
  const required = (value: string, label: string) => {
    if (!value) errors.push(masterMessage('MSG-E-015', label));
  };

  required(draft.retailerCode, '販売店');
  required(draft.channelCode, 'チャネル');
  required(draft.tertiaryWholesalerCode, '三次店');
  required(draft.primaryWholesalerCode, '一次店');
  const routes = tradeRouteCandidates(
    draft.primaryWholesalerCode,
    draft.tertiaryWholesalerCode
  );
  if (mode === 'create' && routes.length >= 2)
    required(draft.tradeRouteCode, TRADE_ROUTE_FIELD_LABEL);
  required(draft.officeCode, '事業場');
  required(draft.departmentCode, '部署');
  required(draft.terminalOrgCode, '末端組織');
  required(draft.salesRepCode, '営業担当');
  required(draft.beverageBusiness, '飲料事業区分');
  required(draft.planStartMonth, '計画開始月');
  required(draft.planEndMonth, '計画終了月');

  // チャネルの 手売り／自販機 の区分と、販売店の種別が合うこと（画面ではチャネルの候補を販売店の種別で絞るため起きない）
  if (
    draft.retailerCode &&
    draft.channelCode &&
    isOperatorRetailer(draft.retailerCode) !== isVending
  )
    errors.push(
      `チャネル「${nameOf(CHANNEL_OPTIONS, draft.channelCode)}」は、販売店の種別に合うチャネルではありません。`
    );

  if (mode === 'create') {
    // 同じ 一次店・三次店・販売店 の商流販売店は登録できない
    const isDuplicate =
      draft.retailerCode !== '' &&
      draft.tertiaryWholesalerCode !== '' &&
      draft.primaryWholesalerCode !== '' &&
      state.retailers.some(
        (r) =>
          r.retailerCode === draft.retailerCode &&
          r.tertiaryWholesalerCode === draft.tertiaryWholesalerCode &&
          r.primaryWholesalerCode === draft.primaryWholesalerCode
      );
    if (isDuplicate)
      errors.push(
        masterMessage(
          'MSG-E-012',
          '一次店・三次店・販売店',
          ENTITY_LABEL,
          '登録'
        )
      );
    // プライベートコード変換マスタにある販売店は、変換マスタのチャネルで登録する（画面ではチャネルを入力不可にするため起きない）
    const privateChannelCode = privateCodeChannelOf(state, draft.retailerCode);
    if (
      draft.channelCode &&
      privateChannelCode &&
      privateChannelCode !== draft.channelCode
    )
      errors.push(
        'チャネルがプライベートコード変換マスタの値と違うため、登録できません。'
      );
    // 既存の計画単位に入るときは、営業担当をその計画単位の営業担当にそろえる（7.バリデーション定義 E32）
    const salesRepError = planUnitSalesRepError(state, draft);
    if (salesRepError) errors.push(salesRepError);
    // 自販機（オペレータ）は一次店・三次店で一意
    const isVendingDuplicate =
      isVending &&
      !isDuplicate &&
      draft.tertiaryWholesalerCode !== '' &&
      draft.primaryWholesalerCode !== '' &&
      state.retailers.some(
        (r) =>
          isVendingChannel(r.channelCode) &&
          r.tertiaryWholesalerCode === draft.tertiaryWholesalerCode &&
          r.primaryWholesalerCode === draft.primaryWholesalerCode
      );
    if (isVendingDuplicate)
      errors.push(
        masterMessage(
          'MSG-E-012',
          '一次店・三次店',
          `自販機の${ENTITY_LABEL}`,
          '登録'
        )
      );
  }

  // 計画開始月は操作時点の年月以降（登録のとき。編集は、未来開始の商流販売店の計画開始月を変えたとき）
  const isPlanStartChanged =
    mode === 'update' &&
    original !== undefined &&
    draft.planStartMonth !== original.planStartMonth;
  if (
    (mode === 'create' || isPlanStartChanged) &&
    draft.planStartMonth &&
    draft.planStartMonth < OPERATION_MONTH
  )
    errors.push(
      masterMessage(
        'MSG-E-013',
        '計画開始月',
        `操作時点の年月（${OPERATION_MONTH}）`
      )
    );
  // 編集で計画開始月を変えられるのは、保存済みの計画開始月が操作時点の年月より後の商流販売店だけ（画面では非活性のため起きない）
  if (isPlanStartChanged && !isPlanStartEditable(original))
    errors.push(planStartLockedMessage('計画開始月を変更'));

  if (draft.planStartMonth && draft.planEndMonth) {
    if (draft.planEndMonth < draft.planStartMonth) {
      errors.push(masterMessage('MSG-E-013', '計画終了月', '計画開始月'));
    } else if (
      mode === 'update' &&
      original !== undefined &&
      draft.planEndMonth !== original.planEndMonth
    ) {
      // 編集で計画終了月を変えるときは前月以降（当月の 2 か月前以前は不可）
      const previousMonth = addMonths(OPERATION_MONTH, -1);
      if (draft.planEndMonth < previousMonth)
        errors.push(
          masterMessage('MSG-E-013', '計画終了月', `前月（${previousMonth}）`)
        );
    }
  }

  // 新しい計画単位になるときは取引制度区分が必須
  if (isTradeSystemRequired && !draft.newTradeSystem)
    errors.push(masterMessage('MSG-E-015', '取引制度区分'));

  return errors;
};

// 枝番の名称の初期値に使う記号（①〜㊿）
const CIRCLED_NUMBERS =
  '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳㉑㉒㉓㉔㉕㉖㉗㉘㉙㉚㉛㉜㉝㉞㉟㊱㊲㊳㊴㊵㊶㊷㊸㊹㊺㊻㊼㊽㊾㊿';

/** 次に採番する枝番コード（3 桁の連番。001〜999） */
export const nextBranchNumberCode = (branchNumbers: BranchNumber[]): string => {
  const max = branchNumbers.reduce((current, branch) => {
    const n = Number(branch.code);
    return Number.isFinite(n) && n > current ? n : current;
  }, 0);
  return String(max + 1).padStart(BRANCH_NUMBER_CODE_DIGITS, '0');
};

/** 「枝番を追加」の名称の初期値（まだ使っていない次の記号。⑪ など。㊿ まですべて使っているときは空） */
export const nextBranchNumberName = (branchNumbers: BranchNumber[]): string =>
  [...CIRCLED_NUMBERS].find(
    (symbol) => !branchNumbers.some((b) => b.name === symbol)
  ) ?? '';

/** 枝番の名称のチェック（必須・重複不可・全角 20 文字まで）。エラーの文を返す（無ければ空） */
export const validateBranchNumberName = (
  name: string,
  branchNumbers: BranchNumber[],
  selfCode: string
): string => {
  const trimmed = name.trim();
  if (!trimmed) return masterMessage('MSG-E-015', '枝番');
  if ([...trimmed].length > BRANCH_NUMBER_NAME_MAX_LENGTH)
    return `枝番は全角${BRANCH_NUMBER_NAME_MAX_LENGTH}文字以内で入力してください。`;
  if (branchNumbers.some((b) => b.code !== selfCode && b.name === trimmed))
    return masterMessage(
      'MSG-E-012',
      '名称',
      '枝番',
      selfCode ? '更新' : '登録'
    );
  return '';
};

/** 枝番を使っている商流販売店の件数 */
export const branchNumberUseCount = (
  retailers: DistributionRetailer[],
  branchNumberCode: string
): number =>
  retailers.filter((r) => r.branchNumberCode === branchNumberCode).length;

/** 計画単位を構成する商流販売店のうち、表示基準月の時点で計画期間内の件数 */
export const activeMemberCount = (
  retailers: DistributionRetailer[],
  planUnit: PlanUnit,
  baseMonth: string
): number =>
  membersOfPlanUnit(retailers, planUnit).filter((member) =>
    isMonthInRange(baseMonth, planPeriodOf(member))
  ).length;
