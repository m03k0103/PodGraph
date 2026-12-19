import {
  appleShowId,
  itunesShowEpisodes,
  loadData,
  loadSession,
  saveSession,
  similarity,
  spotifyOembedTitle,
  toJstDate,
  truncate,
  type SessionCandidate,
} from '../lib';
import { out } from './shared';

/** review [--all]: 要確認（pending）の候補を1行ずつ表示 */
export function cmdReview(args: string[]): void {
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

/** approve|reject <#idx...> */
export function cmdSetStatus(status: 'approved' | 'rejected', args: string[]): void {
  const session = loadSession();
  for (const a of args) {
    const c = session.candidates[Number(a.replace('#', ''))];
    if (c) c.status = status;
    else out(`${a}: 該当なし`);
  }
  saveSession(session);
  cmdReview([]);
}

/** set-guests <#idx> <id,id> */
export function cmdSetGuests(args: string[]): void {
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
export async function cmdLinks(): Promise<void> {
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

export function cmdSetLink(args: string[]): void {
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
export async function cmdVerify(): Promise<void> {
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
