import React from 'react';
import { AlertTriangle, Calendar, Network, Radio, Users } from 'lucide-react';
import type { AdminSummaryStats } from '../../lib/adminStats';

interface AdminSummarySectionProps {
  summary: AdminSummaryStats;
}

const pct = (num: number, denom: number) =>
  denom > 0 ? `${Math.round((num / denom) * 100)}%` : '0%';

export const AdminSummarySection: React.FC<AdminSummarySectionProps> = ({
  summary,
}) => {
  return (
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
  );
};
