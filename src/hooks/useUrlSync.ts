import { useCallback, useEffect, useMemo, useState } from 'react';
import { buildShareSearch, parseUrlState } from '../lib/urlState';
import type {
  GraphLink,
  GraphMode,
  GraphNode,
  Podcast,
  Podcaster,
  PopupSelection,
} from '../types/schema';

interface UseUrlSyncOptions {
  podcasters: Podcaster[];
  podcasts: Podcast[];
}

function detectAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.has('admin')) return true;
  const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  return hash === 'admin' || hash.startsWith('admin?');
}

export function useUrlSync({ podcasters, podcasts }: UseUrlSyncOptions) {
  const initialUrlState = useMemo(() => {
    if (typeof window === 'undefined' || detectAdminRoute()) {
      return {
        mode: 'podcast' as GraphMode,
        selection: null as PopupSelection | null,
      };
    }
    return parseUrlState(window.location.search, { podcasters, podcasts });
  }, [podcasters, podcasts]);

  const [isAdmin, setIsAdmin] = useState<boolean>(detectAdminRoute);
  const [mode, setMode] = useState<GraphMode>(initialUrlState.mode);
  const [selection, setSelection] = useState<PopupSelection | null>(
    initialUrlState.selection
  );
  const [focusTrigger, setFocusTrigger] = useState(
    initialUrlState.selection ? 1 : 0
  );

  useEffect(() => {
    const syncRoute = () => {
      const adminNext = detectAdminRoute();
      setIsAdmin(adminNext);
      if (!adminNext && typeof window !== 'undefined') {
        const parsed = parseUrlState(window.location.search, {
          podcasters,
          podcasts,
        });
        setMode(parsed.mode);
        setSelection(parsed.selection);
        if (parsed.selection) {
          setFocusTrigger((t) => t + 1);
        }
      }
    };
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, [podcasters, podcasts]);

  // 表示モード・選択状態をURLクエリパラメータへリアルタイム同期
  useEffect(() => {
    if (isAdmin || typeof window === 'undefined') return;
    const nextSearch = buildShareSearch(mode, selection);
    const nextUrl = `${window.location.pathname}${nextSearch}`;
    const currentUrl = `${window.location.pathname}${window.location.search}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState({}, '', nextUrl);
    }
  }, [isAdmin, mode, selection]);

  const getShareUrl = useCallback(() => {
    if (typeof window === 'undefined') return '';
    const nextSearch = buildShareSearch(mode, selection);
    return `${window.location.origin}${window.location.pathname}${nextSearch}`;
  }, [mode, selection]);

  const clearSelection = useCallback(() => {
    setSelection(null);
  }, []);

  const handleSelectPodcaster = useCallback((id: string) => {
    setSelection({ kind: 'podcaster', id });
    setFocusTrigger((t) => t + 1);
  }, []);

  const handleSelectPodcast = useCallback((id: string) => {
    setSelection({ kind: 'podcast', id });
    setFocusTrigger((t) => t + 1);
  }, []);

  const handleNodeClick = useCallback((node: GraphNode) => {
    if (node.type === 'podcaster') {
      setSelection({ kind: 'podcaster', id: node.id });
    } else {
      setSelection({ kind: 'podcast', id: node.id });
    }
    setFocusTrigger((t) => t + 1);
  }, []);

  const handleLinkClick = useCallback(
    (link: GraphLink) => {
      setSelection({ kind: 'link', linkId: link.id, mode });
    },
    [mode]
  );

  const handleModeChange = useCallback((nextMode: GraphMode) => {
    setMode(nextMode);
    setSelection((prev) => (prev?.kind === 'link' ? null : prev));
    setFocusTrigger((t) => t + 1);
  }, []);

  const handleOpenInGraphFromAdmin = useCallback(
    (target: { kind: 'podcast' | 'podcaster'; id: string }) => {
      if (typeof window !== 'undefined') {
        window.history.pushState({}, '', window.location.pathname);
      }
      setIsAdmin(false);
      setMode(target.kind === 'podcast' ? 'podcast' : 'podcaster');
      setSelection({ kind: target.kind, id: target.id });
      setFocusTrigger((t) => t + 1);
    },
    []
  );

  return {
    isAdmin,
    mode,
    selection,
    setSelection,
    focusTrigger,
    getShareUrl,
    clearSelection,
    handleSelectPodcaster,
    handleSelectPodcast,
    handleNodeClick,
    handleLinkClick,
    handleModeChange,
    handleOpenInGraphFromAdmin,
  };
}
