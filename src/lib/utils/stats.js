/** Formats a listening-time total as "45s", "5m", or "1h 12m" (coarser than track-position formatting). */
export function formatListenDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 1) return '0s';
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

/**
 * Groups tracks by a field (e.g. 'artist' or 'album'), summing play counts
 * and listening time. Missing/blank values are grouped under "Unknown".
 * Sorted by total listening time, descending.
 */
export function aggregateByField(tracks, field) {
  const map = new Map();
  for (const track of tracks) {
    const key = (track[field] || '').trim() || 'Unknown';
    if (!map.has(key)) {
      map.set(key, { name: key, trackCount: 0, playCount: 0, listenSeconds: 0 });
    }
    const entry = map.get(key);
    entry.trackCount++;
    entry.playCount += track.playCount || 0;
    entry.listenSeconds += track.listenSeconds || 0;
  }
  return [...map.values()].sort((a, b) => b.listenSeconds - a.listenSeconds);
}

/** Sums play count and listening time across a set of tracks (e.g. a playlist). */
export function totalStats(tracks) {
  return tracks.reduce(
    (acc, track) => ({
      playCount: acc.playCount + (track.playCount || 0),
      listenSeconds: acc.listenSeconds + (track.listenSeconds || 0),
    }),
    { playCount: 0, listenSeconds: 0 }
  );
}
