import { buildTermIndex, matchPeople, overallConfidence } from '../../../src/lib/guestMatcher';
import type { Podcast } from '../../../src/types/schema';
import {
  appleArtwork600,
  appleShowId,
  fetchText,
  itunesLookup,
  itunesSearchEpisodes,
  itunesSearchShows,
  loadData,
  loadRules,
  loadSession,
  norm,
  pocketCastsUrl,
  podyIndex,
  saveSession,
  toJstDate,
  truncate,
} from '../lib';
import {
  addCandidate,
  describeMatches,
  hostsOf,
  isRegistered,
  out,
  rssItemsFor,
} from './shared';

/** find <text>: 人物・番組を名前/別名/タイトルで検索（JSON を開かずに ID を調べる） */
export function cmdFind(args: string[]): void {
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
export async function cmdShowMeta(args: string[]): Promise<void> {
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

/** scan <podcastId...> | --uncrawled [--limit N] [--person <id,...>]: RSS の説明文から既存ポッドキャスターのゲスト出演を検出 */
export async function cmdScan(args: string[]): Promise<void> {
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
export async function cmdReverse(args: string[]): Promise<void> {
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
