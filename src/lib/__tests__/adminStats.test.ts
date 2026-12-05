import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import podcastersData from '../../data/podcasters.json';
import podcastsData from '../../data/podcasts.json';
import episodesData from '../../data/episodes.json';
import type { GuestEpisode, Podcast, Podcaster } from '../../types/schema';
import { buildAdminDashboardData, KNOWN_PLACEHOLDER_HOST_IDS } from '../adminStats';

const podcasters = podcastersData as Podcaster[];
const podcasts = podcastsData as Podcast[];
const episodes = episodesData as GuestEpisode[];
const ROOT = resolve(process.cwd());

describe('adminStats & hidden AdminDashboard requirements', () => {
  it('computes summary, podcastRows, and podcasterRows consistently with dataset', () => {
    const { summary, podcastRows, podcasterRows } = buildAdminDashboardData(
      podcasters,
      podcasts,
      episodes
    );

    expect(summary.totalPodcasts).toBe(podcasts.length);
    expect(summary.totalPodcasters).toBe(podcasters.length);
    expect(summary.totalEpisodes).toBe(episodes.length);
    expect(podcastRows.length).toBe(podcasts.length);
    expect(podcasterRows.length).toBe(podcasters.length);

    expect(
      summary.hostedPodcasterCount + summary.guestOnlyPodcasterCount
    ).toBe(summary.totalPodcasters);
    expect(summary.placeholderPodcasterCount).toBe(KNOWN_PLACEHOLDER_HOST_IDS.size);
    expect(summary.latestCrawledAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('calculates per-podcast and per-podcaster connection and episode counts accurately', () => {
    const { podcastRows, podcasterRows } = buildAdminDashboardData(
      podcasters,
      podcasts,
      episodes
    );

    const rebuild = podcastRows.find((r) => r.podcast.id === 'rebuild-fm');
    expect(rebuild).toBeDefined();
    expect(rebuild!.mainHostCount).toBe(1);
    expect(rebuild!.connectedPodcastCount).toBeGreaterThanOrEqual(3);
    expect(rebuild!.incomingGuestEpisodeCount).toBeGreaterThanOrEqual(8);
    expect(rebuild!.outgoingGuestEpisodeCount).toBeGreaterThanOrEqual(5);
    expect(rebuild!.incomingGuestPodcastCount).toBeGreaterThanOrEqual(2);
    expect(rebuild!.incomingGuestPodcastCount).toBeLessThan(
      rebuild!.incomingGuestEpisodeCount
    );
    expect(rebuild!.outgoingGuestPodcastCount).toBeGreaterThanOrEqual(2);
    expect(rebuild!.outgoingGuestPodcastCount).toBeLessThan(
      rebuild!.outgoingGuestEpisodeCount
    );

    const miyagawa = podcasterRows.find(
      (r) => r.podcaster.id === 'tatsuhiko-miyagawa'
    );
    expect(miyagawa).toBeDefined();
    expect(miyagawa!.role).toBe('active-host');
    expect(miyagawa!.guestEpisodeCount).toBeGreaterThanOrEqual(5);
    expect(miyagawa!.guestPodcastCount).toBeGreaterThanOrEqual(2);
    expect(miyagawa!.guestPodcastCount).toBeLessThan(miyagawa!.guestEpisodeCount);
    expect(miyagawa!.coStarCount).toBeGreaterThanOrEqual(3);

    const shinoda = podcasterRows.find((r) => r.podcaster.id === 'makiko-shinoda');
    expect(shinoda).toBeDefined();
    expect(shinoda!.role).toBe('guest-only');
    expect(shinoda!.guestEpisodeCount).toBeGreaterThanOrEqual(1);
    expect(shinoda!.guestPodcastCount).toBeGreaterThanOrEqual(1);
  });

  it('has no navigation link to ?admin or #admin from the public main view components', () => {
    const publicFiles = [
      'src/components/HeaderBar.tsx',
      'src/components/GraphCanvas.tsx',
      'src/components/DetailPopup.tsx',
      'src/components/detail/PodcastDetail.tsx',
      'src/components/detail/PodcasterDetail.tsx',
      'src/components/detail/LinkDetail.tsx',
      'src/components/detail/ShowLinks.tsx',
    ];
    for (const relPath of publicFiles) {
      const src = readFileSync(resolve(ROOT, relPath), 'utf-8');
      expect(src).not.toMatch(/[?#]admin\b/i);
      expect(src).not.toContain('AdminDashboard');
    }
  });
});
