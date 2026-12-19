import { PODCASTER_OGP, PODCAST_OGP, SITE_STATS } from './_ogpIndex';

export interface ResolvedOgpMeta {
  title: string;
  description: string;
  url: string;
  imageUrl: string;
}

const DEFAULT_TITLE = 'PodGraph - ポッドキャスター＆番組 共演相関図';
const PODCASTER_MODE_TITLE = 'PodGraph - ポッドキャスター相関図（人物モード）';

function getDefaultDescription(): string {
  return `${SITE_STATS.podcastCount}番組・${SITE_STATS.hostedPodcasterCount}人のメインMC・${SITE_STATS.episodeCount}件のゲスト出演エピソードのつながりを可視化するポッドキャスト相関図。`;
}

/**
 * リクエスト URL（クエリパラメータ含む）から動的に OGP メタタグ値を解決する。
 * origin は常にアクセス時のリクエスト URL から生成し、特定ドメインをハードコードしない。
 */
export function resolveOgpMeta(requestUrl: URL): ResolvedOgpMeta {
  const origin = requestUrl.origin;
  const imageUrl = `${origin}/ogp.png`;
  const params = requestUrl.searchParams;
  const pageUrl = `${origin}${requestUrl.pathname}${requestUrl.search}`;

  const podcastId = params.get('podcast')?.trim();
  if (podcastId && PODCAST_OGP[podcastId]) {
    const entry = PODCAST_OGP[podcastId];
    return {
      title: `${entry.t} | PodGraph`,
      description: entry.d,
      url: pageUrl,
      imageUrl,
    };
  }

  const podcasterId = params.get('podcaster')?.trim();
  if (podcasterId && PODCASTER_OGP[podcasterId]) {
    const entry = PODCASTER_OGP[podcasterId];
    return {
      title: `${entry.t} | PodGraph`,
      description: entry.d,
      url: pageUrl,
      imageUrl,
    };
  }

  const mode = params.get('mode');
  if (mode === 'podcaster') {
    return {
      title: PODCASTER_MODE_TITLE,
      description: getDefaultDescription(),
      url: pageUrl,
      imageUrl,
    };
  }

  return {
    title: DEFAULT_TITLE,
    description: getDefaultDescription(),
    url: `${origin}${requestUrl.pathname}`,
    imageUrl,
  };
}

interface HtmlRewriterElement {
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  setInnerContent(content: string): void;
}

interface HtmlRewriterInstance {
  on(selector: string, handlers: { element(el: HtmlRewriterElement): void }): HtmlRewriterInstance;
  transform(response: Response): Response;
}

declare const HTMLRewriter: {
  new (): HtmlRewriterInstance;
};

interface PagesFunctionContext {
  request: Request;
  next: () => Promise<Response>;
}

/**
 * Cloudflare Pages Functions ミドルウェア:
 * HTML レスポンス時にクエリパラメータに応じた OGP / Twitter Card メタタグを動的に書き換える。
 */
export async function onRequest(context: PagesFunctionContext): Promise<Response> {
  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.toLowerCase().includes('text/html')) {
    return response;
  }
  if (typeof HTMLRewriter === 'undefined') {
    return response;
  }

  const meta = resolveOgpMeta(new URL(context.request.url));

  const rewriter = new HTMLRewriter()
    .on('title', {
      element(el) {
        el.setInnerContent(meta.title);
      },
    })
    .on('meta', {
      element(el) {
        const name = el.getAttribute('name');
        const prop = el.getAttribute('property');

        if (name === 'description' || prop === 'og:description' || name === 'twitter:description') {
          el.setAttribute('content', meta.description);
        } else if (prop === 'og:title' || name === 'twitter:title') {
          el.setAttribute('content', meta.title);
        } else if (prop === 'og:url') {
          el.setAttribute('content', meta.url);
        } else if (prop === 'og:image' || name === 'twitter:image') {
          el.setAttribute('content', meta.imageUrl);
        }
      },
    });

  return rewriter.transform(response);
}
