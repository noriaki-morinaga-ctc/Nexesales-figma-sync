// ロケ契約（償却）一覧の検索条件（初期値・組織の連動・クリア）。
// 詳細画面から戻ったときは前回の条件で開く（ui/use-list-search。UI/UX分科会 第4回 決定9。UX-271）
import {
  useOrgCascadeSearch,
  orgCascadeStateOf,
} from '@/components/ui/use-org-cascade-search';
import { listSearchFieldOf } from '@/components/ui/use-list-search';
import type { OrgCascadeConfig } from '@/utils/common/orgCascade';
import type { OrgLevel } from '@/types/organization';

// 検索条件の初期値（クリアボタンで戻す値）
const INITIAL_ACCRUAL_DATE_START = '2026/01/01';
const INITIAL_ACCRUAL_DATE_END = '2026/12/31';
const INITIAL_AMORT_PERIOD_START = '2026/01/01';
const INITIAL_AMORT_PERIOD_END = '2027/12/31';
// 選択項目の未選択（''）＝条件なし（「指定なし」）。「全て」の選択肢は持たない（→ 02 §9）
const INITIAL_CONTRACT_STATUS = '';
const INITIAL_STATUS = '';
// 事業場・部署・営業担当者（ログインユーザーの所属・本人）
const INITIAL_ORG: Partial<Record<OrgLevel, string[]>> = {
  office: ['hokkaido'],
  department: ['hokkaido-sales-1'],
  salesRep: ['yamada-taro'],
};
// 申請事業場・申請部署・申請者（申請時に確定する組織情報。選択肢は事業場等と共用）
const INITIAL_APPLICANT_ORG: Partial<Record<OrgLevel, string[]>> = {
  office: ['hokkaido'],
  department: ['hokkaido-sales-1'],
  salesRep: ['yamada-taro'],
};
// 販売店・三次店・一次店も契約状況・解約ステータスと同じく未選択（「指定なし」）を初期値にする。
const INITIAL_RETAILER = '';
const INITIAL_TERTIARY_STORE = '';
const INITIAL_PRIMARY_STORE = '';
// 摘要1（社内用）はキーワード入力のため空文字が初期値。
const INITIAL_NOTE1 = '';

// 事業場・部署・営業担当者／申請事業場・申請部署・申請者は複数選択で、
// それぞれの組で上位・下位の選択肢を連動させる（→ utils/common/orgCascade.ts。末端組織は持たない）。
// 選択肢は組織階層マスタ（constants/orgHierarchy.ts）から作り、
// 候補は2行表示（上段＝名称／下段＝コード）で名称・コードのどちらでも検索できる（→ 02 §9「選択肢の形」）。
const ORG_CASCADE_CONFIG: OrgCascadeConfig = {
  levels: ['office', 'department', 'salesRep'],
  labels: { office: '事業場', department: '部署', salesRep: '営業担当者' },
  units: { salesRep: '名' },
};
const APPLICANT_ORG_CASCADE_CONFIG: OrgCascadeConfig = {
  levels: ['office', 'department', 'salesRep'],
  labels: {
    office: '申請事業場',
    department: '申請部署',
    salesRep: '申請者',
  },
  units: { salesRep: '名' },
};

// 検索条件の項目（詳細画面から戻ったときは前回の条件で開く → ui/use-list-search。UX-271）
const useSearchField = listSearchFieldOf('location-contract-amortization-list');

export function useAmortizationListSearch() {
  const [accrualDateStart, setAccrualDateStart] = useSearchField(
    'accrualDateStart',
    INITIAL_ACCRUAL_DATE_START
  );
  const [accrualDateEnd, setAccrualDateEnd] = useSearchField(
    'accrualDateEnd',
    INITIAL_ACCRUAL_DATE_END
  );
  // 償却期間（開始年月日 ～ 終了年月日）
  const [amortPeriodStart, setAmortPeriodStart] = useSearchField(
    'amortPeriodStart',
    INITIAL_AMORT_PERIOD_START
  );
  const [amortPeriodEnd, setAmortPeriodEnd] = useSearchField(
    'amortPeriodEnd',
    INITIAL_AMORT_PERIOD_END
  );
  const [contractStatus, setContractStatus] = useSearchField(
    'contractStatus',
    INITIAL_CONTRACT_STATUS
  );
  const [status, setStatus] = useSearchField('status', INITIAL_STATUS);
  // 組織項目（事業場→部署→営業担当者／申請事業場→申請部署→申請者）は複数選択・連動フィルタリング
  // （未選択＝条件なし）。※現状は一覧の絞り込みには使わない（UIのみ）
  const orgState = useSearchField('org', orgCascadeStateOf(INITIAL_ORG));
  const org = useOrgCascadeSearch(ORG_CASCADE_CONFIG, INITIAL_ORG, orgState);
  const applicantOrgState = useSearchField(
    'applicantOrg',
    orgCascadeStateOf(INITIAL_APPLICANT_ORG)
  );
  const applicantOrg = useOrgCascadeSearch(
    APPLICANT_ORG_CASCADE_CONFIG,
    INITIAL_APPLICANT_ORG,
    applicantOrgState
  );
  const [retailer, setRetailer] = useSearchField('retailer', INITIAL_RETAILER);
  const [tertiaryStore, setTertiaryStore] = useSearchField(
    'tertiaryStore',
    INITIAL_TERTIARY_STORE
  );
  const [primaryStore, setPrimaryStore] = useSearchField(
    'primaryStore',
    INITIAL_PRIMARY_STORE
  );
  const [note1, setNote1] = useSearchField('note1', INITIAL_NOTE1);

  const handleClear = () => {
    setAccrualDateStart(INITIAL_ACCRUAL_DATE_START);
    setAccrualDateEnd(INITIAL_ACCRUAL_DATE_END);
    setAmortPeriodStart(INITIAL_AMORT_PERIOD_START);
    setAmortPeriodEnd(INITIAL_AMORT_PERIOD_END);
    setContractStatus(INITIAL_CONTRACT_STATUS);
    setStatus(INITIAL_STATUS);
    org.reset();
    applicantOrg.reset();
    setRetailer(INITIAL_RETAILER);
    setTertiaryStore(INITIAL_TERTIARY_STORE);
    setPrimaryStore(INITIAL_PRIMARY_STORE);
    setNote1(INITIAL_NOTE1);
  };

  return {
    accrualDateStart,
    setAccrualDateStart,
    accrualDateEnd,
    setAccrualDateEnd,
    amortPeriodStart,
    setAmortPeriodStart,
    amortPeriodEnd,
    setAmortPeriodEnd,
    contractStatus,
    setContractStatus,
    status,
    setStatus,
    retailer,
    setRetailer,
    tertiaryStore,
    setTertiaryStore,
    primaryStore,
    setPrimaryStore,
    note1,
    setNote1,
    org,
    applicantOrg,
    handleClear,
  };
}
