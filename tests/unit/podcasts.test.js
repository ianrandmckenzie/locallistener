import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fetchPodcastFeed, groupPodcasts, downloadStateLabel } from '../../src/lib/utils/podcasts.js';

beforeEach(() => {
  vi.restoreAllMocks();
});

describe('fetchPodcastFeed', () => {
  it('parses a podcast RSS feed into podcast and episode data', async () => {
    const rss = `
      <rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
        <channel>
          <title>Example Podcast</title>
          <description>Example description</description>
          <itunes:author>Example Author</itunes:author>
          <item>
            <title>Episode One</title>
            <guid>ep-1</guid>
            <pubDate>Mon, 01 Jul 2024 00:00:00 GMT</pubDate>
            <enclosure url="/audio/ep1.mp3" type="audio/mpeg" length="1234" />
          </item>
        </channel>
      </rss>`;

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      text: async () => rss,
    });

    const feed = await fetchPodcastFeed('https://example.com/feed.xml');
    expect(feed.title).toBe('Example Podcast');
    expect(feed.author).toBe('Example Author');
    expect(feed.episodes).toHaveLength(1);
    expect(feed.episodes[0]).toMatchObject({
      title: 'Episode One',
      guid: 'ep-1',
      url: 'https://example.com/audio/ep1.mp3',
    });
  });
});

describe('groupPodcasts', () => {
  it('groups episodes by podcast key and reports download state', () => {
    const groups = groupPodcasts([
      { id: 1, title: 'Ep 1', podcastFeedUrl: 'https://example.com/feed.xml', podcastTitle: 'Example Podcast', podcastDownloaded: true },
      { id: 2, title: 'Ep 2', podcastFeedUrl: 'https://example.com/feed.xml', podcastTitle: 'Example Podcast' },
      { id: 3, title: 'Local 1', podcastLocalKey: 'manual:demo', podcastTitle: 'Manual Podcast', fileBlob: new Blob(['x']) },
    ]);

    expect(groups.map((group) => group.title)).toEqual(['Example Podcast', 'Manual Podcast']);
    expect(downloadStateLabel(groups[0])).toBe('1/2 downloaded');
    expect(downloadStateLabel(groups[1])).toBe('Downloaded');
  });
});
