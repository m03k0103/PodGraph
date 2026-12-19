import type { GuestEpisode } from '../../../src/types/schema';
import {
  loadData,
  loadSession,
  norm,
  saveData,
  saveSession,
  similarity,
  spotifyEmbedShowTitle,
  truncate,
  type Dataset,
  type SessionCandidate,
} from '../lib';
import { candidateKey, isRegistered, out, today } from './shared';

function makeEpisodeId(data: Dataset, used: Set<string>, c: SessionCandidate): string {
  const num = c.title.match(/^(?:#|第|EP\.?\s?|Vol\.?\s?)?(\d{1,4})(?:回|話|[\s.:：])/i)?.[1];
  const base = `${c.podcastId}-${num ?? c.publishedAt.replace(/-/g, '')}`;
  let id = base;
  for (let n = 2; used.has(id) || data.episodes.some((e) => e.id === id); n++) id = `${base}-${n}`;
  used.add(id);
  return id;
}

/** mark-crawled <podcastId...> --verified [--force]: 3点セット確認済み番組のみ lastCrawledAt 更新対象に登録 */
export function cmdMarkCrawled(args: string[]): void {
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
export function cmdApply(args: string[]): void {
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
      links: {
        ...(c.spotify ? { spotify: c.spotify } : {}),
        ...(c.applePodcasts ? { applePodcasts: c.applePodcasts } : {}),
      },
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
export async function cmdAuditShows(args: string[]): Promise<void> {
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

export function cmdReset(): void {
  saveSession({ candidates: [], newShows: [], scanned: [], reversedPeople: [], crawlCompleted: [] });
  out('セッションを初期化しました');
}
