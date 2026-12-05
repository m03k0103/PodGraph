/**
 * クロール CLI 共通ライブラリ（HTTP キャッシュ・RSS 解析・外部ソース・データ入出力）
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { GuestEpisode, Podcast, Podcaster } from '../../src/types/schema';
import type { MatchRules } from '../../src/lib/guestMatcher';

export const ROOT = process.cwd();
export const DATA_DIR = path.join(ROOT, 'src/data');
export const CACHE_DIR = path.join(ROOT, '.crawl-cache');
export const SESSION_PATH = path.join(CACHE_DIR, 'session.json');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

// ---------------------------------------------------------------- data I/O

export interface Dataset {
  podcasters: Podcaster[];
  podcasts: Podcast[];
  episodes: GuestEpisode[];
}

function readJson<T>(file: string): T {
  return JSON.parse(fs.readFileSync(file, 'utf-8')) as T;
}

function writeJson(file: string, value: unknown): void {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', 'utf-8');
  fs.renameSync(tmp, file);
}

export function loadData(): Dataset {
  return {
    podcasters: readJson(path.join(DATA_DIR, 'podcasters.json')),
    podcasts: readJson(path.join(DATA_DIR, 'podcasts.json')),
    episodes: readJson(path.join(DATA_DIR, 'episodes.json')),
  };
}

export function saveData(data: Dataset): void {
  writeJson(path.join(DATA_DIR, 'podcasters.json'), data.podcasters);
  writeJson(path.join(DATA_DIR, 'podcasts.json'), data.podcasts);
  writeJson(path.join(DATA_DIR, 'episodes.json'), data.episodes);
}

export function loadRules(): MatchRules {
  return readJson(path.join(ROOT, 'scripts/crawl/match-rules.json'));
}

// ---------------------------------------------------------------- session

export type CandidateStatus = 'approved' | 'pending' | 'rejected';

export interface SessionCandidate {
  key: string;
  podcastId: string;
  title: string;
  publishedAt: string;
  guestIds: string[];
  confidence: 'high' | 'medium' | 'low';
  evidence: string[];
  source: 'scan' | 'reverse';
  status: CandidateStatus;
  spotify?: string;
  applePodcasts?: string;
  note?: string;
}

export interface NewShowCandidate {
  appleId: string;
  title: string;
  personIds: string[];
  episodes: { title: string; publishedAt: string; appleUrl?: string }[];
}

export interface Session {
  candidates: SessionCandidate[];
  newShows: NewShowCandidate[];
  scanned: string[];
  reversedPeople: string[];
  crawlCompleted: string[];
}

export function loadSession(): Session {
  if (!fs.existsSync(SESSION_PATH)) {
    return { candidates: [], newShows: [], scanned: [], reversedPeople: [], crawlCompleted: [] };
  }
  const raw = readJson<Partial<Session>>(SESSION_PATH);
  return {
    candidates: raw.candidates ?? [],
    newShows: raw.newShows ?? [],
    scanned: raw.scanned ?? [],
    reversedPeople: raw.reversedPeople ?? [],
    crawlCompleted: raw.crawlCompleted ?? [],
  };
}

export function saveSession(session: Session): void {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  writeJson(SESSION_PATH, session);
}

// ---------------------------------------------------------------- text utils

export function norm(text: string): string {
  return text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\u3000・･\-_.,!?「」『』()（）〜~#＃:：|｜/／【】\[\]]/g, '');
}

export function toJstDate(input: string): string | null {
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
}

export function spotifyEpisodeId(url: string | undefined): string | null {
  return url?.match(/\/episode\/([A-Za-z0-9]+)/)?.[1] ?? null;
}

export function appleShowId(url: string | undefined): string | null {
  return url?.match(/\/id(\d+)/)?.[1] ?? null;
}

export function truncate(text: string, max: number): string {
  const t = text.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** 文字 bigram の Dice 係数（タイトル照合用） */
export function similarity(a: string, b: string): number {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const grams = (s: string) => {
    const m = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) m.set(s.slice(i, i + 2), (m.get(s.slice(i, i + 2)) ?? 0) + 1);
    return m;
  };
  const gx = grams(x);
  const gy = grams(y);
  let overlap = 0;
  for (const [g, c] of gx) overlap += Math.min(c, gy.get(g) ?? 0);
  return (2 * overlap) / Math.max(1, x.length - 1 + (y.length - 1));
}

// ---------------------------------------------------------------- HTTP (cache + rate limit)

export class RateLimitError extends Error {}

const lastHit = new Map<string, number>();

async function politeWait(url: string, intervalMs = 600): Promise<void> {
  const host = new URL(url).host;
  const wait = (lastHit.get(host) ?? 0) + intervalMs - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastHit.set(host, Date.now());
}

export async function fetchText(
  url: string,
  { ttlHours = 24, headers = {} as Record<string, string> } = {}
): Promise<string> {
  const file = path.join(CACHE_DIR, 'http', createHash('sha1').update(url).digest('hex'));
  if (ttlHours > 0 && fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < ttlHours * 3600_000) {
    return fs.readFileSync(file, 'utf-8');
  }
  await politeWait(url);
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'ja,en;q=0.8', ...headers } });
  if (res.status === 403 || res.status === 429) {
    throw new RateLimitError(`${res.status} ${url} — 取得を中止しました（時間をおいて再実行してください）`);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  const text = await res.text();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf-8');
  return text;
}

export async function fetchJson<T>(url: string, opts?: Parameters<typeof fetchText>[1]): Promise<T> {
  return JSON.parse(await fetchText(url, opts)) as T;
}

// ---------------------------------------------------------------- RSS

export interface RssItem {
  title: string;
  publishedAt: string | null;
  description: string;
  link?: string;
}

function decodeEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(lt|gt|quot|apos|nbsp|amp);/g, (_, n) => ({ lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', amp: '&' })[n as string]!);
}

function stripHtml(s: string): string {
  return decodeEntities(decodeEntities(s).replace(/<br\s*\/?>|<\/p>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function tag(xml: string, name: string): string {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1] : '';
}

export function parseRss(xml: string): RssItem[] {
  const items: RssItem[] = [];
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const block = m[0];
    const desc = [tag(block, 'description'), tag(block, 'itunes:summary'), tag(block, 'content:encoded')]
      .map(stripHtml)
      .sort((a, b) => b.length - a.length)[0];
    items.push({
      title: stripHtml(tag(block, 'title')),
      publishedAt: toJstDate(stripHtml(tag(block, 'pubDate'))),
      description: desc ?? '',
      link: stripHtml(tag(block, 'link')) || undefined,
    });
  }
  return items;
}

// ---------------------------------------------------------------- iTunes / Pocket Casts / Pody / Spotify

export interface ItunesShow {
  collectionId: number;
  collectionName: string;
  artistName: string;
  feedUrl?: string;
  collectionViewUrl: string;
  artworkUrl600?: string;
}

export interface ItunesEpisode {
  trackName: string;
  description?: string;
  shortDescription?: string;
  releaseDate: string;
  collectionId: number;
  collectionName: string;
  trackViewUrl?: string;
}

export async function itunesLookup(appleId: string): Promise<ItunesShow | null> {
  const r = await fetchJson<{ results: ItunesShow[] }>(
    `https://itunes.apple.com/lookup?id=${appleId}&country=JP&entity=podcast`,
    { ttlHours: 168 }
  );
  return r.results[0] ?? null;
}

export async function itunesSearchShows(term: string): Promise<ItunesShow[]> {
  const q = encodeURIComponent(term);
  const r = await fetchJson<{ results: ItunesShow[] }>(
    `https://itunes.apple.com/search?term=${q}&media=podcast&entity=podcast&country=JP&limit=5`
  );
  return r.results;
}

export async function itunesShowEpisodes(appleId: string): Promise<ItunesEpisode[]> {
  const r = await fetchJson<{ results: (ItunesEpisode & { wrapperType: string; kind?: string })[] }>(
    `https://itunes.apple.com/lookup?id=${appleId}&country=JP&entity=podcastEpisode&limit=200`
  );
  return r.results.filter((x) => x.kind === 'podcast-episode');
}

export async function itunesSearchEpisodes(term: string): Promise<ItunesEpisode[]> {
  const q = encodeURIComponent(term);
  const r = await fetchJson<{ results: ItunesEpisode[] }>(
    `https://itunes.apple.com/search?term=${q}&media=podcast&entity=podcastEpisode&country=JP&limit=200`
  );
  return r.results;
}

export function appleArtwork600(url: string | undefined): string | undefined {
  return url?.replace(/\/\d+x\d+bb\.(jpg|png|jpeg)$/i, '/600x600bb.jpg');
}

export async function pocketCastsUrl(appleId: string): Promise<string | undefined> {
  const url = `https://pca.st/itunes/${appleId}`;
  await politeWait(url);
  const res = await fetch(url, { redirect: 'manual', headers: { 'User-Agent': UA } });
  const loc = res.headers.get('location') ?? undefined;
  return loc && /^https:\/\/(pocketcasts\.com|pca\.st)\//.test(loc) && !loc.includes('/itunes/') ? loc : undefined;
}

export interface PodyShow {
  id: string;
  title: string;
  url: string;
}

/** Pody の番組一覧（7日キャッシュ） */
export async function podyIndex(): Promise<PodyShow[]> {
  const file = path.join(CACHE_DIR, 'pody-index.json');
  if (fs.existsSync(file) && Date.now() - fs.statSync(file).mtimeMs < 7 * 86400_000) return readJson(file);
  const pat = /href="\/player\/([A-Za-z0-9_-]+)"[^>]*>[\s\S]*?<img[^>]*?alt="([^"]*)"/g;
  const map = new Map<string, string>();
  const first = await fetchText('https://pody.jp/podcasts?page=1', { ttlHours: 0 });
  const maxPage = Math.max(1, ...[...first.matchAll(/\/podcasts\?page=(\d+)/g)].map((m) => Number(m[1])));
  for (let page = 1; page <= maxPage; page++) {
    const body = page === 1 ? first : await fetchText(`https://pody.jp/podcasts?page=${page}`, { ttlHours: 0 });
    for (const m of body.matchAll(pat)) if (!map.has(m[1])) map.set(m[1], decodeEntities(m[2]).trim());
  }
  const list = [...map].map(([id, title]) => ({ id, title, url: `https://pody.jp/player/${id}` }));
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  writeJson(file, list);
  return list;
}

export async function spotifyOembedTitle(url: string): Promise<string | null> {
  try {
    const r = await fetchJson<{ title?: string }>(`https://open.spotify.com/oembed?url=${encodeURIComponent(url)}`, {
      ttlHours: 720,
    });
    return r.title ? decodeEntities(r.title).trim() : null;
  } catch (e) {
    if (e instanceof RateLimitError) throw e;
    return null;
  }
}

/** Spotify embed ページから番組の正式タイトルを取得（認証不要・720h キャッシュ） */
export async function spotifyEmbedShowTitle(showId: string): Promise<string | null> {
  try {
    const html = await fetchText(`https://open.spotify.com/embed/show/${showId}`, { ttlHours: 720 });
    const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
    if (!m) return null;
    const data = JSON.parse(m[1]) as {
      props?: { pageProps?: { state?: { data?: { entity?: { type?: string; name?: string; subtitle?: string } } } } };
    };
    const ent = data.props?.pageProps?.state?.data?.entity;
    if (!ent) return null;
    const title = ent.type === 'episode' ? ent.subtitle : ent.name;
    return title ? decodeEntities(title).trim() : null;
  } catch (e) {
    if (e instanceof RateLimitError) throw e;
    return null;
  }
}
