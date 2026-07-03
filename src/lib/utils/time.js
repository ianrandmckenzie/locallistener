/**
 * Formats a duration in seconds as M:SS, or H:MM:SS when >= 1 hour.
 */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/**
 * Parses a "MM:SS" or "HH:MM:SS" string into seconds.
 * Returns null if the input is not a valid timestamp.
 */
export function parseTimestamp(input) {
  if (typeof input !== 'string') return null;
  const parts = input.trim().split(':');
  if (parts.length < 2 || parts.length > 3) return null;
  if (parts.some((p) => p === '' || !/^\d+$/.test(p))) return null;
  const nums = parts.map(Number);
  // Minutes/seconds fields after the first must be < 60.
  if (nums.slice(1).some((n) => n >= 60)) return null;
  return nums.reduce((acc, n) => acc * 60 + n, 0);
}

/**
 * Given a mix track's timestamps and the playback position, returns the
 * entry currently playing (the last timestamp at or before `time`), or null.
 */
export function currentMixEntry(timestamps, time) {
  if (!Array.isArray(timestamps) || timestamps.length === 0) return null;
  const sorted = [...timestamps].sort((a, b) => a.timeInSeconds - b.timeInSeconds);
  let current = null;
  for (const entry of sorted) {
    if (entry.timeInSeconds <= time) current = entry;
    else break;
  }
  return current;
}
