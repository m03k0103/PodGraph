import React from 'react';

interface ShowLinksProps {
  spotifyUrl?: string;
  pocketCastsUrl?: string;
  applePodcastsUrl?: string;
  podyUrl?: string;
  xUrl?: string;
  spotifyLabel?: string;
  showHeadphonesIcon?: boolean;
  compact?: boolean;
}

const SpotifyIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.58 14.42a.62.62 0 0 1-.86.21c-2.35-1.44-5.31-1.76-8.8-.96a.62.62 0 0 1-.28-1.21c3.82-.87 7.1-.5 9.73 1.1.3.18.39.57.21.86zm1.22-2.72a.78.78 0 0 1-1.07.26c-2.69-1.65-6.79-2.13-9.97-1.17a.78.78 0 1 1-.45-1.49c3.63-1.1 8.15-.57 11.23 1.33.37.22.49.7.26 1.07zm.1-2.83c-3.23-1.92-8.56-2.1-11.65-1.16a.93.93 0 1 1-.54-1.79c3.54-1.07 9.43-.86 13.15 1.34a.93.93 0 0 1-.96 1.61z" />
  </svg>
);

const PocketCastsIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10v-2.8c-3.98 0-7.2-3.22-7.2-7.2S8.02 4.8 12 4.8s7.2 3.22 7.2 7.2H22c0-5.52-4.48-10-10-10z" />
    <path d="M12 7.2a4.8 4.8 0 1 0 4.8 4.8H14a2 2 0 1 1-2-2V7.2z" />
  </svg>
);

const ApplePodcastsIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12 2a10 10 0 0 0-3.17 19.48c.26.08.53-.12.5-.39l-.2-1.7a.46.46 0 0 0-.29-.37A8.13 8.13 0 1 1 20.13 12a8.1 8.1 0 0 1-5.05 7.51.46.46 0 0 0-.29.37l-.2 1.7c-.03.27.24.47.5.39A10 10 0 0 0 12 2z" />
    <path d="M12 5.65A6.35 6.35 0 0 0 5.65 12c0 2.13 1.05 4.01 2.66 5.16.23.16.55.02.58-.26l.15-1.31a.45.45 0 0 0-.18-.41A4.53 4.53 0 0 1 7.47 12a4.53 4.53 0 0 1 9.06 0c0 1.3-.55 2.47-1.43 3.3a.45.45 0 0 0-.14.4l.15 1.31c.03.28.35.42.58.26A6.34 6.34 0 0 0 18.35 12 6.35 6.35 0 0 0 12 5.65z" />
    <circle cx="12" cy="10.7" r="2.05" />
    <path d="M12 13.75c-1.42 0-2.55 1.08-2.36 2.48l.63 4.63c.09.65.64 1.14 1.3 1.14h.86c.66 0 1.21-.49 1.3-1.14l.63-4.63c.19-1.4-.94-2.48-2.36-2.48z" />
  </svg>
);

const PodyIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 512 512" fill="none" aria-hidden="true" className={className}>
    <path
      d="M267.058 1H244.942C110.216 1 1 110.216 1 244.942V267.058C1 401.784 110.216 511 244.942 511H267.058C401.784 511 511 401.784 511 267.058V244.942C511 110.216 401.784 1 267.058 1Z"
      fill="currentColor"
    />
    <path
      d="M289.472 427.287C274.651 424.68 261.645 420.058 250.455 413.39C239.265 406.722 230.088 398.338 222.925 388.27C215.762 378.169 210.843 366.913 208.202 354.468C205.562 341.99 205.496 328.72 207.971 314.559C211.173 296.305 217.709 281.12 227.612 268.973C237.515 256.825 249.465 248.111 263.428 242.796C277.424 237.482 292.278 236.227 308.024 238.967C314.395 240.089 320.171 241.74 325.321 243.951C330.47 246.13 335.059 249.002 339.152 252.567C343.245 256.099 346.612 260.225 349.319 264.946L351.366 265.309L369.455 151.029L435.177 162.549L404.544 348.394C401.144 367.804 394.08 383.946 383.319 396.885C372.591 409.825 359.156 419.002 343.014 424.382C326.905 429.796 309.014 430.753 289.373 427.32L289.472 427.287ZM299.573 369.751C305.746 370.841 311.424 370.313 316.606 368.167C321.789 366.021 326.179 362.489 329.744 357.604C333.309 352.685 335.686 346.81 336.907 339.977C338.063 333.375 337.766 327.301 336.049 321.821C334.3 316.342 331.362 311.72 327.202 307.924C323.043 304.128 317.894 301.685 311.721 300.629C305.548 299.573 300.167 300.134 294.853 302.247C289.538 304.359 285.115 307.726 281.616 312.282C278.117 316.837 275.773 322.448 274.618 329.05C273.463 335.652 273.661 342.221 275.344 348.064C277.028 353.874 279.999 358.693 284.29 362.522C288.548 366.318 293.665 368.761 299.606 369.784L299.573 369.751Z"
      fill="white"
    />
    <path d="M441.198 133.228L373.31 121.319L370.396 137.933L438.283 149.843L441.198 133.228Z" fill="white" />
    <path d="M70.8015 377.751L138.689 389.66L141.604 373.046L73.716 361.137L70.8015 377.751Z" fill="white" />
    <path
      d="M209.721 273.924C212.494 268.478 215.729 263.493 219.459 258.938C229.362 246.79 241.311 238.076 255.274 232.761C267.521 228.107 280.428 226.555 293.995 228.107C298.583 219.095 301.917 208.895 303.898 197.507C306.373 183.346 306.307 170.043 303.666 157.598C301.026 145.153 296.14 133.864 288.944 123.796C281.781 113.728 272.604 105.344 261.414 98.6757C250.224 92.0078 237.218 87.3864 222.397 84.7787C202.756 81.3456 184.898 82.3029 168.756 87.7165C152.647 93.1301 139.212 102.307 128.451 115.214C117.723 128.153 110.626 144.328 107.226 163.705L76.5927 349.55L142.315 361.07L160.404 246.79L162.451 247.153C165.158 251.874 168.558 256 172.618 259.532C176.711 263.064 181.332 265.936 186.449 268.148C191.598 270.359 197.375 272.01 203.746 273.132C205.727 273.462 207.674 273.759 209.622 273.99L209.721 273.924ZM184.732 204.109C180.573 200.313 177.635 195.691 175.886 190.212C174.136 184.732 173.839 178.691 175.028 172.056C176.216 165.223 178.626 159.348 182.191 154.429C185.756 149.511 190.146 146.012 195.329 143.866C200.544 141.72 206.222 141.192 212.362 142.282C218.303 143.338 223.387 145.748 227.678 149.544C231.936 153.34 234.94 158.159 236.624 164.002C238.307 169.812 238.538 176.15 237.35 183.016C236.195 189.617 233.851 195.229 230.352 199.784C226.853 204.34 222.43 207.674 217.115 209.819C211.8 211.932 206.189 212.493 200.247 211.437C194.074 210.348 188.925 207.905 184.766 204.142L184.732 204.109Z"
      fill="white"
    />
  </svg>
);

const XIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

export const ShowLinks: React.FC<ShowLinksProps> = ({
  spotifyUrl,
  pocketCastsUrl,
  applePodcastsUrl,
  podyUrl,
  xUrl,
  spotifyLabel = 'Spotify',
}) => {
  const iconClass = 'h-5 w-5';

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {spotifyUrl && (
        <a
          href={spotifyUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={spotifyLabel}
          title={spotifyLabel}
          className="inline-flex items-center justify-center text-[#1DB954] transition hover:opacity-80"
        >
          <SpotifyIcon className={iconClass} />
        </a>
      )}
      {pocketCastsUrl && (
        <a
          href={pocketCastsUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Pocket Casts"
          title="Pocket Casts"
          className="inline-flex items-center justify-center text-rose-500 transition hover:opacity-80"
        >
          <PocketCastsIcon className={iconClass} />
        </a>
      )}
      {applePodcastsUrl && (
        <a
          href={applePodcastsUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Apple Podcasts"
          title="Apple Podcasts"
          className="inline-flex items-center justify-center text-[#9933CC] [data-theme='dark']_&:text-[#b150e2] transition hover:opacity-80"
        >
          <ApplePodcastsIcon className={iconClass} />
        </a>
      )}
      {podyUrl && (
        <a
          href={podyUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Pody"
          title="Pody"
          className="inline-flex items-center justify-center text-[#0077DD] [data-theme='dark']_&:text-[#3898ff] transition hover:opacity-80"
        >
          <PodyIcon className={iconClass} />
        </a>
      )}
      {xUrl && (
        <a
          href={xUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="番組公式X (Twitter)"
          title="番組公式X (Twitter)"
          className="theme-text-secondary inline-flex items-center justify-center transition hover:opacity-80"
        >
          <XIcon className="h-4 w-4" />
        </a>
      )}
    </div>
  );
};
