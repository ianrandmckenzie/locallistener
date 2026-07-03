export function isPodcastTrack(track) {
  return !!track?.podcastFeedUrl || !!track?.podcastLocalKey || track?.source?.kind === 'podcast-episode';
}

export function isAudiobookTrack(track) {
  return track?.libraryKind === 'audiobook';
}

export function isMusicTrack(track) {
  return !isPodcastTrack(track) && !isAudiobookTrack(track);
}