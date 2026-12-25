import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';

import { useAppNavigation, useRouteParams } from './use-app-navigation';
import type { RouteParams } from '@/types/navigation';
import {
  readStoredJson,
  writeStoredJson,
} from '@/utils/common/browserStorage';

// 一覧の前回の検索条件を残し、詳細画面から一覧へ戻ったときにその条件で開く（UI/UX分科会 第4回 決定9。UX-271 → 02 §11）。
// - 条件はそのタブの間だけ残す（sessionStorage。再読み込みでは残り、タブを閉じると消える）
// - 前回の条件で開くのは、詳細画面の「一覧へ戻る」・承認などの後に一覧へ移るとき（useBackToList）と、
//   ブラウザの「戻る」で一覧へ戻ったとき（App の履歴が付ける）だけ。メニューなどから開いたときは初期の条件
// - 条件の型は JSON にできる値（文字・数値・配列・オブジェクト）にする（Set・Date は残せない）

// 前回の検索条件で開くことを一覧へ知らせるパラメータ
export const RESTORE_SEARCH_PARAM = 'restoreSearch';

const storageKeyOf = (listId: string) => `list-search:${listId}`;

// 一覧へ戻る関数を返す。例：const backToList = useBackToList(); backToList('plan-list')
// 一覧は前回の検索条件で開く。params は一覧へ一緒に渡すパラメータ
export function useBackToList(): (listId: string, params?: RouteParams) => void {
  const navigate = useAppNavigation();
  return useCallback(
    (listId: string, params?: RouteParams) =>
      navigate(listId, { ...params, [RESTORE_SEARCH_PARAM]: '1' }),
    [navigate]
  );
}

// 一覧の検索条件の1項目。useState と同じ形で使い、値を変えるたびに残す。
// 一覧の画面では、ファイルの先頭で listSearchFieldOf(一覧のルート ID) から作ったフックを使う（下記）。
// listId は一覧のルート ID、field は一覧の中で項目を見分ける名前
export function useListSearchField<T>(
  listId: string,
  field: string,
  initial: T
): [T, Dispatch<SetStateAction<T>>] {
  const isRestore = useRouteParams()[RESTORE_SEARCH_PARAM] === '1';
  const [value, setValue] = useState<T>(() => {
    if (!isRestore) return initial;
    const saved = readStoredJson<Record<string, unknown>>(
      storageKeyOf(listId),
      'session'
    );
    return saved && field in saved ? (saved[field] as T) : initial;
  });

  // 値を残す（ほかの項目の値は残したまま、この項目だけ書き換える）
  useEffect(() => {
    const key = storageKeyOf(listId);
    const saved =
      readStoredJson<Record<string, unknown>>(key, 'session') ?? {};
    writeStoredJson(key, { ...saved, [field]: value }, 'session');
  }, [listId, field, value]);

  return [value, setValue];
}

// 一覧ごとの検索条件の項目のフックを作る（一覧のルート ID を毎回書かずに済むように）。
// 例：ファイルの先頭で const useSearchField = listSearchFieldOf('plan-list');
//     画面の中で const [status, setStatus] = useSearchField('status', INITIAL_STATUS);
export function listSearchFieldOf(listId: string) {
  return function useSearchField<T>(
    field: string,
    initial: T
  ): [T, Dispatch<SetStateAction<T>>] {
    return useListSearchField(listId, field, initial);
  };
}
