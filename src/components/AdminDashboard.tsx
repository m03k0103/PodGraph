import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Calendar,
  ExternalLink,
  Moon,
  Network,
  Radio,
  Search,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type { GuestEpisode, Podcast, Podcaster, ThemeMode } from '../types/schema';
import {
  buildAdminDashboardData,
  type PodcastAdminRow,
  type PodcasterAdminRow,
} from '../lib/adminStats';
import { ShowLinks } from './detail/ShowLinks';

interface AdminDashboardProps {
  podcasters: Podcaster[];
  podcasts: Podcast[];
  episodes: GuestEpisode[];
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  onOpenInGraph: (target: { kind: 'podcast' | 'podcaster'; id: string }) => void;
}

type AdminTab = 'podcasts' | 'podcasters';

type PodcastFilter =
  | 'all'
  | 'isolated'
  | 'placeholder'
  | 'missing-spotify'
  | 'missing-apple'
  | 'missing-pocketcasts'
  | 'missing-pody'
  | 'missing-x';

type PodcastSortKey =
  | 'title'
  | 'lastCrawledAt'
  | 'mainHostCount'
  | 'connectedPodcastCount'
  | 'incomingGuestPodcastCount'
  | 'outgoingGuestPodcastCount'
  | 'linkCount';

type PodcasterFilter =
  | 'all'
  | 'active-host'
  | 'guest-only'
  | 'former-only'
  | 'placeholder'
  | 'isolated'
  | 'missing-x';

type PodcasterSortKey =
  | 'name'
  | 'mainPodcastCount'
  | 'guestPodcastCount'
  | 'coStarCount';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  podcasters,
  podcasts,
  episodes,
  theme,
  onThemeChange,
  onOpenInGraph,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('podcasts');
  const [query, setQuery] = useState('');

  const [podcastFilter, setPodcastFilter] = useState<PodcastFilter>('all');
  const [podcastSortKey, setPodcastSortKey] = useState<PodcastSortKey>(
    'connectedPodcastCount'
  );
  const [podcastSortAsc, setPodcastSortAsc] = useState(false);

  const [podcasterFilter, setPodcasterFilter] = useState<PodcasterFilter>('all');
  const [podcasterSortKey, setPodcasterSortKey] =
    useState<PodcasterSortKey>('coStarCount');
  const [podcasterSortAsc, setPodcasterSortAsc] = useState(false);

  const { summary, podcastRows, podcasterRows } = useMemo(
    () => buildAdminDashboardData(podcasters, podcasts, episodes),
    [podcasters, podcasts, episodes]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filteredPodcasts = useMemo(() => {
    const filtered = podcastRows.filter((row) => {
      if (podcastFilter === 'isolated' && !row.isIsolated) return false;
      if (podcastFilter === 'placeholder' && !row.hasPlaceholderHost) return false;
      if (podcastFilter === 'missing-spotify' && row.podcast.links.spotify) return false;
      if (podcastFilter === 'missing-apple' && row.podcast.links.applePodcasts) return false;
      if (podcastFilter === 'missing-pocketcasts' && row.podcast.links.pocketCasts)
        return false;
      if (podcastFilter === 'missing-pody' && row.podcast.links.pody) return false;
      if (podcastFilter === 'missing-x' && row.podcast.links.x) return false;

      if (!normalizedQuery) return true;
      const hostText = [...row.mainHosts, ...row.formerHosts]
        .flatMap((h) => [h.name, ...(h.aliases ?? [])])
        .join(' ')
        .toLowerCase();
      return (
        row.podcast.title.toLowerCase().includes(normalizedQuery) ||
        row.podcast.id.toLowerCase().includes(normalizedQuery) ||
        hostText.includes(normalizedQuery)
      );
    });

    const dir = podcastSortAsc ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (podcastSortKey) {
        case 'title':
          cmp = a.podcast.title.localeCompare(b.podcast.title, 'ja');
          break;
        case 'lastCrawledAt':
          cmp = (a.lastCrawledAt ?? '').localeCompare(b.lastCrawledAt ?? '');
          break;
        case 'mainHostCount':
          cmp = a.mainHostCount - b.mainHostCount;
          break;
        case 'connectedPodcastCount':
          cmp = a.connectedPodcastCount - b.connectedPodcastCount;
          break;
        case 'incomingGuestPodcastCount':
          cmp = a.incomingGuestPodcastCount - b.incomingGuestPodcastCount;
          break;
        case 'outgoingGuestPodcastCount':
          cmp = a.outgoingGuestPodcastCount - b.outgoingGuestPodcastCount;
          break;
        case 'linkCount':
          cmp = a.linkCount - b.linkCount;
          break;
      }
      if (cmp !== 0) return cmp * dir;
      return a.podcast.title.localeCompare(b.podcast.title, 'ja');
    });
  }, [podcastRows, podcastFilter, normalizedQuery, podcastSortKey, podcastSortAsc]);

  const filteredPodcasters = useMemo(() => {
    const filtered = podcasterRows.filter((row) => {
      if (podcasterFilter === 'active-host' && row.role !== 'active-host')
        return false;
      if (podcasterFilter === 'guest-only' && row.role !== 'guest-only')
        return false;
      if (podcasterFilter === 'former-only' && row.role !== 'former-only')
        return false;
      if (podcasterFilter === 'placeholder' && !row.isPlaceholder) return false;
      if (podcasterFilter === 'isolated' && !row.isIsolated) return false;
      if (podcasterFilter === 'missing-x' && row.hasX) return false;

      if (!normalizedQuery) return true;
      const showText = [...row.mainPodcasts, ...row.formerPodcasts]
        .map((p) => p.title)
        .join(' ')
        .toLowerCase();
      const aliasText = (row.podcaster.aliases ?? []).join(' ').toLowerCase();
      return (
        row.podcaster.name.toLowerCase().includes(normalizedQuery) ||
        row.podcaster.id.toLowerCase().includes(normalizedQuery) ||
        aliasText.includes(normalizedQuery) ||
        showText.includes(normalizedQuery)
      );
    });

    const dir = podcasterSortAsc ? 1 : -1;
    return [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (podcasterSortKey) {
        case 'name':
          cmp = a.podcaster.name.localeCompare(b.podcaster.name, 'ja');
          break;
        case 'mainPodcastCount':
          cmp = a.mainPodcastCount - b.mainPodcastCount;
          break;
        case 'guestPodcastCount':
          cmp = a.guestPodcastCount - b.guestPodcastCount;
          break;
        case 'coStarCount':
          cmp = a.coStarCount - b.coStarCount;
          break;
      }
      if (cmp !== 0) return cmp * dir;
      return a.podcaster.name.localeCompare(b.podcaster.name, 'ja');
    });
  }, [
    podcasterRows,
    podcasterFilter,
    normalizedQuery,
    podcasterSortKey,
    podcasterSortAsc,
  ]);

  const togglePodcastSort = (key: PodcastSortKey) => {
    if (podcastSortKey === key) {
      setPodcastSortAsc((prev) => !prev);
    } else {
      setPodcastSortKey(key);
      setPodcastSortAsc(key === 'title');
    }
  };

  const togglePodcasterSort = (key: PodcasterSortKey) => {
    if (podcasterSortKey === key) {
      setPodcasterSortAsc((prev) => !prev);
    } else {
      setPodcasterSortKey(key);
      setPodcasterSortAsc(key === 'name');
    }
  };

  const pct = (num: number, denom: number) =>
    denom > 0 ? `${Math.round((num / denom) * 100)}%` : '0%';

  return (
    <div className="select-text h-screen w-screen overflow-y-auto bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* トップヘッダー */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-color)] bg-[var(--bg-glass)] px-4 py-3 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 ring-1 ring-indigo-500/40 [data-theme='dark']_&:text-indigo-400">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight sm:text-lg">
                  PodGraph 管理ダッシュボード
                </h1>
                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-500/30 [data-theme='dark']_&:text-amber-300">
                  Admin
                </span>
              </div>
              <p className="theme-text-muted text-xs">
                データ統計・クロール状況・外部リンク充足率・接続一覧
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onThemeChange(theme === 'light' ? 'dark' : 'light')}
              title={theme === 'light' ? 'ダークテーマへ切替' : 'ライトテーマへ切替'}
              aria-label={theme === 'light' ? 'ダークテーマへ切替' : 'ライトテーマへ切替'}
              className="theme-surface-card flex h-9 w-9 items-center justify-center rounded-xl border transition hover:bg-[var(--bg-glass-hover)] cursor-pointer"
            >
              {theme === 'light' ? (
                <Moon className="theme-text-secondary h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4 text-amber-400" />
              )}
            </button>

            <a
              href="./"
              className="flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-xs transition hover:bg-[var(--bg-glass-hover)]"
            >
              <Network className="h-3.5 w-3.5 text-emerald-500" />
              <span>相関図を開く</span>
            </a>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* 1. 統計サマリーカード群 */}
        <section aria-label="統計情報" className="space-y-3">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3.5 shadow-2xs">
              <div className="theme-text-muted flex items-center justify-between text-xs font-medium">
                <span>ポッドキャスト数</span>
                <Radio className="h-4 w-4 text-indigo-500" />
              </div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-indigo-600 [data-theme='dark']_&:text-indigo-400">
                {summary.totalPodcasts}
              </div>
              <div className="tabular-nums theme-text-muted mt-1 text-[11px]">
                番組間エッジ: {summary.podcastEdgeCount} / 孤立: {summary.isolatedPodcastCount}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3.5 shadow-2xs">
              <div className="theme-text-muted flex items-center justify-between text-xs font-medium">
                <span>ポッドキャスター数</span>
                <Users className="h-4 w-4 text-emerald-500" />
              </div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-emerald-600 [data-theme='dark']_&:text-emerald-400">
                {summary.totalPodcasters}
              </div>
              <div className="tabular-nums theme-text-muted mt-1 text-[11px]">
                MC: {summary.hostedPodcasterCount}（元MC専任 {summary.formerOnlyPodcasterCount}）/ ゲスト出演のみ: {summary.guestOnlyPodcasterCount}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3.5 shadow-2xs">
              <div className="theme-text-muted flex items-center justify-between text-xs font-medium">
                <span>登録エピソード数</span>
                <Network className="h-4 w-4 text-amber-500" />
              </div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold text-amber-600 [data-theme='dark']_&:text-amber-400">
                {summary.totalEpisodes}
              </div>
              <div className="tabular-nums theme-text-muted mt-1 text-[11px]">
                人物間エッジ: {summary.podcasterEdgeCount}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3.5 shadow-2xs">
              <div className="theme-text-muted flex items-center justify-between text-xs font-medium">
                <span>最終クロール日</span>
                <Calendar className="h-4 w-4 text-blue-500" />
              </div>
              <div className="tabular-nums mt-1.5 text-lg font-bold">
                {summary.latestCrawledAt ?? '-'}
              </div>
              <div className="tabular-nums theme-text-muted mt-1 text-[11px]">
                最古: {summary.oldestCrawledAt ?? '-'} / 完了 {summary.crawledPodcastCount}/{summary.totalPodcasts}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3.5 shadow-2xs">
              <div className="theme-text-muted flex items-center justify-between text-xs font-medium">
                <span>データ品質アラート</span>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </div>
              <div className="tabular-nums mt-1.5 text-2xl font-bold">
                {summary.placeholderPodcasterCount}
              </div>
              <div className="tabular-nums theme-text-muted mt-1 text-[11px]">
                仮置きホスト: {summary.placeholderPodcasterCount} / 未クロール: {summary.uncrawledPodcastCount}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-3.5 shadow-2xs">
              <div className="theme-text-muted text-xs font-medium">
                外部リンク充足率
              </div>
              <div className="tabular-nums mt-1.5 space-y-0.5 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span>Spotify</span>
                  <span className="font-semibold">
                    {summary.linkCoverage.spotify} ({pct(summary.linkCoverage.spotify, summary.totalPodcasts)})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Apple</span>
                  <span className="font-semibold">
                    {summary.linkCoverage.applePodcasts} ({pct(summary.linkCoverage.applePodcasts, summary.totalPodcasts)})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Pocket Casts</span>
                  <span className="font-semibold">
                    {summary.linkCoverage.pocketCasts} ({pct(summary.linkCoverage.pocketCasts, summary.totalPodcasts)})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Pody</span>
                  <span className="font-semibold">
                    {summary.linkCoverage.pody} ({pct(summary.linkCoverage.pody, summary.totalPodcasts)})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>番組X</span>
                  <span className="font-semibold">
                    {summary.linkCoverage.x} ({pct(summary.linkCoverage.x, summary.totalPodcasts)})
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>人物X</span>
                  <span className="font-semibold">
                    {summary.linkCoverage.podcasterX} ({pct(summary.linkCoverage.podcasterX, summary.totalPodcasters)})
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. タブ切り替え & 検索・フィルタバー */}
        <section className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4 shadow-2xs">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* タブ */}
            <div
              role="tablist"
              aria-label="管理一覧タブ"
              className="inline-flex self-start rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'podcasts'}
                onClick={() => setActiveTab('podcasts')}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'podcasts'
                    ? 'bg-indigo-500 text-white shadow-xs'
                    : 'theme-text-muted hover:text-[var(--text-primary)]'
                }`}
              >
                <Radio className="h-3.5 w-3.5" />
                <span>ポッドキャスト番組一覧</span>
                <span className="tabular-nums rounded-md bg-black/15 px-1.5 py-0.5 text-[11px]">
                  {filteredPodcasts.length}/{summary.totalPodcasts}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'podcasters'}
                onClick={() => setActiveTab('podcasters')}
                className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  activeTab === 'podcasters'
                    ? 'bg-emerald-500 text-white shadow-xs'
                    : 'theme-text-muted hover:text-[var(--text-primary)]'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>ポッドキャスター一覧</span>
                <span className="tabular-nums rounded-md bg-black/15 px-1.5 py-0.5 text-[11px]">
                  {filteredPodcasters.length}/{summary.totalPodcasters}
                </span>
              </button>
            </div>

            {/* 検索ボックス */}
            <div className="relative w-full lg:w-80">
              <Search className="theme-text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="番組名・MC名・別名・IDで絞り込み..."
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-input)] py-1.5 pr-8 pl-9 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-indigo-500 focus:outline-none sm:text-sm"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="検索クリア"
                  className="theme-text-muted absolute top-1/2 right-2.5 -translate-y-1/2 hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* フィルタピル */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[var(--border-subtle)] pt-3 text-xs">
            <span className="theme-text-muted mr-1 text-[11px] font-medium">
              クイックフィルタ:
            </span>
            {activeTab === 'podcasts' ? (
              <>
                {(
                  [
                    ['all', `すべて (${summary.totalPodcasts})`],
                    ['isolated', `孤立番組 (${summary.isolatedPodcastCount})`],
                    [
                      'placeholder',
                      `仮置きホスト (${podcastRows.filter((r) => r.hasPlaceholderHost).length})`,
                    ],
                    [
                      'missing-spotify',
                      `Spotify未設定 (${summary.totalPodcasts - summary.linkCoverage.spotify})`,
                    ],
                    [
                      'missing-apple',
                      `Apple未設定 (${summary.totalPodcasts - summary.linkCoverage.applePodcasts})`,
                    ],
                    [
                      'missing-pocketcasts',
                      `Pocket Casts未設定 (${summary.totalPodcasts - summary.linkCoverage.pocketCasts})`,
                    ],
                    [
                      'missing-pody',
                      `Pody未設定 (${summary.totalPodcasts - summary.linkCoverage.pody})`,
                    ],
                    [
                      'missing-x',
                      `公式X未設定 (${summary.totalPodcasts - summary.linkCoverage.x})`,
                    ],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPodcastFilter(key)}
                    className={`tabular-nums rounded-lg px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                      podcastFilter === key
                        ? 'bg-indigo-500/15 text-indigo-700 ring-1 ring-indigo-500/40 [data-theme="dark"]_&:text-indigo-300'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </>
            ) : (
              <>
                {(
                  [
                    ['all', `すべて (${summary.totalPodcasters})`],
                    [
                      'active-host',
                      `メインMC (${podcasterRows.filter((r) => r.role === 'active-host').length})`,
                    ],
                    [
                      'guest-only',
                      `ゲスト専任 (${summary.guestOnlyPodcasterCount})`,
                    ],
                    [
                      'former-only',
                      `元MC専任 (${summary.formerOnlyPodcasterCount})`,
                    ],
                    [
                      'placeholder',
                      `仮置きホスト (${summary.placeholderPodcasterCount})`,
                    ],
                    [
                      'isolated',
                      `共演者0人 (${summary.isolatedPodcasterCount})`,
                    ],
                    [
                      'missing-x',
                      `X未設定 (${summary.totalPodcasters - summary.linkCoverage.podcasterX})`,
                    ],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPodcasterFilter(key)}
                    className={`tabular-nums rounded-lg px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                      podcasterFilter === key
                        ? 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/40 [data-theme="dark"]_&:text-emerald-300'
                        : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </>
            )}
          </div>

          {/* 3. 一覧テーブル */}
          <div className="mt-4 overflow-x-auto">
            {activeTab === 'podcasts' ? (
              <PodcastTable
                rows={filteredPodcasts}
                sortKey={podcastSortKey}
                sortAsc={podcastSortAsc}
                onSort={togglePodcastSort}
                onOpenInGraph={onOpenInGraph}
              />
            ) : (
              <PodcasterTable
                rows={filteredPodcasters}
                sortKey={podcasterSortKey}
                sortAsc={podcasterSortAsc}
                onSort={togglePodcasterSort}
                onOpenInGraph={onOpenInGraph}
              />
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

interface PodcastTableProps {
  rows: PodcastAdminRow[];
  sortKey: PodcastSortKey;
  sortAsc: boolean;
  onSort: (key: PodcastSortKey) => void;
  onOpenInGraph: (target: { kind: 'podcast' | 'podcaster'; id: string }) => void;
}

const PodcastTable: React.FC<PodcastTableProps> = ({
  rows,
  sortKey,
  sortAsc,
  onSort,
  onOpenInGraph,
}) => {
  const sortLabel = (key: PodcastSortKey, label: string) => (
    <button
      type="button"
      onClick={() => onSort(key)}
      className="inline-flex items-center gap-1 font-semibold hover:text-[var(--text-primary)] cursor-pointer"
    >
      <span>{label}</span>
      <ArrowUpDown
        className={`h-3.5 w-3.5 ${
          sortKey === key
            ? 'text-indigo-500 opacity-100'
            : 'opacity-40'
        }`}
      />
      {sortKey === key && (
        <span className="text-[10px] text-indigo-500">{sortAsc ? '↑' : '↓'}</span>
      )}
    </button>
  );

  return (
    <table className="w-full border-collapse text-left text-xs">
      <thead>
        <tr className="theme-text-muted border-b border-[var(--border-color)] text-[11px]">
          <th className="py-2.5 pr-3 pl-2">{sortLabel('title', '番組名')}</th>
          <th className="px-3 py-2.5">{sortLabel('mainHostCount', 'メイン出演者')}</th>
          <th className="px-3 py-2.5 text-right">
            {sortLabel('connectedPodcastCount', 'つながり番組数')}
          </th>
          <th className="px-3 py-2.5 text-right">
            {sortLabel('incomingGuestPodcastCount', 'ゲスト招致番組数')}
          </th>
          <th className="px-3 py-2.5 text-right">
            {sortLabel('outgoingGuestPodcastCount', 'MC他番組ゲスト出演数')}
          </th>
          <th className="px-3 py-2.5">{sortLabel('lastCrawledAt', '最終クロール日')}</th>
          <th className="px-3 py-2.5">{sortLabel('linkCount', '外部リンク')}</th>
          <th className="py-2.5 pr-2 pl-3 text-right">相関図</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[var(--border-subtle)]">
        {rows.map((row) => (
          <tr
            key={row.podcast.id}
            className="transition hover:bg-[var(--bg-elevated)]/60"
          >
            <td className="py-2.5 pr-3 pl-2">
              <div className="flex items-center gap-2.5">
                <img
                  src={row.podcast.imageUrl}
                  alt={row.podcast.title}
                  loading="lazy"
                  className="h-9 w-9 shrink-0 rounded-lg border border-[var(--border-subtle)] object-cover"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {row.podcast.title}
                    </span>
                    {row.hasPlaceholderHost && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 [data-theme='dark']_&:text-amber-300">
                        仮置きMC
                      </span>
                    )}
                    {row.isIsolated && (
                      <span className="rounded bg-slate-500/15 px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                        孤立
                      </span>
                    )}
                  </div>
                  <div className="theme-text-muted font-mono text-[10px]">
                    {row.podcast.id}
                  </div>
                </div>
              </div>
            </td>

            <td className="px-3 py-2.5">
              <div className="flex items-baseline gap-1.5">
                <span className="tabular-nums font-semibold text-emerald-600 [data-theme='dark']_&:text-emerald-400">
                  {row.mainHostCount}名
                </span>
                {row.formerHostCount > 0 && (
                  <span className="tabular-nums theme-text-muted text-[11px]">
                    (+元MC {row.formerHostCount})
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex flex-wrap gap-1">
                {row.mainHosts.map((host) => (
                  <button
                    key={host.id}
                    type="button"
                    onClick={() => onOpenInGraph({ kind: 'podcaster', id: host.id })}
                    className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)] hover:text-emerald-600 cursor-pointer"
                  >
                    {host.name}
                  </button>
                ))}
              </div>
            </td>

            <td className="tabular-nums px-3 py-2.5 text-right">
              <div className="font-bold text-indigo-600 [data-theme='dark']_&:text-indigo-400">
                {row.connectedPodcastCount}番組
              </div>
              <div className="theme-text-muted text-[10px]">
                兼任 {row.regularConnectedCount} / ゲスト出演 {row.guestConnectedCount}
              </div>
            </td>

            <td className="tabular-nums px-3 py-2.5 text-right font-semibold">
              {row.incomingGuestPodcastCount}番組
            </td>

            <td className="tabular-nums px-3 py-2.5 text-right font-semibold">
              {row.outgoingGuestPodcastCount}番組
            </td>

            <td className="tabular-nums px-3 py-2.5">
              {row.lastCrawledAt ? (
                <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[11px]">
                  {row.lastCrawledAt}
                </span>
              ) : (
                <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-600">
                  未クロール
                </span>
              )}
            </td>

            <td className="px-3 py-2.5">
              <ShowLinks
                spotifyUrl={row.podcast.links.spotify}
                pocketCastsUrl={row.podcast.links.pocketCasts}
                applePodcastsUrl={row.podcast.links.applePodcasts}
                podyUrl={row.podcast.links.pody}
                xUrl={row.podcast.links.x}
              />
            </td>

            <td className="py-2.5 pr-2 pl-3 text-right">
              <button
                type="button"
                onClick={() => onOpenInGraph({ kind: 'podcast', id: row.podcast.id })}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-indigo-500/50 hover:text-indigo-600 cursor-pointer"
              >
                <span>表示</span>
                <ExternalLink className="h-3 w-3" />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

interface PodcasterTableProps {
  rows: PodcasterAdminRow[];
  sortKey: PodcasterSortKey;
  sortAsc: boolean;
  onSort: (key: PodcasterSortKey) => void;
  onOpenInGraph: (target: { kind: 'podcast' | 'podcaster'; id: string }) => void;
}

const PodcasterTable: React.FC<PodcasterTableProps> = ({
  rows,
  sortKey,
  sortAsc,
  onSort,
  onOpenInGraph,
}) => {
  const sortLabel = (key: PodcasterSortKey, label: string) => (
    <button
      type="button"
      onClick={() => onSort(key)}
      className="inline-flex items-center gap-1 font-semibold hover:text-[var(--text-primary)] cursor-pointer"
    >
      <span>{label}</span>
      <ArrowUpDown
        className={`h-3.5 w-3.5 ${
          sortKey === key
            ? 'text-emerald-500 opacity-100'
            : 'opacity-40'
        }`}
      />
      {sortKey === key && (
        <span className="text-[10px] text-emerald-500">{sortAsc ? '↑' : '↓'}</span>
      )}
    </button>
  );

  return (
    <table className="w-full border-collapse text-left text-xs">
      <thead>
        <tr className="theme-text-muted border-b border-[var(--border-color)] text-[11px]">
          <th className="py-2.5 pr-3 pl-2">{sortLabel('name', 'ポッドキャスター名')}</th>
          <th className="px-3 py-2.5">区分</th>
          <th className="px-3 py-2.5">{sortLabel('mainPodcastCount', 'メイン番組')}</th>
          <th className="px-3 py-2.5 text-right">
            {sortLabel('guestPodcastCount', 'ゲスト出演ポッドキャスト数')}
          </th>
          <th className="px-3 py-2.5 text-right">
            {sortLabel('coStarCount', '共演者数')}
          </th>
          <th className="px-3 py-2.5">X (Twitter)</th>
          <th className="py-2.5 pr-2 pl-3 text-right">相関図</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-[var(--border-subtle)]">
        {rows.map((row) => (
          <tr
            key={row.podcaster.id}
            className="transition hover:bg-[var(--bg-elevated)]/60"
          >
            <td className="py-2.5 pr-3 pl-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[var(--text-primary)]">
                  {row.podcaster.name}
                </span>
                {row.isPlaceholder && (
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 [data-theme='dark']_&:text-amber-300">
                    仮置き
                  </span>
                )}
              </div>
              <div className="theme-text-muted font-mono text-[10px]">
                {row.podcaster.id}
              </div>
            </td>

            <td className="px-3 py-2.5">
              {row.role === 'active-host' ? (
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 [data-theme='dark']_&:text-emerald-300">
                  メインMC
                </span>
              ) : row.role === 'former-only' ? (
                <span className="rounded-md bg-slate-500/15 px-2 py-0.5 text-[11px] font-semibold text-slate-600 [data-theme='dark']_&:text-slate-300">
                  元MC
                </span>
              ) : (
                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 [data-theme='dark']_&:text-amber-300">
                  ゲスト専任
                </span>
              )}
            </td>

            <td className="px-3 py-2.5">
              {row.mainPodcasts.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {row.mainPodcasts.map((show) => (
                    <button
                      key={show.id}
                      type="button"
                      onClick={() => onOpenInGraph({ kind: 'podcast', id: show.id })}
                      className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] text-[var(--text-secondary)] hover:text-indigo-600 cursor-pointer"
                    >
                      {show.title}
                    </button>
                  ))}
                </div>
              ) : row.formerPodcasts.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {row.formerPodcasts.map((show) => (
                    <button
                      key={show.id}
                      type="button"
                      onClick={() => onOpenInGraph({ kind: 'podcast', id: show.id })}
                      className="theme-text-muted rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 text-[11px] hover:text-indigo-600 cursor-pointer"
                    >
                      {show.title} (元MC)
                    </button>
                  ))}
                </div>
              ) : (
                <span className="theme-text-muted text-[11px]">メイン番組未登録</span>
              )}
            </td>

            <td className="tabular-nums px-3 py-2.5 text-right font-semibold text-amber-600 [data-theme='dark']_&:text-amber-400">
              {row.guestPodcastCount}番組
            </td>

            <td className="tabular-nums px-3 py-2.5 text-right">
              <div className="font-bold text-emerald-600 [data-theme='dark']_&:text-emerald-400">
                {row.coStarCount}名
              </div>
              <div className="theme-text-muted text-[10px]">
                同番組 {row.regularCoStarCount} / ゲスト出演 {row.guestCoStarCount}
              </div>
            </td>

            <td className="px-3 py-2.5">
              {row.podcaster.links?.x ? (
                <ShowLinks xUrl={row.podcaster.links.x} />
              ) : (
                <span className="theme-text-muted text-[11px]">-</span>
              )}
            </td>

            <td className="py-2.5 pr-2 pl-3 text-right">
              {row.role !== 'guest-only' ? (
                <button
                  type="button"
                  onClick={() =>
                    onOpenInGraph({ kind: 'podcaster', id: row.podcaster.id })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-elevated)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] transition hover:border-emerald-500/50 hover:text-emerald-600 cursor-pointer"
                >
                  <span>表示</span>
                  <ExternalLink className="h-3 w-3" />
                </button>
              ) : (
                <span className="theme-text-muted text-[11px]">対象外</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
