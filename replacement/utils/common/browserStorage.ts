// ブラウザの保存領域（localStorage・sessionStorage）の読み書き（→ 04 §画面ディレクトリ構成「Next.js へ移せる書き方」）。
// localStorage・sessionStorage を直接呼ばず、ここを通す。
// - 既定は localStorage（ブラウザを閉じても残す。列の幅など）。最後の引数に 'session' を渡すと sessionStorage
//  （そのタブの間だけ残す。一覧の前回の検索条件など）
// - サーバー側（Next.js の描画）では window が無いため、読むと null・書いても何もしない
// - 保存できない環境（プライベートモード・容量超過）や壊れた保存値でも例外を投げない

// 保存領域の種類（local＝ブラウザを閉じても残す／session＝そのタブの間だけ）
export type StorageArea = 'local' | 'session';

const storage = (area: StorageArea): Storage | null => {
  try {
    if (typeof window === 'undefined') return null;
    return area === 'session' ? window.sessionStorage : window.localStorage;
  } catch {
    // 保存領域を使えない設定のブラウザ
    return null;
  }
};

/** 文字のまま読む（未保存・読めないときは null） */
export function readStoredText(
  key: string,
  area: StorageArea = 'local'
): string | null {
  try {
    return storage(area)?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** JSON として読む（未保存・壊れた値・読めないときは null） */
export function readStoredJson<T = unknown>(
  key: string,
  area: StorageArea = 'local'
): T | null {
  const raw = readStoredText(key, area);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** 文字のまま保存する（保存できたら true） */
export function writeStoredText(
  key: string,
  value: string,
  area: StorageArea = 'local'
): boolean {
  try {
    const s = storage(area);
    if (!s) return false;
    s.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** JSON にして保存する（保存できたら true） */
export function writeStoredJson(
  key: string,
  value: unknown,
  area: StorageArea = 'local'
): boolean {
  return writeStoredText(key, JSON.stringify(value), area);
}

/** 保存した値を消す */
export function removeStored(key: string, area: StorageArea = 'local'): void {
  try {
    storage(area)?.removeItem(key);
  } catch {
    // 保存領域を扱えない環境では何もしない
  }
}
