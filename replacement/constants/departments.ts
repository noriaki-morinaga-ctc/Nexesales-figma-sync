// ヘッダーの部署切替で選べる部署（モック。本番はログインユーザーの所属から取得する）。
// 選択中の部署は DepartmentProvider（ui/use-department.tsx）が保持し、ヘッダーと TOP 画面で使う。

// 統括本部（TOP 画面の左側を「サマリ一覧」に切り替える部署）
export const HQ_DEPARTMENT = '統括本部';

export const DEPARTMENT_OPTIONS = [
  '首都圏営業二部',
  '首都圏営業一部',
  '関西営業部',
  '中部営業部',
  '東北営業部',
  HQ_DEPARTMENT,
] as const;

// 初期表示の部署
export const DEFAULT_DEPARTMENT = '首都圏営業二部';

// ヘッダーに表示する利用者名（統括本部は上長アカウントでログインしている想定）
export const userNameOf = (department: string): string =>
  department === HQ_DEPARTMENT ? '上司 太郎' : 'アサヒ太郎';
