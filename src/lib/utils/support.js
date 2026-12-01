import { groupPodcasts } from './podcasts.js';
import { donationSearchUrl } from './supportSearch.js';

function cleanText(value) {
  return String(value || '').trim();
}

/** Accept only web URLs for links opened from the support view. */
export function safeSupportUrl(value) {
  try {
    const url = new URL(cleanText(value));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

function isPodcastTrack(track) {
  return !!track?.podcastFeedUrl || !!track?.podcastLocalKey || track?.source?.kind === 'podcast-episode';
}

/**
 * Groups unpaid non-podcast tracks by artist so the support view can show one
 * entry per artist with a summary of the remaining unmarked songs.
 */
export function groupPendingSupport(tracks) {
  const groups = new Map();

  for (const track of tracks || []) {
    if (track?.paid) continue;
    if (isPodcastTrack(track)) continue;
    const artist = String(track?.artist || '').trim() || 'Unknown artist';
    const title = String(track?.title || '').trim() || 'Untitled';
    const link = String(track?.supportLink || '').trim();

    let group = groups.get(artist);
    if (!group) {
      group = { artist, songs: [], supportLink: '' };
      groups.set(artist, group);
    }

    group.songs.push({
      id: track?.id,
      title,
      album: String(track?.album || '').trim(),
      supportLink: link,
    });
    if (!group.supportLink && link) group.supportLink = link;
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      songs: group.songs.sort((a, b) => a.title.localeCompare(b.title)),
    }))
    .sort((a, b) => a.artist.localeCompare(b.artist));
}

/**
 * Groups unpaid podcast episodes by podcast so the support view can show one
 * entry per podcast instead of one entry per episode.
 */
export function groupPendingPodcastSupport(tracks) {
  return groupPodcasts(tracks)
    .map((podcast) => {
      const pendingEpisodes = podcast.episodes
        .filter((episode) => !episode.paid)
        .sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')));
      if (pendingEpisodes.length === 0) return null;
      return {
        ...podcast,
        pendingEpisodes,
        pendingEpisodeCount: pendingEpisodes.length,
        supportLink: cleanText(podcast.supportLink),
        supportSearchUrl: donationSearchUrl(podcast.artist || podcast.title),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.title.localeCompare(b.title));
}
