import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { resolveOgpMeta } from '../../../functions/_middleware';

const ROOT = resolve(process.cwd());

describe('OGP metadata & Cloudflare Pages middleware', () => {
  it('resolves dynamic origin without hardcoding gacasts.pages.dev', () => {
    const html = readFileSync(resolve(ROOT, 'index.html'), 'utf-8');
    expect(html).not.toContain('gacasts.pages.dev');
    expect(html).toContain('property="og:title"');
    expect(html).toContain('property="og:description"');
    expect(html).toContain('property="og:image"');
    expect(html).toContain('name="twitter:card" content="summary_large_image"');

    const rootMeta = resolveOgpMeta(new URL('https://podgraph.example/'));
    expect(rootMeta.url).toBe('https://podgraph.example/');
    expect(rootMeta.imageUrl).toBe('https://podgraph.example/ogp.png');
    expect(rootMeta.title).toContain('PodGraph');
    expect(rootMeta.url).not.toContain('gacasts.pages.dev');
  });

  it('rewrites title and description for podcast and podcaster query params', () => {
    const showMeta = resolveOgpMeta(
      new URL('https://podgraph.example/?mode=podcast&podcast=kagaku-wo-hiraku')
    );
    expect(showMeta.title).toBe('カガクをヒラク | PodGraph');
    expect(showMeta.description).toContain('下地 達也');
    expect(showMeta.url).toBe(
      'https://podgraph.example/?mode=podcast&podcast=kagaku-wo-hiraku'
    );
    expect(showMeta.imageUrl).toBe('https://podgraph.example/ogp.png');

    const personMeta = resolveOgpMeta(
      new URL('https://podgraph.example/?mode=podcaster&podcaster=tetsuya-ishikura')
    );
    expect(personMeta.title).toBe('石倉 徹也 | PodGraph');
    expect(personMeta.description).toContain('カガクをヒラク');
  });

  it('falls back safely for unknown IDs', () => {
    const fallbackMeta = resolveOgpMeta(
      new URL('https://podgraph.example/?podcast=does-not-exist')
    );
    expect(fallbackMeta.title).toBe('PodGraph - ポッドキャスター＆番組 共演相関図');
  });
});
