function cleanText(value) {
  return String(value || '').trim();
}

function resolveUrl(value, baseUrl) {
  const raw = cleanText(value);
  if (!raw) return '';
  try {
    return new URL(raw, baseUrl).toString();
  } catch {
    return raw;
  }
}

function firstText(node, selectors) {
  for (const selector of selectors) {
    const el = node.querySelector(selector);
    const value = cleanText(el?.textContent);
    if (value) return value;
  }
  return '';
}

function firstAttr(node, selectors, attr) {
  for (const selector of selectors) {
    const el = node.querySelector(selector);
    const value = cleanText(el?.getAttribute(attr));
    if (value) return value;
  }
  return '';
}

export async function fetchPodcastFeed(feedUrl) {
  const normalizedFeedUrl = new URL(feedUrl).toString();
  const res = await fetch(normalizedFeedUrl);
  if (!res.ok) throw new Error(`Could not fetch feed (${res.status}).`);
  const xml = await res.text();
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('That URL does not look like a podcast feed.');

  const root = doc.querySelector('channel') ?? doc.documentElement;
  const title = firstText(root, ['title']) || 'Untitled Podcast';
  const description = firstText(root, ['description', 'subtitle', 'summary']);
  const author = firstText(root, ['itunes\\:author', 'author', 'managingEditor', 'creator']);
  const artwork =
    firstAttr(root, ['itunes\\:image'], 'href') ||
    resolveUrl(firstText(root, ['image > url']), normalizedFeedUrl) ||
    resolveUrl(firstAttr(root, ['image'], 'href'), normalizedFeedUrl);

  const episodes = [...doc.querySelectorAll('item, entry')]
    .map((item) => {
      const enclosure = item.querySelector('enclosure');
      const episodeUrl = resolveUrl(
        enclosure?.getAttribute('url') || firstText(item, ['link']),
        normalizedFeedUrl
      );
      if (!episodeUrl) return null;
      const durationText = firstText(item, ['itunes\\:duration']);
      const durationParts = durationText.split(':').map((part) => Number(part));
      const duration = durationParts.every(Number.isFinite) && durationParts.length > 0
        ? durationParts.reduce((total, part) => total * 60 + part, 0)
        : 0;
      return {
        title: firstText(item, ['title']) || 'Untitled episode',
        guid: firstText(item, ['guid', 'id']) || episodeUrl,
        url: episodeUrl,
        publishedAt: firstText(item, ['pubDate', 'published', 'updated']),
        duration,
        author: firstText(item, ['author', 'itunes\\:author']) || author,
        artwork: firstAttr(item, ['itunes\\:image'], 'href') || artwork,
        description: firstText(item, ['description', 'summary']) || '',
      };
    })
    .filter(Boolean);

  return { url: normalizedFeedUrl, title, description, author, artwork, episodes };
}

export function podcastGroupKey(track) {
  return cleanText(track?.podcastFeedUrl || track?.podcastGroupKey || track?.podcastLocalKey);
}

export function podcastTitle(track) {
  return cleanText(track?.podcastTitle || track?.album || track?.artist || 'Podcast');
}

export function groupPodcasts(tracks) {
  const groups = new Map();
  for (const track of tracks || []) {
    const key = podcastGroupKey(track);
    if (!key) continue;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        title: podcastTitle(track),
        artist: cleanText(track?.artist),
        description: cleanText(track?.podcastDescription),
        artwork: track?.podcastArtwork ?? track?.artwork ?? null,
        feedUrl: cleanText(track?.podcastFeedUrl),
        local: !cleanText(track?.podcastFeedUrl),
        supportLink: cleanText(track?.supportLink),
        episodes: [],
      };
      groups.set(key, group);
    }
    group.episodes.push(track);
    if (!group.title) group.title = podcastTitle(track);
    if (!group.description && cleanText(track?.podcastDescription)) {
      group.description = cleanText(track.podcastDescription);
    }
    if (!group.artwork && (track?.podcastArtwork ?? track?.artwork)) {
      group.artwork = track.podcastArtwork ?? track.artwork;
    }
    if (!group.supportLink && cleanText(track?.supportLink)) {
      group.supportLink = cleanText(track.supportLink);
    }
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      episodes: group.episodes.sort((a, b) => {
        const left = a.podcastPublishedAt || a.podcastEpisodeGuid || a.title || '';
        const right = b.podcastPublishedAt || b.podcastEpisodeGuid || b.title || '';
        return String(right).localeCompare(String(left));
      }),
      downloadedCount: group.episodes.filter((episode) => episode.fileBlob || episode.podcastDownloaded).length,
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function downloadStateLabel(group) {
  if (!group.episodes.length) return 'No episodes';
  if (group.downloadedCount === group.episodes.length) return 'Downloaded';
  if (group.downloadedCount === 0) return 'Stream on demand';
  return `${group.downloadedCount}/${group.episodes.length} downloaded`;
}
