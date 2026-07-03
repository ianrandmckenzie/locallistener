import { describe, it, expect } from 'vitest';
import { groupPendingSupport } from '../../src/lib/utils/support.js';
import { donationSearchQuery, donationSearchUrl, purchaseSearchQuery, purchaseSearchUrl } from '../../src/lib/utils/supportSearch.js';

describe('groupPendingSupport', () => {
  it('groups unpaid tracks by artist and keeps one card per artist', () => {
    const grouped = groupPendingSupport([
      { id: 1, artist: 'A', title: 'Song 1', album: 'Album 1', paid: false, supportLink: 'https://a.example' },
      { id: 2, artist: 'A', title: 'Song 2', album: 'Album 2', paid: false, supportLink: '' },
      { id: 3, artist: 'B', title: 'Song 3', album: 'Album 3', paid: true, supportLink: 'https://b.example' },
      { id: 4, artist: '', title: 'Song 4', album: '', paid: false, supportLink: '' },
    ]);

    expect(grouped.map((entry) => entry.artist)).toEqual(['A', 'Unknown artist']);
    expect(grouped[0].songs.map((song) => song.title)).toEqual(['Song 1', 'Song 2']);
    expect(grouped[0].supportLink).toBe('https://a.example');
    expect(grouped[1].songs[0].title).toBe('Song 4');
  });
});

describe('supportSearch', () => {
  it('builds DuckDuckGo queries for donation and purchase links', () => {
    expect(donationSearchQuery('Autechre')).toContain('Patreon');
    expect(purchaseSearchQuery({ artist: 'Autechre', album: 'Tri Repetae' })).toContain('Bandcamp');
  });

  it('encodes the DuckDuckGo search URLs', () => {
    expect(donationSearchUrl('Autechre')).toMatch(/^https:\/\/duckduckgo\.com\/\?q=/);
    expect(purchaseSearchUrl({ artist: 'Autechre', album: 'Tri Repetae' })).toContain('ia=web');
  });
});
