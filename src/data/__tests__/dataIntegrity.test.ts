import { describe, expect, it } from 'vitest';
import podcastersData from '../podcasters.json';
import podcastsData from '../podcasts.json';
import episodesData from '../episodes.json';
import { KNOWN_PLACEHOLDER_HOST_IDS } from '../../lib/adminStats';
import { getTodayJst } from '../../lib/date';
import type { GuestEpisode, Podcast, Podcaster } from '../../types/schema';

const podcasters = podcastersData as Podcaster[];
const podcasts = podcastsData as Podcast[];
const episodes = episodesData as GuestEpisode[];

describe('data integrity', () => {
  it('すべての podcaster / podcast / episode の ID が一意である', () => {
    const podcasterIds = podcasters.map((p) => p.id);
    expect(new Set(podcasterIds).size).toBe(podcasterIds.length);

    const podcastIds = podcasts.map((p) => p.id);
    expect(new Set(podcastIds).size).toBe(podcastIds.length);

    const episodeIds = episodes.map((e) => e.id);
    expect(new Set(episodeIds).size).toBe(episodeIds.length);
  });

  it('podcasts.json の hostIds / formerHostIds がすべて podcasters.json に存在する', () => {
    const podcasterIdSet = new Set(podcasters.map((p) => p.id));

    for (const show of podcasts) {
      expect(show.hostIds.length).toBeGreaterThan(0);
      for (const id of show.hostIds) {
        expect(podcasterIdSet.has(id)).toBe(true);
      }
      for (const id of show.formerHostIds ?? []) {
        expect(podcasterIdSet.has(id)).toBe(true);
      }
    }
  });

  it('episodes.json の podcastId / guestIds / hostIdsOverride がすべて参照先に存在する', () => {
    const podcasterIdSet = new Set(podcasters.map((p) => p.id));
    const podcastIdSet = new Set(podcasts.map((p) => p.id));

    for (const ep of episodes) {
      expect(podcastIdSet.has(ep.podcastId)).toBe(true);
      for (const id of ep.guestIds) {
        expect(podcasterIdSet.has(id)).toBe(true);
      }
      for (const id of ep.hostIdsOverride ?? []) {
        expect(podcasterIdSet.has(id)).toBe(true);
      }
    }
  });

  it('すべてのリンクURLが有効な https:// URL である', () => {
    for (const person of podcasters) {
      if (person.links?.x) {
        expect(person.links.x).toMatch(/^https:\/\//);
      }
    }
    for (const show of podcasts) {
      if (show.links.spotify) {
        expect(show.links.spotify).toMatch(/^https:\/\//);
      }
      if (show.links.pocketCasts) {
        expect(show.links.pocketCasts).toMatch(/^https:\/\//);
      }
      if (show.links.applePodcasts) {
        expect(show.links.applePodcasts).toMatch(/^https:\/\//);
      }
      if (show.links.pody) {
        expect(show.links.pody).toMatch(/^https:\/\//);
      }
      if (show.links.x) {
        expect(show.links.x).toMatch(/^https:\/\//);
      }
      expect(Boolean(show.links.spotify || show.links.pocketCasts || show.links.applePodcasts)).toBe(true);
    }
    for (const ep of episodes) {
      if (ep.links.spotify) {
        expect(ep.links.spotify).toMatch(/^https:\/\//);
      }
      if (ep.links.pocketCasts) {
        expect(ep.links.pocketCasts).toMatch(/^https:\/\//);
      }
      if (ep.links.applePodcasts) {
        expect(ep.links.applePodcasts).toMatch(/^https:\/\//);
      }
      expect(Boolean(ep.links.spotify || ep.links.pocketCasts || ep.links.applePodcasts)).toBe(true);
    }
  });

  it('podcasts.json のすべての番組に有効なアートワークURL (imageUrl) が設定されている', () => {
    for (const show of podcasts) {
      expect(typeof show.imageUrl).toBe('string');
      expect(show.imageUrl).toMatch(/^https:\/\//);
    }
  });
});

/** 表記ゆれ（全角半角・空白・記号）を吸収した比較用文字列 */
function normalizeForCompare(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s・･\-_.,!?「」『』()〜~]/g, '');
}

function spotifyEpisodeId(url: string | undefined): string | null {
  const m = url?.match(/\/episode\/([A-Za-z0-9]+)/);
  return m ? m[1] : null;
}

/** 番組名と名前が重なるが、実在の人物・コンビとして正しい登録 */
const LEGITIMATE_NAME_IN_TITLE_IDS = new Set(['alco-peace', 'daniel-takeda']);

describe('data quality (crawl regression guards)', () => {
  it('同じ Spotify エピソードが二重登録されていない', () => {
    const seen = new Map<string, string>();
    const duplicates: string[] = [];
    for (const ep of episodes) {
      const sid = spotifyEpisodeId(ep.links.spotify);
      if (!sid) continue;
      const prev = seen.get(sid);
      if (prev) duplicates.push(`${prev} / ${ep.id}`);
      seen.set(sid, ep.id);
    }
    expect(duplicates).toEqual([]);
  });

  it('ゲストが空でない（MC同士の共演回 hostIdsOverride≥2 を除く）・重複なし・ホスト本人を含まない', () => {
    const podcastById = new Map(podcasts.map((p) => [p.id, p]));
    const problems: string[] = [];
    for (const ep of episodes) {
      const isCohostEpisode = (ep.hostIdsOverride?.length ?? 0) >= 2;
      if (ep.guestIds.length === 0 && !isCohostEpisode) problems.push(`${ep.id}: guestIds が空`);
      if (new Set(ep.guestIds).size !== ep.guestIds.length) problems.push(`${ep.id}: guestIds 重複`);
      const hosts = ep.hostIdsOverride ?? podcastById.get(ep.podcastId)?.hostIds ?? [];
      const selfGuest = ep.guestIds.filter((id) => hosts.includes(id));
      if (selfGuest.length > 0) problems.push(`${ep.id}: ホストがゲストに含まれる ${selfGuest.join(',')}`);
    }
    expect(problems).toEqual([]);
  });

  it('番組名をそのままポッドキャスター名にした仮置きホストが新たに増えていない', () => {
    const GENERIC_SUFFIX = /^(podcast|news|radio|fm|ラジオ|ポッドキャスト|ニュースレター|channel|チャンネル)$/i;
    const suspects: string[] = [];
    for (const person of podcasters) {
      if (LEGITIMATE_NAME_IN_TITLE_IDS.has(person.id)) continue;
      const name = normalizeForCompare(person.name);
      const hostedTitles = podcasts.filter((p) => p.hostIds.includes(person.id)).map((p) => p.title);
      const looksLikeShowName = hostedTitles.some((title) => {
        if (normalizeForCompare(title) === name) return true;
        // 「アップデート 〜しぶさわくんFM〜」「○○ by ど素人ホテル再建計画」のような副題・by 句と一致
        const segments = title.split(/[〜~|｜:：—–/／()（）「」『』]|\sby\s/i).map(normalizeForCompare);
        if (segments.includes(name)) return true;
        // 「UNPLUGGED PODCAST」「LISTEN NEWS」のような 名前 + 汎用語
        const words = title.normalize('NFKC').trim().split(/\s+/);
        return (
          words.length >= 2 &&
          normalizeForCompare(words.slice(0, -1).join('')) === name &&
          GENERIC_SUFFIX.test(words[words.length - 1])
        );
      });
      if (looksLikeShowName && !KNOWN_PLACEHOLDER_HOST_IDS.has(person.id)) {
        suspects.push(`${person.id} (${person.name})`);
      }
    }
    expect(suspects).toEqual([]);
  });

  it('仮置きホスト一覧に、すでに解消済みの ID が残っていない', () => {
    const ids = new Set(podcasters.map((p) => p.id));
    expect([...KNOWN_PLACEHOLDER_HOST_IDS].filter((id) => !ids.has(id))).toEqual([]);
  });

  it('名前・別名が複数のポッドキャスターで衝突していない', () => {
    const owners = new Map<string, Set<string>>();
    for (const person of podcasters) {
      for (const term of [person.name, ...(person.aliases ?? [])]) {
        const key = normalizeForCompare(term);
        if (!key) continue;
        if (!owners.has(key)) owners.set(key, new Set());
        owners.get(key)!.add(person.id);
      }
    }
    const collisions = [...owners.entries()]
      .filter(([, ids]) => ids.size > 1)
      .map(([key, ids]) => `${key}: ${[...ids].join(', ')}`);
    expect(collisions).toEqual([]);
  });

  it('どの番組・エピソードからも参照されないポッドキャスターがいない', () => {
    const used = new Set<string>();
    for (const show of podcasts) {
      show.hostIds.forEach((id) => used.add(id));
      show.formerHostIds?.forEach((id) => used.add(id));
    }
    for (const ep of episodes) {
      ep.guestIds.forEach((id) => used.add(id));
      ep.hostIdsOverride?.forEach((id) => used.add(id));
    }
    expect(podcasters.filter((p) => !used.has(p.id)).map((p) => p.id)).toEqual([]);
  });

  it('publishedAt / lastCrawledAt が YYYY-MM-DD 形式で未来日でない', () => {
    const today = getTodayJst();
    const bad: string[] = [];
    for (const ep of episodes) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ep.publishedAt) || ep.publishedAt > today) {
        bad.push(`${ep.id}: ${ep.publishedAt}`);
      }
    }
    for (const show of podcasts) {
      if (show.lastCrawledAt && (!/^\d{4}-\d{2}-\d{2}$/.test(show.lastCrawledAt) || show.lastCrawledAt > today)) {
        bad.push(`${show.id}: ${show.lastCrawledAt}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('podcasts.json 内で Spotify / Apple Podcasts / Pocket Casts / Pody の URL・ID が重複していない', () => {
    const checkUnique = (
      label: string,
      extractKey: (p: Podcast) => string | null | undefined
    ) => {
      const seen = new Map<string, string>();
      const dups: string[] = [];
      for (const show of podcasts) {
        const key = extractKey(show);
        if (!key) continue;
        const prev = seen.get(key);
        if (prev) dups.push(`${label}:${key} (${prev} / ${show.id})`);
        else seen.set(key, show.id);
      }
      return dups;
    };

    const duplicates = [
      ...checkUnique('spotifyShowUrl', (p) => p.links.spotify?.match(/\/show\/([A-Za-z0-9]+)/)?.[1]),
      ...checkUnique('spotifyShowId', (p) => p.spotifyShowId),
      ...checkUnique('applePodcastsId', (p) => p.links.applePodcasts?.match(/\/id(\d+)/)?.[1]),
      ...checkUnique('pocketCasts', (p) => p.links.pocketCasts?.replace(/\?.*$/, '')),
      ...checkUnique('pody', (p) => p.links.pody?.replace(/\?.*$/, '')),
    ];
    expect(duplicates).toEqual([]);
  });

  it('podcasts.json の links.spotify と spotifyShowId が一致し、正規の URL 形式である', () => {
    const PLAYLIST_ALLOWED_SHOW_IDS = new Set(['giin-ni-nandemo']);
    const problems: string[] = [];
    for (const show of podcasts) {
      if (show.links.spotify) {
        if (PLAYLIST_ALLOWED_SHOW_IDS.has(show.id)) {
          if (!/^https:\/\/open\.spotify\.com\/(show|playlist)\/[A-Za-z0-9]{22}$/.test(show.links.spotify)) {
            problems.push(`${show.id}: 不正な Spotify URL (${show.links.spotify})`);
          }
          continue;
        }
        const m = show.links.spotify.match(/^https:\/\/open\.spotify\.com\/show\/([A-Za-z0-9]{22})$/);
        if (!m) {
          problems.push(`${show.id}: 不正な Spotify Show URL (${show.links.spotify})`);
        } else if (show.spotifyShowId !== m[1]) {
          problems.push(`${show.id}: links.spotify (${m[1]}) と spotifyShowId (${show.spotifyShowId ?? '未設定'}) が不一致`);
        }
      } else if (show.spotifyShowId) {
        problems.push(`${show.id}: spotifyShowId のみ設定され links.spotify が未設定`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('episodes.json の links.spotify がすべて正規の open.spotify.com/episode/<22文字> 形式である', () => {
    const bad = episodes
      .filter((ep) => ep.links.spotify && !/^https:\/\/open\.spotify\.com\/episode\/[A-Za-z0-9]{22}$/.test(ep.links.spotify))
      .map((ep) => `${ep.id}: ${ep.links.spotify}`);
    expect(bad).toEqual([]);
  });

  it('podcasters.json 内で個人 X アカウント (links.x) が複数人物で重複していない', () => {
    const seen = new Map<string, string>();
    const dups: string[] = [];
    for (const person of podcasters) {
      const x = person.links?.x?.toLowerCase().replace(/\/$/, '');
      if (!x) continue;
      const prev = seen.get(x);
      if (prev) dups.push(`${x} (${prev} / ${person.id})`);
      else seen.set(x, person.id);
    }
    expect(dups).toEqual([]);
  });
});
