// 商流販売店マスタ画面の型（型だけを置く）。
// 言葉の対応：商流販売店＝distributionRetailer、計画単位＝planUnit、枝番＝branchNumber、
// 取引制度区分＝tradeSystem、商品分類＝productClass、一次店＝primaryWholesaler、三次店＝tertiaryWholesaler

/** 年月の範囲（YYYY/MM。両端を含む） */
export interface MonthRange {
  startMonth: string;
  endMonth: string;
}

/** 取引制度区分（マージン率固定／NET入力／NET固定） */
export type TradeSystemCode = 'marginRateFixed' | 'netInput' | 'netFixed';

/**
 * 手売り／自販機の区分。DB に持たず、チャネルから判定する（チャネルと区分の対応はチャネルマスタの属性の想定。
 * 定義書の担当に確認中。モックではチャネルの候補に区分を持たせている）
 */
export type SalesType = 'direct' | 'vending';

/** 飲料事業区分（共通／アサヒ／カルピス） */
export type BeverageBusinessCode = 'common' | 'asahi' | 'calpis';

/** コードと名称の候補 */
export interface CodeName {
  code: string;
  name: string;
}

/** 商流販売店（一次店・三次店・販売店の組が業務キー。内部の ID は画面に出さない） */
export interface DistributionRetailer {
  id: string;
  retailerCode: string;
  /** 三次店 */
  tertiaryWholesalerCode: string;
  /** 一次店 */
  primaryWholesalerCode: string;
  /** 販売店チャネルコード（プライベートコード変換マスタのチャネルの写し。保存のたびに写す） */
  channelCode: string;
  /** 商流（商流マスタの商流。二次店で選ぶ）の直送店商流内部コード */
  tradeRouteCode: string;
  /**
   * 事業場・部署（採算組織の第 4・5 階層）。保存するのは末端組織（第 6 階層）だけで、
   * この 2 つは保存のときに末端組織から求めて入れ直す（型から消すかは統合で決める。修正仕様 B の S-1）
   */
  officeCode: string;
  departmentCode: string;
  terminalOrgCode: string;
  salesRepCode: string;
  /** 枝番コード（空＝枝番なし） */
  branchNumberCode: string;
  hasAdditionalBilling: boolean;
  isCenterFeeTarget: boolean;
  isKeyCustomer: boolean;
  beverageBusiness: BeverageBusinessCode;
  planStartMonth: string;
  planEndMonth: string;
  /** 計画・支払などで使われているか（使われていると削除できない。モックの印） */
  isInUse: boolean;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
}

/** 取引制度区分の期間（計画単位ごとに持つ） */
export interface TradeSystemPeriod extends MonthRange {
  tradeSystem: TradeSystemCode;
  /** 実販EDI実績・納価閾値（任意。空＝設定なし） */
  threshold: string;
}

/** 計画単位のキー（三次店企業は、販売店が「その他販売店」のときだけ入る。それ以外は空） */
export interface PlanUnitKey {
  retailerCode: string;
  tertiaryCompanyCode: string;
  departmentCode: string;
  branchNumberCode: string;
}

/** 計画単位（キーに 1 つ。構成する商流販売店が 0 件になったら論理削除する） */
export interface PlanUnit extends PlanUnitKey {
  /** 計画単位コード（システムが採番。取引制度区分の期間が変わっても同じ） */
  code: string;
  tradeSystemPeriods: TradeSystemPeriod[];
  /**
   * 論理削除（構成する商流販売店が 0 件になった。画面・候補・判定に出さない。取引制度区分の期間は過去の計画が参照するため残す。
   * 項目名は定義書の担当に依頼中）
   */
  isDeleted: boolean;
}

/** 枝番（コードはシステムが採番。名称は変えられる） */
export interface BranchNumber {
  code: string;
  name: string;
}

/** 商品分類コード → 担当の商流販売店の ID（1 つの計画単位の中で 1 件だけ） */
export type ProductClassOwners = Record<string, string>;

/** 計画単位コード → その計画単位の商品分類の担当 */
export type ProductClassOwnersByPlanUnit = Record<string, ProductClassOwners>;

/** 販売店コード → チャネルコード（プライベートコード変換マスタ。チャネルの正。販売店ごとに 1 つ） */
export type PrivateCodeChannels = Record<string, string>;

/** 画面が持つマスタの状態（商流販売店・計画単位・商品分類の担当・プライベートコード変換マスタのチャネル） */
export interface MasterState {
  retailers: DistributionRetailer[];
  planUnits: PlanUnit[];
  ownersByPlanUnit: ProductClassOwnersByPlanUnit;
  privateCodeChannels: PrivateCodeChannels;
}

/** 登録・編集ペインの入力値 */
export interface RetailerDraft {
  retailerCode: string;
  /** チャネル（手売り／自販機は入力させず、チャネルから判定して表示する） */
  channelCode: string;
  tertiaryWholesalerCode: string;
  primaryWholesalerCode: string;
  tradeRouteCode: string;
  /** 事業場・部署は絞り込みの入力（保存しない。計画単位の判定には部署を使う） */
  officeCode: string;
  departmentCode: string;
  terminalOrgCode: string;
  salesRepCode: string;
  branchNumberCode: string;
  hasAdditionalBilling: boolean;
  isCenterFeeTarget: boolean;
  isKeyCustomer: boolean;
  beverageBusiness: BeverageBusinessCode | '';
  planStartMonth: string;
  planEndMonth: string;
  /** 新しい計画単位になるときだけ選ぶ取引制度区分 */
  newTradeSystem: TradeSystemCode | '';
}

/** 登録か編集か */
export type RetailerPaneMode = 'create' | 'update';

/**
 * 取引制度区分の期間を計画単位の計画期間に合わせた変わり方。
 * extendEnd＝終わりが延びて延ばした／shortenEnd＝終わりが縮んで短くした／
 * extendStart＝始まりが早くなって前へ延ばした／shrinkStart＝始まりが遅くなって、まだ始まっていない期間を縮めた
 */
export type TradeSystemAlignmentChange =
  | 'extendEnd'
  | 'shortenEnd'
  | 'extendStart'
  | 'shrinkStart';

/** 計画期間に合わせて取引制度区分の期間を変えた計画単位（保存・削除したときに起きること） */
export interface TradeSystemAlignment {
  planUnitCode: string;
  before: TradeSystemPeriod[];
  after: TradeSystemPeriod[];
  changes: TradeSystemAlignmentChange[];
  /** 延ばした・足した期間の実販EDI実績・納価閾値（元の期間と同じ値。空は入れない） */
  extendedThresholds: string[];
}

/** 取引制度区分が未設定になる期間（保存したときに起きること） */
export interface UnsetTradeSystem {
  planUnitCode: string;
  ranges: MonthRange[];
}

/** 商流販売店を保存したときに起きること（ペインの下部に出す） */
export interface SaveImpact {
  /** 計画単位を持つか（手売り） */
  hasPlanUnit: boolean;
  /** 入る計画単位のコード（新しい計画単位は採番する予定のコード） */
  targetPlanUnitCode: string;
  isNewPlanUnit: boolean;
  /** 入る計画単位を構成する商流販売店の件数（保存の前。新しい計画単位は 0） */
  targetMemberCount: number;
  /** 入る計画単位がいま持っている取引制度区分（引き継ぐ値） */
  inheritedPeriods: TradeSystemPeriod[];
  /** 計画開始月・計画終了月の両方が入力済みか */
  isPlanPeriodEntered: boolean;
  /** 新しい計画単位に登録する取引制度区分の期間（計画期間が未入力のとき・期間が取れないときは null） */
  createdPeriodRange: MonthRange | null;
  /** 計画単位の移動か（編集で部署・枝番を変えた） */
  isMoved: boolean;
  /** 移動元の計画単位のコード（移動しないときは空） */
  sourcePlanUnitCode: string;
  /** 移動で外れる商品分類のコード */
  releasedProductClassCodes: string[];
  /** 移動元の計画単位で、担当が決まっていない状態になる商品分類のコード（移動元を論理削除するときは空） */
  sourceUnownedProductClassCodes: string[];
  /** 構成する商流販売店が 0 件になり、論理削除する移動元の計画単位のコード（無ければ空） */
  deletedPlanUnitCode: string;
  /** 入る計画単位・移動元の計画単位で、計画期間に合わせて取引制度区分の期間を変えたもの（延ばす・短くする・縮める） */
  alignments: TradeSystemAlignment[];
  unsetTradeSystems: UnsetTradeSystem[];
  /** チャネルを一緒に変える、同じ販売店のほかの商流販売店の件数（チャネルの列が変わるものだけ） */
  channelChangeCount: number;
  /** プライベートコード変換マスタのチャネルを変えるとき（編集）の、販売店と変更前・変更後（変えないときは null） */
  channelChange: { retailerCode: string; before: string; after: string } | null;
  /** プライベートコード変換マスタに無い販売店を登録するときの行（無ければ null） */
  newPrivateCodeEntry: { retailerCode: string; channelCode: string } | null;
  /**
   * 入る計画単位の営業担当（一覧の並び順〔販売店コード・三次店コード・一次店コードの昇順〕で最初の商流販売店の営業担当。
   * 新しい計画単位・自販機は空）
   */
  planUnitSalesRepCode: string;
  /** 営業担当をそろえる、同じ計画単位のほかの商流販売店（編集。無ければ null） */
  salesRepChange: {
    planUnitCode: string;
    count: number;
    salesRepCode: string;
  } | null;
}

/** 保存の計算結果（保存後の状態と、起きること） */
export interface SaveSimulation {
  nextState: MasterState;
  impact: SaveImpact;
}

/** 取引制度区分の設定ペインの入力行 */
export interface TradeSystemPeriodDraft {
  id: string;
  startMonth: string;
  endMonth: string;
  tradeSystem: TradeSystemCode | '';
  threshold: string;
  /** このペインで「期間を追加」した行か */
  isNew: boolean;
  /** 保存済みの適用開始月・適用終了月（「期間を追加」した行は空）。過去の期間の制限の判定に使う */
  savedStartMonth: string;
  savedEndMonth: string;
  /**
   * 保存済みの実販EDI実績・納価閾値（小数 2 桁の形。「期間を追加」した行は無し）。
   * 始まっている行の取引制度区分をマージン率固定以外にしてからマージン率固定に戻したときに、保存済みの値へ戻すのに使う
   */
  savedThreshold?: string;
}

/** 取引制度区分の設定ペインで、自動で直した適用終了月（足した行の開始の前月にした行） */
export interface PeriodAdjustment {
  rowId: string;
  startMonth: string;
  endMonth: string;
}

/** 検索条件（未選択＝条件なし。項目の中は OR、項目どうしは AND） */
export interface ListCriteria {
  /** 表示基準月（YYYY/MM） */
  baseMonth: string;
  /** 全期間表示（オフのときは、計画期間に表示基準月を含む行だけ） */
  isAllPeriods: boolean;
  retailerCodes: string[];
  tertiaryWholesalerCodes: string[];
  primaryWholesalerCodes: string[];
  channelCodes: string[];
  officeCodes: string[];
  departmentCodes: string[];
  salesRepCodes: string[];
  /** 取引制度区分（3 区分＋未設定） */
  tradeSystemKeys: string[];
}

/** 一覧の 1 行（表示する値をそのまま持つ） */
export interface ListRow {
  id: string;
  salesTypeLabel: string;
  channelCode: string;
  channelName: string;
  retailerCode: string;
  retailerName: string;
  tertiaryCompanyCode: string;
  tertiaryCompanyName: string;
  tertiaryWholesalerCode: string;
  tertiaryWholesalerName: string;
  primaryWholesalerCode: string;
  primaryWholesalerName: string;
  officeCode: string;
  officeName: string;
  departmentCode: string;
  departmentName: string;
  terminalOrgCode: string;
  terminalOrgName: string;
  salesRepCode: string;
  salesRepName: string;
  branchNumberName: string;
  /** 計画単位コード（自販機は空） */
  planUnitCode: string;
  /** 計画単位を構成する商流販売店の件数 */
  planUnitMemberCount: number;
  /** そのうち、いま一覧に表示されている件数 */
  planUnitShownCount: number;
  /** 取引制度区分の絞り込み用の値（区分のコード／unset／空＝対象外） */
  tradeSystemKey: string;
  tradeSystemLabel: string;
  /** 取引制度区分の全期間（マウスを重ねたときに出す） */
  tradeSystemHistory: string;
  additionalBillingLabel: string;
  centerFeeLabel: string;
  keyCustomerLabel: string;
  beverageBusinessLabel: string;
  planStartMonth: string;
  planEndMonth: string;
  /** 商品分類コード → 表示（〇／空／対象外） */
  productClassMarks: Record<string, string>;
  createdBy: string;
  createdAt: string;
  updatedBy: string;
  updatedAt: string;
  /** 表示基準月が計画期間の外か */
  isOutOfPeriod: boolean;
}

/** 計画単位ビューのグリッドの 1 行 */
export interface PlanUnitMemberRow {
  id: string;
  tertiaryWholesalerCode: string;
  tertiaryWholesalerName: string;
  primaryWholesalerCode: string;
  primaryWholesalerName: string;
  salesRepName: string;
  planStartMonth: string;
  planEndMonth: string;
  additionalBillingLabel: string;
  isOutOfPeriod: boolean;
}

/** 商品分類の付け替え 1 件（保存の確認に出す） */
export interface ProductClassChange {
  productClassCode: string;
  /** 外れる側の商流販売店の ID（担当なしだったときは空） */
  fromRetailerId: string;
  /** 付く側の商流販売店の ID（担当なしになるときは空） */
  toRetailerId: string;
}

/** 月別バーの 1 か月 */
export interface MonthBarCell {
  month: string;
  /** 区分のコード／unset（未設定）／outside（計画期間の外） */
  state: TradeSystemCode | 'unset' | 'outside';
  /** その月に計画期間内の商流販売店の数 */
  activeCount: number;
  isBaseMonth: boolean;
}
