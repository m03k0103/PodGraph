/**
 * PodGraph クロール CLI
 *
 *   npm run crawl -- <command> [...args]
 *
 * 出力は「エージェントが読む前提」で最小限の行数に抑える。生の RSS / JSON は表示しない。
 * 詳細手順: .agents/skills/podgraph-crawl/SKILL.md
 */
import { buildTermIndex, matchPeople, overallConfidence, type PersonMatch } from '../src/lib/guestMatcher';
import type { GuestEpisode, Podcast } from '../src/types/schema';
import {
  RateLimitError,
  appleArtwork600,
  appleShowId,
  fetchText,
  itunesLookup,
  itunesSearchEpisodes,
  itunesSearchShows,
  itunesShowEpisodes,
  loadData,
  loadRules,
  loadSession,
  norm,
  parseRss,
  pocketCastsUrl,
  podyIndex,
  saveData,
  saveSession,
  similarity,
  spotifyEmbedShowTitle,
  spotifyEpisodeId,
  spotifyOembedTitle,
  toJstDate,
  truncate,
  type Dataset,
  type SessionCandidate,
} from './crawl/lib';

const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
const out = (line = '') => process.stdout.write(line + '\n');

function hostsOf(data: Dataset, podcastId: string): string[] {
  const p = data.podcasts.find((x) => x.id === podcastId);
  return [...(p?.hostIds ?? []), ...(p?.formerHostIds ?? [])];
}

/** 既に episodes.json にある回か（同番組で タイトル一致 / Spotify ID 一致） */
function isRegistered(data: Dataset, podcastId: string, title: string, _publishedAt: string, spotify?: string): boolean {
  const sid = spotifyEpisodeId(spotify);
  const t = norm(title);
  return data.episodes.some(
    (e) =>
      (sid && spotifyEpisodeId(e.links.spotify) === sid) ||
      (e.podcastId === podcastId && norm(e.title) === t)
  );
}

function candidateKey(podcastId: string, title: string, publishedAt: string): string {
  return `${podcastId}|${publishedAt}|${norm(title).slice(0, 40)}`;
}

function addCandidate(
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
  session.candidates.push({ ...c, key, status: autoApprove && c.confidence === 'high' ? 'approved' : 'pending' });
  return true;
}

function describeMatches(matches: PersonMatch[]): string[] {
  return matches.map((m) => `${m.personId}[${m.confidence}] ${m.evidence}`);
}

// ================================================================ commands

/** find <text>: 人物・番組を名前/別名/タイトルで検索（JSON を開かずに ID を調べる） */
function cmdFind(args: string[]): void {
  const q = norm(args.join(' '));
  if (!q) throw new Error('検索語を指定してください');
  const data = loadData();
  for (const p of data.podcasters) {
    if ([p.name, ...(p.aliases ?? [])].some((t) => norm(t).includes(q))) {
      const shows = data.podcasts.filter((s) => s.hostIds.includes(p.id)).map((s) => s.id);
      const guest = data.episodes.filter((e) => e.guestIds.includes(p.id)).length;
      out(`person  ${p.id}  ${p.name}  x=${p.links?.x ?? '-'}  hosts=[${shows.join(',')}]  guestEp=${guest}`);
    }
  }
  for (const s of data.podcasts) {
    if (norm(s.title).includes(q) || s.id.includes(q)) {
      const links = Object.keys(s.links).join(',');
      out(`podcast ${s.id}  ${truncate(s.title, 40)}  hosts=[${s.hostIds.join(',')}]  links=${links}  crawled=${s.lastCrawledAt ?? '-'}`);
    }
  }
}

/** show-meta <appleId | 番組名>: 新規番組登録用のメタ情報（podcasts.json 用の雛形）を出力 */
async function cmdShowMeta(args: string[]): Promise<void> {
  const q = args.join(' ');
  const show = /^\d+$/.test(q) ? await itunesLookup(q) : (await itunesSearchShows(q))[0];
  if (!show) throw new Error(`iTunes で見つかりません: ${q}`);
  if (!/^\d+$/.test(q)) {
    for (const s of (await itunesSearchShows(q)).slice(0, 5)) out(`  候補: ${s.collectionId} ${s.collectionName} / ${s.artistName}`);
  }
  const appleId = String(show.collectionId);
  const data = loadData();
  const registered = data.podcasts.find((p) => appleShowId(p.links.applePodcasts) === appleId);
  if (registered) out(`※ 登録済み: ${registered.id}`);

  const pody = (await podyIndex()).filter((p) => norm(p.title) === norm(show.collectionName));
  let description = '';
  if (show.feedUrl) {
    const xml = await fetchText(show.feedUrl);
    const channelHead = xml.split(/<item[\s>]/i)[0] ?? '';
    const descMatch = channelHead.match(/<description(?:\s[^>]*)?>([\s\S]*?)<\/description>/i);
    if (descMatch) {
      description = descMatch[1]
        .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 260);
    }
  }
  const draft: Partial<Podcast> & { links: Podcast['links'] } = {
    id: '<要設定>',
    title: show.collectionName,
    ...(description ? { description } : {}),
    imageUrl: appleArtwork600(show.artworkUrl600) ?? '',
    hostIds: [],
    links: {
      applePodcasts: show.collectionViewUrl.replace(/\?.*$/, ''),
      ...(await pocketCastsUrl(appleId).then((u) => (u ? { pocketCasts: u } : {}))),
      ...(pody[0] ? { pody: pody[0].url } : {}),
    },
    lastCrawledAt: null,
  };
  out(`artist: ${show.artistName}`);
  out(`feed:   ${show.feedUrl ?? '-'}`);
  out(JSON.stringify(draft, null, 2));
}

async function rssItemsFor(podcast: Podcast) {
  const appleId = appleShowId(podcast.links.applePodcasts);
  if (!appleId) return null;
  const show = await itunesLookup(appleId);
  if (!show?.feedUrl) return null;
  return parseRss(await fetchText(show.feedUrl));
}

/** scan <podcastId...> | --uncrawled [--limit N] [--person <id,...>]: RSS の説明文から既存ポッドキャスターのゲスト出演を検出 */
async function cmdScan(args: string[]): Promise<void> {
  const data = loadData();
  const session = loadSession();
  const personArgIdx = args.indexOf('--person');
  const filterPersonIds =
    personArgIdx !== -1 && args[personArgIdx + 1]
      ? new Set(args[personArgIdx + 1].split(',').filter(Boolean))
      : null;
  const targetPeople = filterPersonIds
    ? data.podcasters.filter((p) => filterPersonIds.has(p.id))
    : data.podcasters;
  const index = buildTermIndex(targetPeople, loadRules());
  const limitIdx = args.indexOf('--limit');
  const limit = limitIdx !== -1 ? Number(args[limitIdx + 1]) || Infinity : Infinity;
  const flagValues = new Set<string>();
  if (personArgIdx !== -1 && args[personArgIdx + 1]) flagValues.add(args[personArgIdx + 1]);
  if (limitIdx !== -1 && args[limitIdx + 1]) flagValues.add(args[limitIdx + 1]);
  const ids = args.includes('--uncrawled')
    ? data.podcasts.filter((p) => !p.lastCrawledAt).map((p) => p.id).slice(0, limit)
    : args.filter((a) => !a.startsWith('--') && !flagValues.has(a));
  if (ids.length === 0) throw new Error('podcastId か --uncrawled を指定してください');

  for (const id of ids) {
    const podcast = data.podcasts.find((p) => p.id === id);
    if (!podcast) {
      out(`${id}: 未登録の podcastId`);
      continue;
    }
    const items = await rssItemsFor(podcast);
    if (!items) {
      out(`${id}: RSS を取得できません（Apple Podcasts リンクなし）→ browser で個別確認`);
      continue;
    }
    let added = 0;
    let high = 0;
    for (const item of items) {
      if (!item.publishedAt) continue;
      const matches = matchPeople(item, index, hostsOf(data, id)).filter((m) => m.confidence !== 'low');
      const conf = overallConfidence(matches);
      if (!conf || isRegistered(data, id, item.title, item.publishedAt)) continue;
      const isNew = addCandidate(
        session,
        {
          podcastId: id,
          title: item.title,
          publishedAt: item.publishedAt,
          guestIds: matches.map((m) => m.personId),
          confidence: conf,
          evidence: describeMatches(matches),
          source: 'scan',
        },
        true
      );
      if (isNew) {
        added++;
        if (conf === 'high') high++;
      }
    }
    if (!filterPersonIds && !session.scanned.includes(id)) session.scanned.push(id);
    out(`${id}: RSS ${items.length}件 → 新規候補 ${added}件（自動承認 high ${high} / 要確認 ${added - high}）`);
  }
  saveSession(session);
  out('次: npm run crawl -- review');
}

/** reverse <podcasterId...>: iTunes エピソード検索で、その人物の他番組へのゲスト出演を逆引き */
async function cmdReverse(args: string[]): Promise<void> {
  const data = loadData();
  const session = loadSession();
  const rules = loadRules();
  for (const personId of args) {
    const person = data.podcasters.find((p) => p.id === personId);
    if (!person) {
      out(`${personId}: 未登録`);
      continue;
    }
    if (!session.reversedPeople.includes(personId)) session.reversedPeople.push(personId);
    const index = buildTermIndex([person], rules);
    const terms = [person.name, ...(person.aliases ?? [])].filter((t) => norm(t).length >= 3);
    const hostedApple = new Set(
      data.podcasts.filter((p) => p.hostIds.includes(personId)).map((p) => appleShowId(p.links.applePodcasts))
    );
    const seen = new Set<string>();
    let addedRegistered = 0;
    for (const term of terms.slice(0, 3)) {
      for (const ep of await itunesSearchEpisodes(term)) {
        const appleId = String(ep.collectionId);
        const date = toJstDate(ep.releaseDate);
        const k = `${appleId}|${ep.trackName}`;
        if (!date || seen.has(k) || hostedApple.has(appleId)) continue;
        seen.add(k);
        const matches = matchPeople({ title: ep.trackName, description: ep.description ?? ep.shortDescription }, index);
        const conf = overallConfidence(matches.filter((m) => m.confidence !== 'low'));
        if (!conf) continue;
        const show = data.podcasts.find((p) => appleShowId(p.links.applePodcasts) === appleId);
        if (show) {
          if (isRegistered(data, show.id, ep.trackName, date)) continue;
          const isNew = addCandidate(
            session,
            {
              podcastId: show.id,
              title: ep.trackName,
              publishedAt: date,
              guestIds: [personId],
              confidence: conf,
              evidence: describeMatches(matches),
              source: 'reverse',
              applePodcasts: ep.trackViewUrl?.replace(/&uo=\d+$/, ''),
            },
            false
          );
          if (isNew) addedRegistered++;
        } else {
          let ns = session.newShows.find((s) => s.appleId === appleId);
          if (!ns) {
            ns = { appleId, title: ep.collectionName, personIds: [], episodes: [] };
            session.newShows.push(ns);
          }
          if (!ns.personIds.includes(personId)) ns.personIds.push(personId);
          if (!ns.episodes.some((e) => e.title === ep.trackName)) {
            ns.episodes.push({ title: ep.trackName, publishedAt: date, appleUrl: ep.trackViewUrl });
          }
        }
      }
    }
    out(`${personId}: 登録済み番組の候補 ${addedRegistered}件（すべて要確認）`);
  }
  saveSession(session);
  const unregistered = session.newShows.filter((s) => s.personIds.some((p) => args.includes(p)));
  if (unregistered.length) {
    out('未登録番組での出演（追加するかはユーザー判断。追加時は show-meta <appleId>）:');
    for (const s of unregistered) {
      out(`  ${s.appleId}  ${truncate(s.title, 36)}  ${s.episodes.length}回  [${s.personIds.join(',')}]  例: ${truncate(s.episodes[0].title, 40)}`);
    }
  }
  out('次: npm run crawl -- review');
}

/** review [--all]: 要確認（pending）の候補を1行ずつ表示 */
function cmdReview(args: string[]): void {
  const session = loadSession();
  const showAll = args.includes('--all');
  const rows = session.candidates
    .map((c, i) => ({ c, i }))
    .filter(({ c }) => showAll || c.status === 'pending');
  for (const { c, i } of rows) {
    out(`#${i} ${c.status.padEnd(8)} [${c.confidence}] ${c.publishedAt} ${c.podcastId} | ${truncate(c.title, 50)}`);
    for (const ev of c.evidence) out(`     ${truncate(ev, 110)}`);
    if (c.note) out(`     note: ${c.note}`);
  }
  const count = (s: string) => session.candidates.filter((c) => c.status === s).length;
  out(`approved ${count('approved')} / pending ${count('pending')} / rejected ${count('rejected')}`);
}

/** approve|reject <#idx...> / set-guests <#idx> <id,id> */
function cmdSetStatus(status: 'approved' | 'rejected', args: string[]): void {
  const session = loadSession();
  for (const a of args) {
    const c = session.candidates[Number(a.replace('#', ''))];
    if (c) c.status = status;
    else out(`${a}: 該当なし`);
  }
  saveSession(session);
  cmdReview([]);
}

function cmdSetGuests(args: string[]): void {
  const session = loadSession();
  const data = loadData();
  const c = session.candidates[Number(args[0]?.replace('#', ''))];
  if (!c) throw new Error('候補番号が不正です');
  const ids = (args[1] ?? '').split(',').filter(Boolean);
  const unknown = ids.filter((id) => !data.podcasters.some((p) => p.id === id));
  if (unknown.length) throw new Error(`未登録の podcasterId: ${unknown.join(',')}`);
  c.guestIds = ids;
  saveSession(session);
  out(`#${args[0]} guestIds=${ids.join(',')}`);
}

/** links: 承認済み候補の Spotify / Apple エピソード URL を解決 */
async function cmdLinks(): Promise<void> {
  const data = loadData();
  const session = loadSession();
  const targets = session.candidates.filter((c) => c.status === 'approved' && !c.spotify);
  const byShow = new Map<string, SessionCandidate[]>();
  for (const c of targets) byShow.set(c.podcastId, [...(byShow.get(c.podcastId) ?? []), c]);

  const pick = <T>(c: SessionCandidate, list: T[], title: (x: T) => string, date: (x: T) => string | null) => {
    let best: { x: T; score: number } | null = null;
    for (const x of list) {
      const s = similarity(c.title, title(x));
      const sameDay = date(x) === c.publishedAt;
      const score = sameDay ? s + 0.3 : s;
      if ((s >= 0.85 || (sameDay && s >= 0.5)) && (!best || score > best.score)) best = { x, score };
    }
    return best?.x;
  };

  for (const [podcastId, cands] of byShow) {
    const podcast = data.podcasts.find((p) => p.id === podcastId)!;
    const appleId = appleShowId(podcast.links.applePodcasts);
    if (appleId && cands.some((c) => !c.applePodcasts)) {
      const eps = await itunesShowEpisodes(appleId);
      for (const c of cands.filter((x) => !x.applePodcasts)) {
        const hit = pick(c, eps, (e) => e.trackName, (e) => toJstDate(e.releaseDate));
        if (hit?.trackViewUrl) c.applePodcasts = hit.trackViewUrl.replace(/&uo=\d+$/, '');
      }
    }
  }
  saveSession(session);
  const missing = session.candidates.filter((c) => c.status === 'approved' && !c.spotify);
  const resolvedApple = targets.filter((c) => c.applePodcasts).length;
  out(`Apple URL 解決済み ${resolvedApple}/${targets.length} | Spotify 未解決 ${missing.length}/${targets.length}`);
  if (missing.length) {
    out('Spotify 未解決（browser で一括解決する場合はこの一覧だけを渡す。set-link #idx <url> ... で一括登録）:');
    for (const c of missing) {
      const show = data.podcasts.find((p) => p.id === c.podcastId);
      out(`  #${session.candidates.indexOf(c)} ${show?.links.spotify ?? '-'} | ${c.publishedAt} | ${truncate(c.title, 60)} | apple=${c.applePodcasts ? 'あり' : 'なし'}`);
    }
  }
}

function cmdSetLink(args: string[]): void {
  const session = loadSession();
  if (args.length < 2 || args.length % 2 !== 0) {
    throw new Error('使い方: set-link #idx https://open.spotify.com/episode/... [#idx2 url2 ...]');
  }
  for (let i = 0; i < args.length; i += 2) {
    const idx = args[i].replace('#', '');
    const c = session.candidates[Number(idx)];
    const url = args[i + 1] ?? '';
    if (!c || !/^https:\/\/open\.spotify\.com\/episode\/[A-Za-z0-9]+/.test(url)) {
      throw new Error(`不正な指定: ${args[i]} ${url}`);
    }
    c.spotify = url.replace(/\?.*$/, '');
    out(`#${idx} spotify=${c.spotify}`);
  }
  saveSession(session);
}

/** verify: Spotify URL を oEmbed で照合（タイトル不一致は pending に戻す） */
async function cmdVerify(): Promise<void> {
  const session = loadSession();
  let ok = 0;
  for (const c of session.candidates.filter((x) => x.status === 'approved' && x.spotify)) {
    const title = await spotifyOembedTitle(c.spotify!);
    const s = title ? similarity(title, c.title) : 0;
    if (title && s >= 0.6) {
      ok++;
      continue;
    }
    c.status = 'pending';
    c.note = title ? `oEmbed タイトル不一致 (${s.toFixed(2)}): ${truncate(title, 50)}` : 'oEmbed で取得できません';
    out(`NG #${session.candidates.indexOf(c)} ${c.note}`);
  }
  saveSession(session);
  out(`oEmbed 一致 ${ok}件`);
}

function makeEpisodeId(data: Dataset, used: Set<string>, c: SessionCandidate): string {
  const num = c.title.match(/^(?:#|第|EP\.?\s?|Vol\.?\s?)?(\d{1,4})(?:回|話|[\s.:：])/i)?.[1];
  const base = `${c.podcastId}-${num ?? c.publishedAt.replace(/-/g, '')}`;
  let id = base;
  for (let n = 2; used.has(id) || data.episodes.some((e) => e.id === id); n++) id = `${base}-${n}`;
  used.add(id);
  return id;
}

/** mark-crawled <podcastId...> --verified [--force]: 3点セット確認済み番組のみ lastCrawledAt 更新対象に登録 */
function cmdMarkCrawled(args: string[]): void {
  const verified = args.includes('--verified');
  const force = args.includes('--force');
  const ids = args.filter((a) => !a.startsWith('--'));
  if (!verified || ids.length === 0) {
    throw new Error(
      '使い方: mark-crawled <podcastId...> --verified [--force]\n' +
        '  以下3点をすべて確認した番組のみ指定してください:\n' +
        '  1) そのポッドキャストのポッドキャスターが他のポッドキャストを運営している確認\n' +
        '  2) そのポッドキャストのポッドキャスターのゲスト出演したほかのポッドキャストの確認\n' +
        '  3) そのポッドキャストに他のポッドキャストのポッドキャスターがゲスト出演したエピソードの確認'
    );
  }
  const data = loadData();
  const session = loadSession();
  const problems: string[] = [];
  for (const id of ids) {
    const show = data.podcasts.find((p) => p.id === id);
    if (!show) {
      problems.push(`${id}: 未登録の podcastId`);
      continue;
    }
    if (!force) {
      const missing: string[] = [];
      if (!session.scanned.includes(id)) missing.push('scan 未実施');
      const unreversed = show.hostIds.filter((h) => !session.reversedPeople.includes(h));
      if (unreversed.length > 0) missing.push(`reverse 未実施 (${unreversed.join(',')})`);
      if (missing.length > 0) {
        problems.push(`${id}: ${missing.join(' / ')}（非RSS番組や別セッションで確認済みの場合は --force）`);
      }
    }
  }
  if (problems.length > 0) {
    throw new Error(`mark-crawled 検証エラー:\n  ${problems.join('\n  ')}`);
  }
  for (const id of ids) {
    if (!session.crawlCompleted.includes(id)) session.crawlCompleted.push(id);
  }
  saveSession(session);
  out(`crawlCompleted 登録: ${ids.join(', ')}（apply 実行時に lastCrawledAt を更新します）`);
}

/** apply [--dry-run]: 承認済み候補を episodes.json に反映（mark-crawled 指定番組のみ lastCrawledAt を更新） */
function cmdApply(args: string[]): void {
  const dryRun = args.includes('--dry-run');
  const data = loadData();
  const session = loadSession();
  const used = new Set<string>();
  const added: GuestEpisode[] = [];
  const skipped: string[] = [];
  for (const c of session.candidates.filter((x) => x.status === 'approved')) {
    const reason =
      c.guestIds.length === 0
        ? 'guestIds なし'
        : !c.spotify && !c.applePodcasts
          ? 'リンクなし（links / set-link で解決）'
          : isRegistered(data, c.podcastId, c.title, c.publishedAt, c.spotify)
            ? '登録済み'
            : null;
    if (reason) {
      skipped.push(`#${session.candidates.indexOf(c)} ${reason}`);
      continue;
    }
    const ep: GuestEpisode = {
      id: makeEpisodeId(data, used, c),
      podcastId: c.podcastId,
      title: c.title,
      publishedAt: c.publishedAt,
      guestIds: c.guestIds,
      links: { ...(c.spotify ? { spotify: c.spotify } : {}), ...(c.applePodcasts ? { applePodcasts: c.applePodcasts } : {}) },
    };
    added.push(ep);
    if (!dryRun) data.episodes.push(ep);
  }
  const crawledDate = today();
  const completedIds = session.crawlCompleted.filter((id) => data.podcasts.some((x) => x.id === id));
  for (const id of completedIds) {
    const p = data.podcasts.find((x) => x.id === id);
    if (p && !dryRun) p.lastCrawledAt = crawledDate;
  }
  for (const ep of added) out(`+ ${ep.id}  ${ep.publishedAt}  [${ep.guestIds.join(',')}]  ${truncate(ep.title, 50)}`);
  for (const s of skipped) out(`skip ${s}`);
  out(
    `${dryRun ? '[dry-run] ' : ''}追加 ${added.length}件 / ${
      completedIds.length > 0 ? `lastCrawledAt=${crawledDate}: ${completedIds.join(',')}` : 'lastCrawledAt 更新なし'
    }`
  );
  if (dryRun) return;
  saveData(data);
  const appliedKeys = new Set(added.map((e) => candidateKey(e.podcastId, e.title, e.publishedAt)));
  session.candidates = session.candidates.filter((c) => !appliedKeys.has(c.key) && c.status !== 'rejected');
  session.crawlCompleted = [];
  saveSession(session);
  out('次: npm test');
}

/** audit-shows [podcastId...]: podcasts.json の Spotify Show URL を embed ページで実在・番組名一致監査 */
async function cmdAuditShows(args: string[]): Promise<void> {
  const data = loadData();
  const targets =
    args.length > 0 ? data.podcasts.filter((p) => args.includes(p.id)) : data.podcasts;
  let ok = 0;
  let mismatch = 0;
  let missing = 0;
  for (const p of targets) {
    const m = p.links.spotify?.match(/^https:\/\/open\.spotify\.com\/show\/([A-Za-z0-9]{22})$/);
    if (!m) {
      if (p.links.spotify) out(`BAD_URL  ${p.id} | ${p.links.spotify}`);
      else missing++;
      continue;
    }
    const actual = await spotifyEmbedShowTitle(m[1]);
    if (!actual) {
      out(`404/ERR  ${p.id} | expected="${p.title}" | id=${m[1]}`);
      mismatch++;
      continue;
    }
    const nx = norm(p.title);
    const ny = norm(actual);
    const sim = similarity(p.title, actual);
    const matched = nx === ny || nx.includes(ny) || ny.includes(nx) || sim >= 0.55;
    if (matched) {
      ok++;
    } else {
      out(`MISMATCH ${p.id} | sim=${sim.toFixed(2)} | expected="${p.title}" | actual="${actual}" | id=${m[1]}`);
      mismatch++;
    }
  }
  out(`監査完了: OK ${ok} / 不一致・エラー ${mismatch} / Spotify未設定 ${missing}`);
}

function cmdReset(): void {
  saveSession({ candidates: [], newShows: [], scanned: [], reversedPeople: [], crawlCompleted: [] });
  out('セッションを初期化しました');
}

function help(): void {
  out(`npm run crawl -- <command>
  find <text>                 人物・番組の ID を検索
  show-meta <appleId|番組名>   新規番組の podcasts.json 雛形（Apple/PocketCasts/Pody/Spotify）
  scan <podcastId..> | --uncrawled [--limit N]
                              RSS からゲスト候補を抽出（high は自動承認）
  reverse <podcasterId..>     人物の他番組へのゲスト出演を逆引き
  review [--all]              要確認候補を表示
  approve|reject <#idx..>     候補の承認・却下
  set-guests <#idx> <id,id>   候補のゲストを修正
  links                       承認済み候補の Spotify / Apple URL を解決
  set-link <#idx> <url>       Spotify URL を手動登録
  verify                      Spotify URL を oEmbed で照合
  audit-shows [podcastId..]   podcasts.json の Spotify Show URL を実在・番組名照合
  mark-crawled <id..> --verified [--force]
                              3点セット確認済み番組のみ lastCrawledAt 更新対象に登録
  apply [--dry-run]           episodes.json へ反映（mark-crawled 指定番組のみ lastCrawledAt 更新）
  reset                       セッション初期化`);
}

const [cmd, ...rest] = process.argv.slice(2);
const commands: Record<string, (a: string[]) => unknown> = {
  find: cmdFind,
  'show-meta': cmdShowMeta,
  scan: cmdScan,
  reverse: cmdReverse,
  review: cmdReview,
  approve: (a) => cmdSetStatus('approved', a),
  reject: (a) => cmdSetStatus('rejected', a),
  'set-guests': cmdSetGuests,
  links: cmdLinks,
  'set-link': cmdSetLink,
  verify: cmdVerify,
  'audit-shows': cmdAuditShows,
  'mark-crawled': cmdMarkCrawled,
  apply: cmdApply,
  reset: cmdReset,
};

Promise.resolve()
  .then(() => (commands[cmd ?? ''] ?? help)(rest))
  .catch((e: unknown) => {
    process.stderr.write(`${e instanceof RateLimitError ? '[RATE LIMIT] ' : 'ERROR: '}${(e as Error).message}\n`);
    process.exit(1);
  });
