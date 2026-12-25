// TOP 画面（TopDashboard）の型。

// ===== ToDo 一覧 =====
export interface TodoItem {
  id: number;
  title: string;
  description: string;
  category: '販売計画' | '支払';
  isCompleted: boolean;
  // 遷移先の画面名（表示用）
  actionLabel?: string;
  // 遷移先のルート ID（routes.tsx）。遷移先 URL の代わりで、対応する画面が未作成のものは持たない
  actionRouteId?: string;
  // 遷移先 URL の文字（表示用）。遷移先名称が無いときに、この文字をそのままリンクとして出す
  actionUrl?: string;
  // 掲載日（タイムスタンプ）
  postedAt: number;
  // 完了日時（タイムスタンプ）。未完了のものは持たない
  completedAt?: number;
}

// ===== 販売計画一覧（統括本部以外） =====
export interface PlanListChildRow {
  primaryCode: string; // 一次店コード（展開の並び順に使う。画面には表示しない）
  primary: string; // 一次店
  thirdCode: string; // 三次店コード（展開の並び順に使う。画面には表示しない）
  third: string; // 三次店
  innerCode: string; // 商流販売店内部コード（降順で先頭の組を代表にする。画面には表示しない）
}

export interface PlanListRow {
  id: string;
  // 計画書番号（計画一覧と同じ A26＋6桁の形式。押下で計画の詳細画面へ遷移する）
  planNo: string;
  storeCode: string; // 販売店コード（初期ソートに使う。画面には表示しない）
  store: string; // 販売店
  primaryCode: string; // 代表の一次店コード（初期ソートに使う。画面には表示しない）
  thirdCode: string; // 代表の三次店コード（初期ソートに使う。画面には表示しない）
  branch: string; // 枝番（枝番名称。設定されていない計画は空）
  primary: string; // 一次店
  third: string; // 三次店
  tertiaryCompany: string; // 三次店企業
  // 販売店に紐づく 一次店・三次店 の全ての組み合わせ（代表を含む。2件以上の行だけ展開できる）
  children?: PlanListChildRow[];
}

// ===== サマリ一覧（統括本部用） =====
// 月別のステータス件数。最終行は総件数（合計）。
// counts は表示する月（表ごとの SUMMARY_*_MONTH_OFFSETS）の順に並べる
export interface SummaryCountRow {
  category: string;
  counts: number[];
}
