/**
 * PodGraph クロール CLI
 *
 *   npm run crawl -- <command> [...args]
 *
 * 出力は「エージェントが読む前提」で最小限の行数に抑える。生の RSS / JSON は表示しない。
 * 詳細手順: .agents/skills/podgraph-crawl/SKILL.md
 */
import { RateLimitError } from './crawl/lib';
import { out } from './crawl/commands/shared';
import { cmdFind, cmdReverse, cmdScan, cmdShowMeta } from './crawl/commands/discover';
import { cmdLinks, cmdReview, cmdSetGuests, cmdSetLink, cmdSetStatus, cmdVerify } from './crawl/commands/curate';
import { cmdApply, cmdAuditShows, cmdMarkCrawled, cmdReset } from './crawl/commands/apply';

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
