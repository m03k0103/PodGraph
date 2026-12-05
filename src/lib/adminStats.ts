import type { GuestEpisode, Podcast, Podcaster } from '../types/schema';
import { buildPodcastGraph, buildPodcasterGraph } from './graphBuilder';

/**
 * 番組名をそのままポッドキャスター名として登録した「仮置きホスト」。
 * dataIntegrity.test.ts と同一の定義を共有する。
 */
export const KNOWN_PLACEHOLDER_HOST_IDS = new Set<string>([]);

export interface AdminSummaryStats {
  totalPodcasts: number;
  totalPodcasters: number;
  hostedPodcasterCount: number;
  guestOnlyPodcasterCount: number;
  formerOnlyPodcasterCount: number;
  placeholderPodcasterCount: number;
  totalEpisodes: number;
  podcastEdgeCount: number;
  podcasterEdgeCount: number;
  crawledPodcastCount: number;
  uncrawledPodcastCount: number;
  isolatedPodcastCount: number;
  isolatedPodcasterCount: number;
  latestCrawledAt: string | null;
  oldestCrawledAt: string | null;
  linkCoverage: {
    spotify: number;
    pocketCasts: number;
    applePodcasts: number;
    pody: number;
    x: number;
    podcasterX: number;
  };
}

export interface PodcastAdminRow {
  podcast: Podcast;
  mainHosts: Podcaster[];
  formerHosts: Podcaster[];
  mainHostCount: number;
  formerHostCount: number;
  connectedPodcastCount: number;
  regularConnectedCount: number;
  guestConnectedCount: number;
  incomingGuestEpisodeCount: number;
  outgoingGuestEpisodeCount: number;
  incomingGuestPodcastCount: number;
  outgoingGuestPodcastCount: number;
  totalRelatedEpisodeCount: number;
  lastCrawledAt: string | null;
  linkCount: number;
  hasPlaceholderHost: boolean;
  isIsolated: boolean;
}

export type PodcasterRoleBadge = 'active-host' | 'former-only' | 'guest-only';

export interface PodcasterAdminRow {
  podcaster: Podcaster;
  mainPodcasts: Podcast[];
  formerPodcasts: Podcast[];
  mainPodcastCount: number;
  formerPodcastCount: number;
  guestEpisodeCount: number;
  guestPodcastCount: number;
  coStarCount: number;
  regularCoStarCount: number;
  guestCoStarCount: number;
  hasX: boolean;
  role: PodcasterRoleBadge;
  isPlaceholder: boolean;
  isIsolated: boolean;
}

export interface AdminDashboardData {
  summary: AdminSummaryStats;
  podcastRows: PodcastAdminRow[];
  podcasterRows: PodcasterAdminRow[];
}

export function buildAdminDashboardData(
  podcasters: Podcaster[],
  podcasts: Podcast[],
  episodes: GuestEpisode[]
): AdminDashboardData {
  const podcasterMap = new Map(podcasters.map((p) => [p.id, p]));
  const podcastMap = new Map(podcasts.map((p) => [p.id, p]));

  const podcastGraph = buildPodcastGraph(podcasters, podcasts, episodes);
  const podcasterGraph = buildPodcasterGraph(podcasters, podcasts, episodes);

  // 番組ごとの接続集計（レギュラー兼任 / ゲスト往来）
  const podcastRegularNeighbors = new Map<string, Set<string>>();
  const podcastGuestNeighbors = new Map<string, Set<string>>();
  const podcastAllNeighbors = new Map<string, Set<string>>();

  for (const show of podcasts) {
    podcastRegularNeighbors.set(show.id, new Set());
    podcastGuestNeighbors.set(show.id, new Set());
    podcastAllNeighbors.set(show.id, new Set());
  }

  for (const link of podcastGraph.links) {
    podcastAllNeighbors.get(link.source)?.add(link.target);
    podcastAllNeighbors.get(link.target)?.add(link.source);
    if (link.sharedHostIds.length > 0) {
      podcastRegularNeighbors.get(link.source)?.add(link.target);
      podcastRegularNeighbors.get(link.target)?.add(link.source);
    }
    if (link.guestEpisodeIds.length > 0) {
      podcastGuestNeighbors.get(link.source)?.add(link.target);
      podcastGuestNeighbors.get(link.target)?.add(link.source);
    }
  }

  // 番組ごとのゲスト招致エピソード数（hostIdsOverride のみの MC 共演回は除外）
  const incomingEpisodesByPodcast = new Map<string, Set<string>>();
  for (const show of podcasts) incomingEpisodesByPodcast.set(show.id, new Set());
  for (const ep of episodes) {
    if (ep.guestIds.length > 0) {
      incomingEpisodesByPodcast.get(ep.podcastId)?.add(ep.id);
    }
  }

  // 人物ごとのゲスト出演エピソード数・ゲスト出演ポッドキャスト数（ユニーク番組数）
  const guestEpisodesByPerson = new Map<string, Set<string>>();
  const guestPodcastsByPerson = new Map<string, Set<string>>();
  for (const person of podcasters) {
    guestEpisodesByPerson.set(person.id, new Set());
    guestPodcastsByPerson.set(person.id, new Set());
  }
  for (const ep of episodes) {
    for (const guestId of ep.guestIds) {
      guestEpisodesByPerson.get(guestId)?.add(ep.id);
      guestPodcastsByPerson.get(guestId)?.add(ep.podcastId);
    }
  }

  // 全ポッドキャスター（ゲスト専用人物を含む）の共演者集計
  const personRegularCoStars = new Map<string, Set<string>>();
  const personGuestCoStars = new Map<string, Set<string>>();
  const personAllCoStars = new Map<string, Set<string>>();

  for (const person of podcasters) {
    personRegularCoStars.set(person.id, new Set());
    personGuestCoStars.set(person.id, new Set());
    personAllCoStars.set(person.id, new Set());
  }

  const addCoStarPair = (idA: string, idB: string, kind: 'regular' | 'guest') => {
    if (idA === idB || !podcasterMap.has(idA) || !podcasterMap.has(idB)) return;
    personAllCoStars.get(idA)?.add(idB);
    personAllCoStars.get(idB)?.add(idA);
    if (kind === 'regular') {
      personRegularCoStars.get(idA)?.add(idB);
      personRegularCoStars.get(idB)?.add(idA);
    } else {
      personGuestCoStars.get(idA)?.add(idB);
      personGuestCoStars.get(idB)?.add(idA);
    }
  };

  for (const show of podcasts) {
    if (show.id === 'media-talk') continue;
    const hosts = Array.from(new Set([...show.hostIds, ...(show.formerHostIds ?? [])]));
    for (let i = 0; i < hosts.length; i++) {
      for (let j = i + 1; j < hosts.length; j++) {
        addCoStarPair(hosts[i], hosts[j], 'regular');
      }
    }
  }

  for (const ep of episodes) {
    const show = podcastMap.get(ep.podcastId);
    if (!show) continue;
    if (ep.podcastId === 'media-talk' && (ep.hostIdsOverride?.length ?? 0) >= 2 && ep.guestIds.length === 0) {
      const hosts = Array.from(new Set(ep.hostIdsOverride ?? []));
      for (let i = 0; i < hosts.length; i++) {
        for (let j = i + 1; j < hosts.length; j++) {
          addCoStarPair(hosts[i], hosts[j], 'regular');
        }
      }
      continue;
    }

    const activeHosts = ep.hostIdsOverride ?? show.hostIds;
    const participants = Array.from(new Set([...activeHosts, ...ep.guestIds]));
    for (let i = 0; i < participants.length; i++) {
      for (let j = i + 1; j < participants.length; j++) {
        const pA = participants[i];
        const pB = participants[j];
        const isBothActiveHostOnly =
          activeHosts.includes(pA) &&
          activeHosts.includes(pB) &&
          !ep.guestIds.includes(pA) &&
          !ep.guestIds.includes(pB);
        if (isBothActiveHostOnly) continue;
        addCoStarPair(pA, pB, 'guest');
      }
    }
  }

  const podcastRows: PodcastAdminRow[] = podcasts.map((podcast) => {
    const mainHosts = podcast.hostIds
      .map((id) => podcasterMap.get(id))
      .filter((p): p is Podcaster => Boolean(p));
    const formerHosts = (podcast.formerHostIds ?? [])
      .map((id) => podcasterMap.get(id))
      .filter((p): p is Podcaster => Boolean(p));

    const incomingSet = incomingEpisodesByPodcast.get(podcast.id) ?? new Set<string>();
    const incomingPodcastSet = new Set<string>();
    const outgoingSet = new Set<string>();
    const outgoingPodcastSet = new Set<string>();
    for (const ep of episodes) {
      if (ep.podcastId === podcast.id) {
        for (const guestId of ep.guestIds) {
          for (const guestShow of podcasts) {
            if (guestShow.id !== podcast.id && guestShow.hostIds.includes(guestId)) {
              incomingPodcastSet.add(guestShow.id);
            }
          }
        }
        continue;
      }
      if (ep.guestIds.some((gId) => podcast.hostIds.includes(gId))) {
        outgoingSet.add(ep.id);
        outgoingPodcastSet.add(ep.podcastId);
      }
    }

    const connectedPodcastCount = podcastAllNeighbors.get(podcast.id)?.size ?? 0;
    const regularConnectedCount = podcastRegularNeighbors.get(podcast.id)?.size ?? 0;
    const guestConnectedCount = podcastGuestNeighbors.get(podcast.id)?.size ?? 0;

    const linkCount = [
      podcast.links.spotify,
      podcast.links.pocketCasts,
      podcast.links.applePodcasts,
      podcast.links.pody,
      podcast.links.x,
    ].filter(Boolean).length;

    const hasPlaceholderHost = podcast.hostIds.some((id) =>
      KNOWN_PLACEHOLDER_HOST_IDS.has(id)
    );

    return {
      podcast,
      mainHosts,
      formerHosts,
      mainHostCount: mainHosts.length,
      formerHostCount: formerHosts.length,
      connectedPodcastCount,
      regularConnectedCount,
      guestConnectedCount,
      incomingGuestEpisodeCount: incomingSet.size,
      outgoingGuestEpisodeCount: outgoingSet.size,
      incomingGuestPodcastCount: incomingPodcastSet.size,
      outgoingGuestPodcastCount: outgoingPodcastSet.size,
      totalRelatedEpisodeCount: incomingSet.size + outgoingSet.size,
      lastCrawledAt: podcast.lastCrawledAt ?? null,
      linkCount,
      hasPlaceholderHost,
      isIsolated: connectedPodcastCount === 0,
    };
  });

  const podcasterRows: PodcasterAdminRow[] = podcasters.map((podcaster) => {
    const mainPodcasts = podcasts.filter((p) => p.hostIds.includes(podcaster.id));
    const formerPodcasts = podcasts.filter((p) =>
      p.formerHostIds?.includes(podcaster.id)
    );
    const role: PodcasterRoleBadge =
      mainPodcasts.length > 0
        ? 'active-host'
        : formerPodcasts.length > 0
          ? 'former-only'
          : 'guest-only';

    const coStarCount = personAllCoStars.get(podcaster.id)?.size ?? 0;

    return {
      podcaster,
      mainPodcasts,
      formerPodcasts,
      mainPodcastCount: mainPodcasts.length,
      formerPodcastCount: formerPodcasts.length,
      guestEpisodeCount: guestEpisodesByPerson.get(podcaster.id)?.size ?? 0,
      guestPodcastCount: guestPodcastsByPerson.get(podcaster.id)?.size ?? 0,
      coStarCount,
      regularCoStarCount: personRegularCoStars.get(podcaster.id)?.size ?? 0,
      guestCoStarCount: personGuestCoStars.get(podcaster.id)?.size ?? 0,
      hasX: Boolean(podcaster.links?.x),
      role,
      isPlaceholder: KNOWN_PLACEHOLDER_HOST_IDS.has(podcaster.id),
      isIsolated: coStarCount === 0,
    };
  });

  const crawledDates = podcasts
    .map((p) => p.lastCrawledAt)
    .filter((d): d is string => Boolean(d))
    .sort();

  const summary: AdminSummaryStats = {
    totalPodcasts: podcasts.length,
    totalPodcasters: podcasters.length,
    hostedPodcasterCount: podcasterRows.filter((r) => r.role !== 'guest-only').length,
    guestOnlyPodcasterCount: podcasterRows.filter((r) => r.role === 'guest-only').length,
    formerOnlyPodcasterCount: podcasterRows.filter((r) => r.role === 'former-only').length,
    placeholderPodcasterCount: podcasterRows.filter((r) => r.isPlaceholder).length,
    totalEpisodes: episodes.length,
    podcastEdgeCount: podcastGraph.links.length,
    podcasterEdgeCount: podcasterGraph.links.length,
    crawledPodcastCount: crawledDates.length,
    uncrawledPodcastCount: podcasts.length - crawledDates.length,
    isolatedPodcastCount: podcastRows.filter((r) => r.isIsolated).length,
    isolatedPodcasterCount: podcasterRows.filter((r) => r.isIsolated).length,
    latestCrawledAt: crawledDates.length > 0 ? crawledDates[crawledDates.length - 1] : null,
    oldestCrawledAt: crawledDates.length > 0 ? crawledDates[0] : null,
    linkCoverage: {
      spotify: podcasts.filter((p) => Boolean(p.links.spotify)).length,
      pocketCasts: podcasts.filter((p) => Boolean(p.links.pocketCasts)).length,
      applePodcasts: podcasts.filter((p) => Boolean(p.links.applePodcasts)).length,
      pody: podcasts.filter((p) => Boolean(p.links.pody)).length,
      x: podcasts.filter((p) => Boolean(p.links.x)).length,
      podcasterX: podcasters.filter((p) => Boolean(p.links?.x)).length,
    },
  };

  return {
    summary,
    podcastRows,
    podcasterRows,
  };
}
