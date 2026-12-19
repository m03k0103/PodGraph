import React from 'react';
import { ExternalLink } from 'lucide-react';

const CREATOR_PROFILE = {
  handle: 'm03k0103',
  url: 'https://github.com/m03k0103',
} as const;

interface SiteFooterProps {
  variant: 'floating' | 'inline';
}

export const SiteFooter: React.FC<SiteFooterProps> = ({ variant }) => {
  const linksContent = (
    <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] leading-tight">
      <a
        href={CREATOR_PROFILE.url}
        target="_blank"
        rel="noopener noreferrer"
        className="theme-text-secondary inline-flex items-center gap-1 font-medium transition hover:text-emerald-600 [data-theme='dark']_&:hover:text-emerald-400"
      >
        <span>@{CREATOR_PROFILE.handle}</span>
        <ExternalLink className="h-2.5 w-2.5 opacity-70" aria-hidden="true" />
      </a>
    </div>
  );

  if (variant === 'inline') {
    return (
      <footer className="theme-border mt-6 border-t pt-4 pb-2 text-center">
        {linksContent}
      </footer>
    );
  }

  return (
    <footer
      aria-label="制作者リンク"
      className="theme-surface-glass pointer-events-auto fixed bottom-2.5 left-1/2 z-20 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center justify-center rounded-xl border px-3 py-1.5 backdrop-blur-md"
    >
      {linksContent}
    </footer>
  );
};
