import React, { useMemo, useEffect } from 'react';
import { Link2, Radio, Share2, Users, X } from 'lucide-react';
import type {
  GraphLink,
  GuestEpisode,
  Podcast,
  Podcaster,
  PopupSelection,
} from '../types/schema';
import { PodcasterDetail } from './detail/PodcasterDetail';
import { PodcastDetail } from './detail/PodcastDetail';
import { LinkDetail } from './detail/LinkDetail';

interface DetailPopupProps {
  selection: PopupSelection | null;
  podcasters: Podcaster[];
  podcasts: Podcast[];
  episodes: GuestEpisode[];
  links: GraphLink[];
  podcasterMap?: Map<string, Podcaster>;
  podcastMap?: Map<string, Podcast>;
  episodeMap?: Map<string, GuestEpisode>;
  onClose: () => void;
  onSelectPodcaster: (id: string) => void;
  onSelectPodcast: (id: string) => void;
  onCopyShareUrl?: () => void;
}

export const DetailPopup: React.FC<DetailPopupProps> = ({
  selection,
  podcasters,
  podcasts,
  episodes,
  links,
  podcasterMap: externalPodcasterMap,
  podcastMap: externalPodcastMap,
  episodeMap: externalEpisodeMap,
  onClose,
  onSelectPodcaster,
  onSelectPodcast,
  onCopyShareUrl,
}) => {
  const localPodcasterMap = useMemo(
    () =>
      externalPodcasterMap ?? new Map(podcasters.map((p) => [p.id, p])),
    [externalPodcasterMap, podcasters]
  );
  const localPodcastMap = useMemo(
    () => externalPodcastMap ?? new Map(podcasts.map((p) => [p.id, p])),
    [externalPodcastMap, podcasts]
  );
  const localEpisodeMap = useMemo(
    () => externalEpisodeMap ?? new Map(episodes.map((e) => [e.id, e])),
    [externalEpisodeMap, episodes]
  );

  useEffect(() => {
    if (!selection) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selection, onClose]);

  if (!selection) return null;

  const selectedPerson =
    selection.kind === 'podcaster' ? localPodcasterMap.get(selection.id) : undefined;
  const selectedShow =
    selection.kind === 'podcast' ? localPodcastMap.get(selection.id) : undefined;
  const selectedLink =
    selection.kind === 'link' ? links.find((l) => l.id === selection.linkId) : undefined;

  return (
    <aside
      aria-label="詳細情報ポップアップ"
      className="theme-surface-glass select-text fixed right-0 bottom-0 z-30 flex max-h-[82vh] w-full flex-col rounded-t-3xl border-t backdrop-blur-xl sm:top-20 sm:right-4 sm:bottom-4 sm:max-h-none sm:w-[430px] sm:rounded-2xl sm:border"
    >
      {/* ヘッダーバー */}
      <div className="theme-border flex items-center justify-between border-b px-5 py-3.5">
        <div className="theme-text-muted flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
          {selection.kind === 'podcaster' && (
            <>
              <Users className="h-4 w-4 text-emerald-500" />
              <span>ポッドキャスター詳細</span>
            </>
          )}
          {selection.kind === 'podcast' && (
            <>
              <Radio className="h-4 w-4 text-indigo-500" />
              <span>ポッドキャスト番組詳細</span>
            </>
          )}
          {selection.kind === 'link' && (
            <>
              <Link2 className="h-4 w-4 text-amber-500" />
              <span>共演・関係性の詳細</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-1">
          {onCopyShareUrl && (
            <button
              type="button"
              onClick={onCopyShareUrl}
              title="この表示状態のURLをコピー"
              aria-label="この表示状態のURLをコピー"
              className="theme-text-muted flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>URLコピー</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="theme-text-muted rounded-lg p-1.5 transition hover:bg-[var(--bg-glass-hover)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="ポップアップを閉じる"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* コンテンツ本体 */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {selectedPerson && (
          <PodcasterDetail
            person={selectedPerson}
            podcasts={podcasts}
            episodes={episodes}
            podcasterMap={localPodcasterMap}
            podcastMap={localPodcastMap}
            onSelectPodcaster={onSelectPodcaster}
            onSelectPodcast={onSelectPodcast}
          />
        )}

        {selectedShow && (
          <PodcastDetail
            show={selectedShow}
            episodes={episodes}
            podcasterMap={localPodcasterMap}
            podcastMap={localPodcastMap}
            onSelectPodcaster={onSelectPodcaster}
            onSelectPodcast={onSelectPodcast}
          />
        )}

        {selection.kind === 'link' && selectedLink && (
          <LinkDetail
            link={selectedLink}
            mode={selection.mode}
            podcasterMap={localPodcasterMap}
            podcastMap={localPodcastMap}
            episodeMap={localEpisodeMap}
            onSelectPodcaster={onSelectPodcaster}
            onSelectPodcast={onSelectPodcast}
          />
        )}
      </div>
    </aside>
  );
};
