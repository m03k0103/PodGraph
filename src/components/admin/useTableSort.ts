import { useCallback, useState } from 'react';

export interface TableSortState<K extends string> {
  sortKey: K;
  sortAsc: boolean;
  toggleSort: (key: K) => void;
}

export function useTableSort<K extends string>(
  initialKey: K,
  initialAsc = false,
  ascOnSelectKeys: readonly K[] = []
): TableSortState<K> {
  const [sortKey, setSortKey] = useState<K>(initialKey);
  const [sortAsc, setSortAsc] = useState(initialAsc);

  const toggleSort = useCallback(
    (key: K) => {
      if (sortKey === key) {
        setSortAsc((prev) => !prev);
      } else {
        setSortKey(key);
        setSortAsc(ascOnSelectKeys.includes(key));
      }
    },
    [sortKey, ascOnSelectKeys]
  );

  return { sortKey, sortAsc, toggleSort };
}
