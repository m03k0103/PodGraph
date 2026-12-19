import { describe, expect, it } from 'vitest';
import { buildShareSearch, parseUrlState } from '../urlState';
import type { Podcast, Podcaster } from '../../types/schema';

const mockPodcasters: Podcaster[] = [
  { id: 'host-a', name: 'Host A', bio: '' },
  { id: 'host-b', name: 'Host B', bio: '' },
];

const mockPodcasts: Podcast[] = [
  {
    id: 'show-1',
    title: 'Show One',
    imageUrl: 'https://example.invalid/1.jpg',
    hostIds: ['host-a'],
    links: { spotify: 'https://open.spotify.com/show/1111111111111111111111' },
  },
  {
    id: 'show-2',
    title: 'Show Two',
    imageUrl: 'https://example.invalid/2.jpg',
    hostIds: ['host-b'],
    links: { spotify: 'https://open.spotify.com/show/2222222222222222222222' },
  },
];

describe('urlState', () => {
  it('restores default state for empty search', () => {
    expect(
      parseUrlState('', { podcasters: mockPodcasters, podcasts: mockPodcasts })
    ).toEqual({
      mode: 'podcast',
      selection: null,
    });
  });

  it('restores podcast selection and defaults mode to podcast', () => {
    expect(
      parseUrlState('?podcast=show-1', {
        podcasters: mockPodcasters,
        podcasts: mockPodcasts,
      })
    ).toEqual({
      mode: 'podcast',
      selection: { kind: 'podcast', id: 'show-1' },
    });
  });

  it('restores podcaster selection and preserves explicit mode', () => {
    expect(
      parseUrlState('?mode=podcast&podcaster=host-b', {
        podcasters: mockPodcasters,
        podcasts: mockPodcasts,
      })
    ).toEqual({
      mode: 'podcast',
      selection: { kind: 'podcaster', id: 'host-b' },
    });

    expect(
      parseUrlState('?podcaster=host-a', {
        podcasters: mockPodcasters,
        podcasts: mockPodcasts,
      })
    ).toEqual({
      mode: 'podcaster',
      selection: { kind: 'podcaster', id: 'host-a' },
    });
  });

  it('restores link selection with mode and ignores unknown entity IDs', () => {
    expect(
      parseUrlState('?mode=podcaster&link=host-a--host-b', {
        podcasters: mockPodcasters,
        podcasts: mockPodcasts,
      })
    ).toEqual({
      mode: 'podcaster',
      selection: { kind: 'link', linkId: 'host-a--host-b', mode: 'podcaster' },
    });

    expect(
      parseUrlState('?mode=podcaster&podcast=non-existent', {
        podcasters: mockPodcasters,
        podcasts: mockPodcasts,
      })
    ).toEqual({
      mode: 'podcaster',
      selection: null,
    });
  });

  it('serializes share query string cleanly', () => {
    expect(buildShareSearch('podcast', null)).toBe('');
    expect(buildShareSearch('podcaster', null)).toBe('?mode=podcaster');
    expect(buildShareSearch('podcast', { kind: 'podcast', id: 'show-1' })).toBe(
      '?mode=podcast&podcast=show-1'
    );
    expect(buildShareSearch('podcaster', { kind: 'podcaster', id: 'host-a' })).toBe(
      '?mode=podcaster&podcaster=host-a'
    );
    expect(
      buildShareSearch('podcast', { kind: 'link', linkId: 'show-1--show-2', mode: 'podcast' })
    ).toBe('?mode=podcast&link=show-1--show-2');
  });
});
