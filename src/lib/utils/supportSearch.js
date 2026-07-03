function cleanPart(value) {
  return String(value || '').trim();
}

export function duckDuckGoSearchUrl(query) {
  return `https://duckduckgo.com/?q=${encodeURIComponent(query)}&ia=web`;
}

export function donationSearchQuery(artist) {
  const name = cleanPart(artist);
  return name
    ? `${name} Patreon OR Ko-fi OR Kofi OR Bandcamp OR donations OR support`
    : 'artist donation link';
}

export function purchaseSearchQuery(track = {}) {
  const artist = cleanPart(track.artist);
  const album = cleanPart(track.album);
  const title = cleanPart(track.title);
  const subject = [artist, album || title].filter(Boolean).join(' ');
  return subject
    ? `${subject} Bandcamp OR iTunes OR Apple Music OR Beatport`
    : 'song purchase link';
}

export function donationSearchUrl(artist) {
  return duckDuckGoSearchUrl(donationSearchQuery(artist));
}

export function purchaseSearchUrl(track) {
  return duckDuckGoSearchUrl(purchaseSearchQuery(track));
}
