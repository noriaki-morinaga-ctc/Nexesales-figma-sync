import { useEffect, useRef, useState } from 'react';

import type {
  ExpandCollapseHeaderParams,
  ExpandCollapseHeaderStore,
} from '@/types/expandCollapseHeader';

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
