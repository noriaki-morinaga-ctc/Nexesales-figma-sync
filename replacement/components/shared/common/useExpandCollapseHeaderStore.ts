import { useEffect, useRef, useState } from 'react';

// 「全展開」「折り畳み」の状態と処理（表の左上の見出しの中のボタンへ渡す値）
export interface ExpandCollapseHeaderParams {
  isExpanded: boolean;
  onToggle: () => void;
  // 開閉するものが無いとき（補助項目の無い表など）はボタンを出さない
  isHidden?: boolean;
}

// 見出しの中のボタンへ状態を届ける入れ物（参照は変わらない）。
// 列の定義に状態を直接入れると、押すたびに列の定義を作り直すことになり列幅が戻るため、
// 列の定義にはこの入れ物だけを渡し、見出しは useSyncExternalStore（React 公式）で読む。
export interface ExpandCollapseHeaderStore {
  getSnapshot: () => ExpandCollapseHeaderParams;
  subscribe: (listener: () => void) => () => void;
}

export function useExpandCollapseHeaderStore({
  isExpanded,
  onToggle,
  isHidden = false,
}: ExpandCollapseHeaderParams): ExpandCollapseHeaderStore {
  const onToggleRef = useRef(onToggle);
  const snapshotRef = useRef<ExpandCollapseHeaderParams>({
    isExpanded,
    isHidden,
    onToggle: () => onToggleRef.current(),
  });
  const listenersRef = useRef(new Set<() => void>());
  const [store] = useState<ExpandCollapseHeaderStore>(() => ({
    getSnapshot: () => snapshotRef.current,
    subscribe: (listener) => {
      listenersRef.current.add(listener);
      return () => listenersRef.current.delete(listener);
    },
  }));

  useEffect(() => {
    onToggleRef.current = onToggle;
  }, [onToggle]);

  // 開閉の状態が変わったときだけ新しい値にして、見出しへ知らせる
  useEffect(() => {
    const prev = snapshotRef.current;
    if (prev.isExpanded === isExpanded && prev.isHidden === isHidden) return;
    snapshotRef.current = { ...prev, isExpanded, isHidden };
    listenersRef.current.forEach((listener) => listener());
  }, [isExpanded, isHidden]);

  return store;
}
