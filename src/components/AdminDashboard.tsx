import React, { useMemo, useState } from 'react';
import { Moon, Network, Radio, Search, Sun, Users, X } from 'lucide-react';
import type { GuestEpisode, Podcast, Podcaster, ThemeMode } from '../types/schema';
import { buildAdminDashboardData } from '../lib/adminStats';
import { SiteFooter } from './SiteFooter';
import { AdminSummarySection } from './admin/AdminSummarySection';
import {
  PODCAST_ASC_ON_SELECT_KEYS,
  PodcastTable,
  PodcastsFilterBar,
  filterAndSortPodcasts,
  type PodcastFilter,
  type PodcastSortKey,
} from './admin/PodcastsTable';
import {
  PODCASTER_ASC_ON_SELECT_KEYS,
  PodcasterTable,
  PodcastersFilterBar,
  filterAndSortPodcasters,
  type PodcasterFilter,
  type PodcasterSortKey,
} from './admin/PodcastersTable';
import { useTableSort } from './admin/useTableSort';

interface AdminDashboardProps {
  podcasters: Podcaster[];
  podcasts: Podcast[];
  episodes: GuestEpisode[];
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  onOpenInGraph: (target: { kind: 'podcast' | 'podcaster'; id: string }) => void;
}

type AdminTab = 'podcasts' | 'podcasters';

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
  const podcastSort = useTableSort<PodcastSortKey>(
    'connectedPodcastCount',
    false,
    PODCAST_ASC_ON_SELECT_KEYS
  );

  const [podcasterFilter, setPodcasterFilter] = useState<PodcasterFilter>('all');
  const podcasterSort = useTableSort<PodcasterSortKey>(
    'coStarCount',
    false,
    PODCASTER_ASC_ON_SELECT_KEYS
  );

  const { summary, podcastRows, podcasterRows } = useMemo(
    () => buildAdminDashboardData(podcasters, podcasts, episodes),
    [podcasters, podcasts, episodes]
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filteredPodcasts = useMemo(
    () =>
      filterAndSortPodcasts(
        podcastRows,
        podcastFilter,
        normalizedQuery,
        podcastSort.sortKey,
        podcastSort.sortAsc
      ),
    [
      podcastRows,
      podcastFilter,
      normalizedQuery,
      podcastSort.sortKey,
      podcastSort.sortAsc,
    ]
  );

  const filteredPodcasters = useMemo(
    () =>
      filterAndSortPodcasters(
        podcasterRows,
        podcasterFilter,
        normalizedQuery,
        podcasterSort.sortKey,
        podcasterSort.sortAsc
      ),
    [
      podcasterRows,
      podcasterFilter,
      normalizedQuery,
      podcasterSort.sortKey,
      podcasterSort.sortAsc,
    ]
  );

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
        <AdminSummarySection summary={summary} />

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
              <PodcastsFilterBar
                summary={summary}
                podcastRows={podcastRows}
                filter={podcastFilter}
                onFilterChange={setPodcastFilter}
              />
            ) : (
              <PodcastersFilterBar
                summary={summary}
                podcasterRows={podcasterRows}
                filter={podcasterFilter}
                onFilterChange={setPodcasterFilter}
              />
            )}
          </div>

          {/* 3. 一覧テーブル */}
          <div className="mt-4 overflow-x-auto">
            {activeTab === 'podcasts' ? (
              <PodcastTable
                rows={filteredPodcasts}
                sortKey={podcastSort.sortKey}
                sortAsc={podcastSort.sortAsc}
                onSort={podcastSort.toggleSort}
                onOpenInGraph={onOpenInGraph}
              />
            ) : (
              <PodcasterTable
                rows={filteredPodcasters}
                sortKey={podcasterSort.sortKey}
                sortAsc={podcasterSort.sortAsc}
                onSort={podcasterSort.toggleSort}
                onOpenInGraph={onOpenInGraph}
              />
            )}
          </div>
        </section>

        <SiteFooter variant="inline" />
      </div>
    </div>
  );
};

export default AdminDashboard;
