import React from 'react';
import { ArrowUpDown, ExternalLink } from 'lucide-react';
import type { AdminSummaryStats, PodcastAdminRow } from '../../lib/adminStats';
import { ShowLinks } from '../detail/ShowLinks';

export type PodcastFilter =
  | 'all'
  | 'isolated'
  | 'placeholder'
  | 'missing-spotify'
  | 'missing-apple'
  | 'missing-pocketcasts'
  | 'missing-pody'
  | 'missing-x';

export type PodcastSortKey =
  | 'title'
  | 'lastCrawledAt'
  | 'mainHostCount'
  | 'connectedPodcastCount'
  | 'incomingGuestPodcastCount'
  | 'outgoingGuestPodcastCount'
  | 'linkCount';

export const PODCAST_ASC_ON_SELECT_KEYS: readonly PodcastSortKey[] = ['title'];

export function filterAndSortPodcasts(
  podcastRows: PodcastAdminRow[],
  filter: PodcastFilter,
  normalizedQuery: string,
  sortKey: PodcastSortKey,
  sortAsc: boolean
): PodcastAdminRow[] {
  const filtered = podcastRows.filter((row) => {
    if (filter === 'isolated' && !row.isIsolated) return false;
    if (filter === 'placeholder' && !row.hasPlaceholderHost) return false;
    if (filter === 'missing-spotify' && row.podcast.links.spotify) return false;
    if (filter === 'missing-apple' && row.podcast.links.applePodcasts) return false;
    if (filter === 'missing-pocketcasts' && row.podcast.links.pocketCasts)
      return false;
    if (filter === 'missing-pody' && row.podcast.links.pody) return false;
    if (filter === 'missing-x' && row.podcast.links.x) return false;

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

  const dir = sortAsc ? 1 : -1;
  return [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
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
}

interface PodcastsFilterBarProps {
  summary: AdminSummaryStats;
  podcastRows: PodcastAdminRow[];
  filter: PodcastFilter;
  onFilterChange: (filter: PodcastFilter) => void;
}

export const PodcastsFilterBar: React.FC<PodcastsFilterBarProps> = ({
  summary,
  podcastRows,
  filter,
  onFilterChange,
}) => {
  const options = [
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
  ] as const;

  return (
    <>
      {options.map(([key, label]) => (
        <button
          key={key}
          type="button"
          onClick={() => onFilterChange(key)}
          className={`tabular-nums rounded-lg px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
            filter === key
              ? 'bg-indigo-500/15 text-indigo-700 ring-1 ring-indigo-500/40 [data-theme="dark"]_&:text-indigo-300'
              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)]'
          }`}
        >
          {label}
        </button>
      ))}
    </>
  );
};

interface PodcastTableProps {
  rows: PodcastAdminRow[];
  sortKey: PodcastSortKey;
  sortAsc: boolean;
  onSort: (key: PodcastSortKey) => void;
  onOpenInGraph: (target: { kind: 'podcast' | 'podcaster'; id: string }) => void;
}

export const PodcastTable: React.FC<PodcastTableProps> = ({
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
          sortKey === key ? 'text-indigo-500 opacity-100' : 'opacity-40'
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
