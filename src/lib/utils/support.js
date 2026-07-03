/**
 * Groups unpaid tracks by artist so the support view can show one entry per
 * artist with a summary of the remaining unmarked songs.
 */
export function groupPendingSupport(tracks) {
  const groups = new Map();

  for (const track of tracks || []) {
    if (track?.paid) continue;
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
