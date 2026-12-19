import podcastersData from './podcasters.json';
import podcastsData from './podcasts.json';
import episodesData from './episodes.json';
import { getHostedPodcasters } from '../lib/graphBuilder';
import type { GuestEpisode, Podcast, Podcaster } from '../types/schema';

export const podcasters = podcastersData as Podcaster[];
export const podcasts = podcastsData as Podcast[];
export const episodes = episodesData as GuestEpisode[];
export const hostedPodcasters = getHostedPodcasters(podcasters, podcasts);

export const podcasterMap = new Map<string, Podcaster>(
  podcasters.map((p) => [p.id, p])
);

export const hostedPodcasterMap = new Map<string, Podcaster>(
  hostedPodcasters.map((p) => [p.id, p])
);

export const podcastMap = new Map<string, Podcast>(
  podcasts.map((p) => [p.id, p])
);

export const episodeMap = new Map<string, GuestEpisode>(
  episodes.map((e) => [e.id, e])
);

/**
 * 各ポッドキャスターがメインMCまたは元MCとして紐づく先頭の番組ID。
 * （番組モードでのノードフォーカス解決用 O(1) ルックアップ）
 */
export const podcasterPrimaryShowIdMap = new Map<string, string>();
for (const show of podcasts) {
  for (const hostId of show.hostIds) {
    if (!podcasterPrimaryShowIdMap.has(hostId)) {
      podcasterPrimaryShowIdMap.set(hostId, show.id);
    }
  }
  for (const formerId of show.formerHostIds ?? []) {
    if (!podcasterPrimaryShowIdMap.has(formerId)) {
      podcasterPrimaryShowIdMap.set(formerId, show.id);
    }
  }
}
