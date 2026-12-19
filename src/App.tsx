import React, { useMemo, useCallback, useEffect, lazy, Suspense } from 'react';
import {
  episodeMap,
  episodes,
  hostedPodcasterMap,
  hostedPodcasters,
  podcastMap,
  podcasterPrimaryShowIdMap,
  podcasters,
  podcasts,
} from './data';
import { buildGraph } from './lib/graphBuilder';
import { copyTextToClipboard } from './lib/urlState';
import { useTheme } from './hooks/useTheme';
import { useToast } from './hooks/useToast';
import { useUrlSync } from './hooks/useUrlSync';
import { HeaderBar } from './components/HeaderBar';
import { GraphCanvas } from './components/GraphCanvas';
import { DetailPopup } from './components/DetailPopup';
import { SiteFooter } from './components/SiteFooter';

const AdminDashboard = lazy(() => import('./components/AdminDashboard'));

export const App: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { toastMessage, showToast } = useToast();
  const {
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
  } = useUrlSync({ podcasters: hostedPodcasters, podcasts });

  const graphData = useMemo(
    () => buildGraph(mode, hostedPodcasters, podcasts, episodes),
    [mode]
  );

  // URLパラメータから復元した linkId が存在しない場合は安全に解除
  useEffect(() => {
    if (selection?.kind === 'link') {
      const exists = graphData.links.some((l) => l.id === selection.linkId);
      if (!exists) {
        setSelection(null);
      }
    }
  }, [selection, graphData.links, setSelection]);

  const handleCopyShareUrl = useCallback(async () => {
    const shareUrl = getShareUrl();
    if (!shareUrl) return;
    const ok = await copyTextToClipboard(shareUrl);
    showToast(ok ? 'URLをコピーしました' : 'URLのコピーに失敗しました');
  }, [getShareUrl, showToast]);

  // 現在のグラフモードにおけるフォーカス対象ノードIDを計算
  const selectedNodeId = useMemo(() => {
    if (!selection) return null;
    if (selection.kind === 'podcaster') {
      if (mode === 'podcaster') return selection.id;
      return podcasterPrimaryShowIdMap.get(selection.id) ?? null;
    }
    if (selection.kind === 'podcast') {
      if (mode === 'podcast') return selection.id;
      return podcastMap.get(selection.id)?.hostIds[0] ?? null;
    }
    return null;
  }, [selection, mode]);

  const selectedLinkId = selection?.kind === 'link' ? selection.linkId : null;

  if (isAdmin) {
    return (
      <Suspense
        fallback={
          <div className="flex h-screen w-screen items-center justify-center bg-[var(--bg-primary)] text-sm text-[var(--text-muted)]">
            管理ダッシュボードを読み込み中...
          </div>
        }
      >
        <AdminDashboard
          podcasters={podcasters}
          podcasts={podcasts}
          episodes={episodes}
          theme={theme}
          onThemeChange={setTheme}
          onOpenInGraph={handleOpenInGraphFromAdmin}
        />
      </Suspense>
    );
  }

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[var(--bg-primary)]">
      <HeaderBar
        mode={mode}
        onModeChange={handleModeChange}
        theme={theme}
        onThemeChange={setTheme}
        nodeCount={graphData.nodes.length}
        linkCount={graphData.links.length}
        podcasters={hostedPodcasters}
        podcasts={podcasts}
        onSelectPodcaster={handleSelectPodcaster}
        onSelectPodcast={handleSelectPodcast}
        onCopyShareUrl={handleCopyShareUrl}
      />

      <GraphCanvas
        mode={mode}
        theme={theme}
        graphData={graphData}
        selectedNodeId={selectedNodeId}
        selectedLinkId={selectedLinkId}
        focusTrigger={focusTrigger}
        onNodeClick={handleNodeClick}
        onLinkClick={handleLinkClick}
        onBackgroundClick={clearSelection}
      />

      <DetailPopup
        selection={selection}
        podcasters={hostedPodcasters}
        podcasts={podcasts}
        episodes={episodes}
        links={graphData.links}
        podcasterMap={hostedPodcasterMap}
        podcastMap={podcastMap}
        episodeMap={episodeMap}
        onClose={clearSelection}
        onSelectPodcaster={handleSelectPodcaster}
        onSelectPodcast={handleSelectPodcast}
        onCopyShareUrl={handleCopyShareUrl}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="theme-surface-glass theme-text-primary pointer-events-none fixed bottom-14 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-3.5 py-2 text-xs font-medium shadow-md backdrop-blur-md"
        >
          {toastMessage}
        </div>
      )}

      <SiteFooter variant="floating" />
    </main>
  );
};

export default App;
