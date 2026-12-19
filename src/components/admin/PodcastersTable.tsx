import React from 'react';
import { ArrowUpDown, ExternalLink } from 'lucide-react';
import type { AdminSummaryStats, PodcasterAdminRow } from '../../lib/adminStats';
import { ShowLinks } from '../detail/ShowLinks';

export type PodcasterFilter =
  | 'all'
  | 'active-host'
  | 'guest-only'
  | 'former-only'
  | 'placeholder'
  | 'isolated'
  | 'missing-x';

export type PodcasterSortKey =
  | 'name'
  | 'mainPodcastCount'
  | 'guestPodcastCount'
  | 'coStarCount';

export const PODCASTER_ASC_ON_SELECT_KEYS: readonly PodcasterSortKey[] = ['name'];

export function filterAndSortPodcasters(
  podcasterRows: PodcasterAdminRow[],
  filter: PodcasterFilter,
  normalizedQuery: string,
  sortKey: PodcasterSortKey,
  sortAsc: boolean
): PodcasterAdminRow[] {
  const filtered = podcasterRows.filter((row) => {
    if (filter === 'active-host' && row.role !== 'active-host') return false;
    if (filter === 'guest-only' && row.role !== 'guest-only') return false;
    if (filter === 'former-only' && row.role !== 'former-only') return false;
    if (filter === 'placeholder' && !row.isPlaceholder) return false;
    if (filter === 'isolated' && !row.isIsolated) return false;
    if (filter === 'missing-x' && row.hasX) return false;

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

  const dir = sortAsc ? 1 : -1;
  return [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (sortKey) {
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
}

interface PodcastersFilterBarProps {
  summary: AdminSummaryStats;
  podcasterRows: PodcasterAdminRow[];
  filter: PodcasterFilter;
  onFilterChange: (filter: PodcasterFilter) => void;
}

export const PodcastersFilterBar: React.FC<PodcastersFilterBarProps> = ({
  summary,
  podcasterRows,
  filter,
  onFilterChange,
}) => {
  const options = [
    ['all', `すべて (${summary.totalPodcasters})`],
    [
      'active-host',
      `メインMC (${podcasterRows.filter((r) => r.role === 'active-host').length})`,
    ],
    ['guest-only', `ゲスト専任 (${summary.guestOnlyPodcasterCount})`],
    ['former-only', `元MC専任 (${summary.formerOnlyPodcasterCount})`],
    ['placeholder', `仮置きホスト (${summary.placeholderPodcasterCount})`],
    ['isolated', `共演者0人 (${summary.isolatedPodcasterCount})`],
    [
      'missing-x',
      `X未設定 (${summary.totalPodcasters - summary.linkCoverage.podcasterX})`,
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
              ? 'bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/40 [data-theme="dark"]_&:text-emerald-300'
              : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-glass-hover)]'
          }`}
        >
          {label}
        </button>
      ))}
    </>
  );
};

interface PodcasterTableProps {
  rows: PodcasterAdminRow[];
  sortKey: PodcasterSortKey;
  sortAsc: boolean;
  onSort: (key: PodcasterSortKey) => void;
  onOpenInGraph: (target: { kind: 'podcast' | 'podcaster'; id: string }) => void;
}

export const PodcasterTable: React.FC<PodcasterTableProps> = ({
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
          sortKey === key ? 'text-emerald-500 opacity-100' : 'opacity-40'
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
