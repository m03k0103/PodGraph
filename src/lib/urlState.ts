import type { GraphMode, Podcast, Podcaster, PopupSelection } from '../types/schema';

export interface ParsedUrlState {
  mode: GraphMode;
  selection: PopupSelection | null;
}

/**
 * URL クエリ文字列から表示モードと選択状態を復元する。
 * 不正なモード値や存在しない ID はデフォルト状態へフォールバックする。
 */
export function parseUrlState(
  search: string,
  entities: { podcasters: Podcaster[]; podcasts: Podcast[] }
): ParsedUrlState {
  const params = new URLSearchParams(search);
  const rawMode = params.get('mode');
  const explicitMode: GraphMode | null =
    rawMode === 'podcast' || rawMode === 'podcaster' ? rawMode : null;

  const podcastId = params.get('podcast')?.trim();
  if (podcastId && entities.podcasts.some((p) => p.id === podcastId)) {
    return {
      mode: explicitMode ?? 'podcast',
      selection: { kind: 'podcast', id: podcastId },
    };
  }

  const podcasterId = params.get('podcaster')?.trim();
  if (podcasterId && entities.podcasters.some((p) => p.id === podcasterId)) {
    return {
      mode: explicitMode ?? 'podcaster',
      selection: { kind: 'podcaster', id: podcasterId },
    };
  }

  const linkId = params.get('link')?.trim();
  if (linkId) {
    const mode = explicitMode ?? 'podcast';
    return {
      mode,
      selection: { kind: 'link', linkId, mode },
    };
  }

  return {
    mode: explicitMode ?? 'podcast',
    selection: null,
  };
}

/**
 * 現在のグラフ表示モードと選択状態から共有用クエリ文字列（例: `?mode=podcast&podcast=id`）を生成する。
 * デフォルト状態（番組モード・未選択）の場合は空文字を返す。
 */
export function buildShareSearch(
  mode: GraphMode,
  selection: PopupSelection | null
): string {
  if (!selection && mode === 'podcast') {
    return '';
  }

  const params = new URLSearchParams();
  params.set('mode', mode);

  if (selection?.kind === 'podcast') {
    params.set('podcast', selection.id);
  } else if (selection?.kind === 'podcaster') {
    params.set('podcaster', selection.id);
  } else if (selection?.kind === 'link') {
    params.set('link', selection.linkId);
  }

  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

/**
 * 文字列をクリップボードへコピーする（非 HTTPS / レガシー環境向けフォールバック付き）。
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // フォールバックへ継続
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.className = 'fixed -left-[9999px] top-0 opacity-0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
