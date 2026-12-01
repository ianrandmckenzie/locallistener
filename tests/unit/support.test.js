import { describe, it, expect } from 'vitest';
import { groupPendingPodcastSupport, groupPendingSupport, safeSupportUrl } from '../../src/lib/utils/support.js';
import { donationSearchQuery, donationSearchUrl, purchaseSearchQuery, purchaseSearchUrl } from '../../src/lib/utils/supportSearch.js';

describe('groupPendingSupport', () => {
  it('groups unpaid tracks by artist and keeps one card per artist', () => {
    const grouped = groupPendingSupport([
      { id: 1, artist: 'A', title: 'Song 1', album: 'Album 1', paid: false, supportLink: 'https://a.example' },
      { id: 2, artist: 'A', title: 'Song 2', album: 'Album 2', paid: false, supportLink: '' },
      { id: 2.5, artist: 'Podcast Host', title: 'Episode 1', album: 'Show', paid: false, podcastFeedUrl: 'https://pod.example/feed.xml' },
      { id: 3, artist: 'B', title: 'Song 3', album: 'Album 3', paid: true, supportLink: 'https://b.example' },
      { id: 4, artist: '', title: 'Song 4', album: '', paid: false, supportLink: '' },
    ]);

    expect(grouped.map((entry) => entry.artist)).toEqual(['A', 'Unknown artist']);
    expect(grouped[0].songs.map((song) => song.title)).toEqual(['Song 1', 'Song 2']);
    expect(grouped[0].supportLink).toBe('https://a.example');
    expect(grouped[1].songs[0].title).toBe('Song 4');
  });

  it('groups unpaid podcast episodes into one card per podcast', () => {
    const grouped = groupPendingPodcastSupport([
      { id: 1, title: 'Ep B', artist: 'Host', album: 'Show', paid: false, podcastFeedUrl: 'https://pod.example/feed.xml' },
      { id: 2, title: 'Ep A', artist: 'Host', album: 'Show', paid: false, podcastFeedUrl: 'https://pod.example/feed.xml' },
      { id: 3, title: 'Other', artist: 'Host', album: 'Other Show', paid: true, podcastFeedUrl: 'https://other.example/feed.xml' },
    ]);

    expect(grouped).toHaveLength(1);
    expect(grouped[0].title).toBe('Show');
    expect(grouped[0].pendingEpisodeCount).toBe(2);
    expect(grouped[0].pendingEpisodes.map((episode) => episode.title)).toEqual(['Ep A', 'Ep B']);
    expect(grouped[0].supportSearchUrl).toContain('duckduckgo.com');
  });
});

describe('supportSearch', () => {
  it('builds DuckDuckGo queries for donation and purchase links', () => {
    expect(donationSearchQuery('Autechre')).toContain('Patreon');
    expect(purchaseSearchQuery({ artist: 'Autechre', album: 'Tri Repetae' })).toContain('Bandcamp');
  });

  describe('safeSupportUrl', () => {
    it('allows only HTTP(S) URLs', () => {
      expect(safeSupportUrl('https://artist.example/support')).toBe('https://artist.example/support');
      expect(safeSupportUrl('http://artist.example/support')).toBe('http://artist.example/support');
      expect(safeSupportUrl('javascript:alert(1)')).toBeNull();
      expect(safeSupportUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
      expect(safeSupportUrl('not a URL')).toBeNull();
    });
  });

  it('encodes the DuckDuckGo search URLs', () => {
    expect(donationSearchUrl('Autechre')).toMatch(/^https:\/\/duckduckgo\.com\/\?q=/);
    expect(purchaseSearchUrl({ artist: 'Autechre', album: 'Tri Repetae' })).toContain('ia=web');
  });
});
