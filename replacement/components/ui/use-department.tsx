import { createContext, useContext, useState } from 'react';

import { DEFAULT_DEPARTMENT } from '@/constants/departments';

// ヘッダーで選んでいる部署を、ヘッダーと画面の両方で使うための共通部品。
// 部署の切り替え（確認ダイアログ）はヘッダーが受け持ち、画面は useDepartment() で今の部署を読む
// （TOP 画面は統括本部のとき左側をサマリ一覧に切り替える）。
// 本番ではログインユーザーの所属（認証の情報）から取る。

interface DepartmentContextValue {
  department: string;
  setDepartment: (department: string) => void;
}

// Provider の外（部品見本など）では初期表示の部署を返し、切り替えは何もしない
const DepartmentContext = createContext<DepartmentContextValue>({
  department: DEFAULT_DEPARTMENT,
  setDepartment: () => {},
});

interface DepartmentProviderProps {
  children: React.ReactNode;
}

// App 全体（ヘッダーと画面本文の両方）を囲む。
export function DepartmentProvider({ children }: DepartmentProviderProps) {
  const [department, setDepartment] = useState<string>(DEFAULT_DEPARTMENT);
  return (
    <DepartmentContext.Provider value={{ department, setDepartment }}>
      {children}
    </DepartmentContext.Provider>
  );
}

// 選んでいる部署と、部署を切り替える関数を返す
export function useDepartment(): DepartmentContextValue {
  return useContext(DepartmentContext);
}
