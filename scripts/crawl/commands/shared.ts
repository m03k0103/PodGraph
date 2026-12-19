import { getTodayJst } from '../../../src/lib/date';
import type { PersonMatch } from '../../../src/lib/guestMatcher';
import type { Podcast } from '../../../src/types/schema';
import {
  appleShowId,
  fetchText,
  itunesLookup,
  loadSession,
  norm,
  parseRss,
  spotifyEpisodeId,
  type Dataset,
  type SessionCandidate,
} from '../lib';

export const today = () => getTodayJst();
export const out = (line = '') => process.stdout.write(line + '\n');

export function hostsOf(data: Dataset, podcastId: string): string[] {
  const p = data.podcasts.find((x) => x.id === podcastId);
  return [...(p?.hostIds ?? []), ...(p?.formerHostIds ?? [])];
}

/** 既に episodes.json にある回か（同番組で タイトル一致 / Spotify ID 一致） */
export function isRegistered(
  data: Dataset,
  podcastId: string,
  title: string,
  _publishedAt: string,
  spotify?: string
): boolean {
  const sid = spotifyEpisodeId(spotify);
  const t = norm(title);
  return data.episodes.some(
    (e) =>
      (sid && spotifyEpisodeId(e.links.spotify) === sid) ||
      (e.podcastId === podcastId && norm(e.title) === t)
  );
}

export function candidateKey(podcastId: string, title: string, publishedAt: string): string {
  return `${podcastId}|${publishedAt}|${norm(title).slice(0, 40)}`;
}

export function addCandidate(
  session: ReturnType<typeof loadSession>,
  c: Omit<SessionCandidate, 'key' | 'status'>,
  autoApprove: boolean
): boolean {
  const key = candidateKey(c.podcastId, c.title, c.publishedAt);
  const existing = session.candidates.find((x) => x.key === key);
  if (existing) {
    existing.guestIds = [...new Set([...existing.guestIds, ...c.guestIds])];
    return false;
  }
  session.candidates.push({
    ...c,
    key,
    status: autoApprove && c.confidence === 'high' ? 'approved' : 'pending',
  });
  return true;
}

export function describeMatches(matches: PersonMatch[]): string[] {
  return matches.map((m) => `${m.personId}[${m.confidence}] ${m.evidence}`);
}

export async function rssItemsFor(podcast: Podcast) {
  const appleId = appleShowId(podcast.links.applePodcasts);
  if (!appleId) return null;
  const show = await itunesLookup(appleId);
  if (!show?.feedUrl) return null;
  return parseRss(await fetchText(show.feedUrl));
}
