import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import { FakeAudio } from './setup.js';
import { getDB, addTrack, loadPlaybackState } from '../../src/lib/db.js';
import {
  SHUFFLE_MODES,
  REPEAT_MODES,
  nextShuffleMode,
  nextRepeatMode,
  shuffleArray,
  currentTrack,
  isPlaying,
  volume,
  muted,
  shuffleMode,
  repeatMode,
  queue,
  queueIndex,
  playbackError,
  playFromContext,
  togglePlay,
  next,
  previous,
  setVolume,
  toggleMute,
  cycleShuffle,
  cycleRepeat,
  removeFromQueue,
  __resetForTesting,
} from '../../src/lib/stores/audio.js';

function makeTrack(title) {
  return {
    title,
    artist: 'Test Artist',
    album: 'Test Album',
    duration: 180,
    fileBlob: new Blob(['fake mp3 bytes'], { type: 'audio/mpeg' }),
    type: 'single',
    timestamps: [],
  };
}

async function seedTracks(count) {
  const ids = [];
  for (let i = 0; i < count; i++) {
    ids.push(await addTrack(makeTrack(`Track ${i + 1}`)));
  }
  return ids;
}

beforeEach(async () => {
  const db = await getDB();
  await Promise.all(
    ['tracks', 'playlists', 'playback_state'].map((s) => db.clear(s))
  );
  __resetForTesting();
  FakeAudio.instances.length = 0;
});

describe('mode transition logic', () => {
  it('cycles shuffle off -> playlist -> all -> off', () => {
    expect(nextShuffleMode('off')).toBe('playlist');
    expect(nextShuffleMode('playlist')).toBe('all');
    expect(nextShuffleMode('all')).toBe('off');
  });

  it('cycles repeat all -> song -> off -> all', () => {
    expect(nextRepeatMode('all')).toBe('song');
    expect(nextRepeatMode('song')).toBe('off');
    expect(nextRepeatMode('off')).toBe('all');
  });

  it('boots with repeat "all" and shuffle "off" per spec', () => {
    expect(get(repeatMode)).toBe('all');
    expect(get(shuffleMode)).toBe('off');
  });

  it('cycleRepeat walks the full cycle and persists each step', async () => {
    expect(get(repeatMode)).toBe('all');
    cycleRepeat();
    expect(get(repeatMode)).toBe('song');
    cycleRepeat();
    expect(get(repeatMode)).toBe('off');
    cycleRepeat();
    expect(get(repeatMode)).toBe('all');
    // Persistence is async fire-and-forget; give it a tick.
    await new Promise((r) => setTimeout(r, 0));
    expect((await loadPlaybackState()).repeatMode).toBe('all');
  });

  it('exports the full mode lists', () => {
    expect(SHUFFLE_MODES).toEqual(['off', 'playlist', 'all']);
    expect(REPEAT_MODES).toEqual(['all', 'song', 'off']);
  });
});

describe('shuffleArray', () => {
  it('returns a permutation of the input without mutating it', () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffleArray(input);
    expect(out).toHaveLength(5);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });

  it('is deterministic with an injected rng', () => {
    const rng = () => 0; // always swap with index 0
    expect(shuffleArray([1, 2, 3, 4], rng)).toEqual(shuffleArray([1, 2, 3, 4], rng));
  });

  it('moves keepFirst to the head of the result', () => {
    for (let i = 0; i < 20; i++) {
      expect(shuffleArray([1, 2, 3, 4, 5], Math.random, 3)[0]).toBe(3);
    }
  });
});

describe('queue building and shuffle cycling', () => {
  it('playFromContext with shuffle off preserves context order', async () => {
    const ids = await seedTracks(4);
    await playFromContext(ids, 1);
    expect(get(queue)).toEqual(ids);
    expect(get(queueIndex)).toBe(1);
    expect(get(currentTrack).title).toBe('Track 2');
  });

  it('cycleShuffle to "playlist" reshuffles the context keeping the current track first', async () => {
    const ids = await seedTracks(5);
    await playFromContext(ids, 2);
    await cycleShuffle();
    expect(get(shuffleMode)).toBe('playlist');
    const q = get(queue);
    expect([...q].sort()).toEqual([...ids].sort());
    expect(q[0]).toBe(ids[2]);
    expect(get(queueIndex)).toBe(0);
  });

  it('cycleShuffle to "all" builds a queue from the whole library', async () => {
    const ids = await seedTracks(6);
    const playlistIds = ids.slice(0, 2);
    await playFromContext(playlistIds, 0);
    await cycleShuffle(); // playlist
    await cycleShuffle(); // all
    expect(get(shuffleMode)).toBe('all');
    const q = get(queue);
    expect([...q].sort()).toEqual([...ids].sort());
    expect(q[0]).toBe(ids[0]); // current track stays at the head
  });

  it('cycling back to "off" restores the original context order', async () => {
    const ids = await seedTracks(4);
    await playFromContext(ids, 0);
    await cycleShuffle(); // playlist
    await cycleShuffle(); // all
    await cycleShuffle(); // off
    expect(get(shuffleMode)).toBe('off');
    expect(get(queue)).toEqual(ids);
  });
});

describe('queue navigation and repeat behavior', () => {
  it('next advances through the queue', async () => {
    const ids = await seedTracks(3);
    await playFromContext(ids, 0);
    await next();
    expect(get(queueIndex)).toBe(1);
    expect(get(currentTrack).title).toBe('Track 2');
  });

  it('next wraps to the start when repeat is "all"', async () => {
    const ids = await seedTracks(3);
    await playFromContext(ids, 2);
    expect(get(repeatMode)).toBe('all');
    await next();
    expect(get(queueIndex)).toBe(0);
    expect(get(currentTrack).title).toBe('Track 1');
  });

  it('next at the end stops playback when repeat is "off"', async () => {
    const ids = await seedTracks(3);
    await playFromContext(ids, 2);
    cycleRepeat(); // song
    cycleRepeat(); // off
    await next();
    expect(get(queueIndex)).toBe(2); // did not advance
    expect(get(currentTrack).title).toBe('Track 3');
    expect(get(isPlaying)).toBe(false);
  });

  it('previous goes to the prior track near the start of a song', async () => {
    const ids = await seedTracks(3);
    await playFromContext(ids, 1);
    FakeAudio.last.currentTime = 1.5;
    await previous();
    expect(get(queueIndex)).toBe(0);
  });

  it('previous restarts the current track after 3 seconds', async () => {
    const ids = await seedTracks(3);
    await playFromContext(ids, 1);
    FakeAudio.last.currentTime = 30;
    await previous();
    expect(get(queueIndex)).toBe(1);
    expect(FakeAudio.last.currentTime).toBe(0);
  });

  it('repeat "song" replays the track when it ends', async () => {
    const ids = await seedTracks(2);
    await playFromContext(ids, 0);
    cycleRepeat(); // song
    const el = FakeAudio.last;
    el.currentTime = 180;
    el.dispatchEvent(new Event('ended'));
    await new Promise((r) => setTimeout(r, 0));
    expect(get(queueIndex)).toBe(0);
    expect(el.currentTime).toBe(0);
    expect(el.paused).toBe(false);
  });

  it('ended advances to the next track when not repeating the song', async () => {
    const ids = await seedTracks(2);
    await playFromContext(ids, 0);
    FakeAudio.last.dispatchEvent(new Event('ended'));
    await new Promise((r) => setTimeout(r, 0));
    expect(get(queueIndex)).toBe(1);
    expect(get(currentTrack).title).toBe('Track 2');
  });
});

describe('volume and mute', () => {
  it('setVolume clamps to [0, 1] and applies to the element', async () => {
    const ids = await seedTracks(1);
    await playFromContext(ids, 0);
    setVolume(0.4);
    expect(get(volume)).toBe(0.4);
    expect(FakeAudio.last.volume).toBe(0.4);
    setVolume(1.7);
    expect(get(volume)).toBe(1);
    setVolume(-2);
    expect(get(volume)).toBe(0);
  });

  it('raising the volume unmutes', async () => {
    const ids = await seedTracks(1);
    await playFromContext(ids, 0);
    toggleMute();
    expect(get(muted)).toBe(true);
    expect(FakeAudio.last.muted).toBe(true);
    setVolume(0.8);
    expect(get(muted)).toBe(false);
    expect(FakeAudio.last.muted).toBe(false);
  });

  it('toggleMute flips and persists', async () => {
    toggleMute();
    expect(get(muted)).toBe(true);
    toggleMute();
    expect(get(muted)).toBe(false);
    await new Promise((r) => setTimeout(r, 0));
    expect((await loadPlaybackState()).muted).toBe(false);
  });
});

describe('playback and persistence', () => {
  it('play/pause events update isPlaying and persist state', async () => {
    const ids = await seedTracks(2);
    await playFromContext(ids, 0);
    expect(get(isPlaying)).toBe(true);
    await togglePlay();
    expect(get(isPlaying)).toBe(false);
    await new Promise((r) => setTimeout(r, 0));
    const saved = await loadPlaybackState();
    expect(saved.currentTrackId).toBe(ids[0]);
    expect(saved.queue).toEqual(ids);
    expect(saved.repeatMode).toBe('all');
  });

  it('surfaces a playback error for tracks whose audio cannot be resolved', async () => {
    const id = await addTrack({ ...makeTrack('Broken'), fileBlob: null });
    await playFromContext([id], 0);
    expect(get(playbackError)).toContain('Broken');
    expect(get(currentTrack)).toBeNull();
    expect(get(isPlaying)).toBe(false);
  });

  it('clears the playback error once a playable track loads', async () => {
    const broken = await addTrack({ ...makeTrack('Broken'), fileBlob: null });
    const ids = await seedTracks(1);
    await playFromContext([broken], 0);
    expect(get(playbackError)).not.toBeNull();
    await playFromContext(ids, 0);
    expect(get(playbackError)).toBeNull();
    expect(get(currentTrack).title).toBe('Track 1');
  });

  it('removeFromQueue drops the id and clears the player if it was loaded', async () => {
    const ids = await seedTracks(3);
    await playFromContext(ids, 1);
    removeFromQueue(ids[1]);
    expect(get(queue)).toEqual([ids[0], ids[2]]);
    expect(get(currentTrack)).toBeNull();
    removeFromQueue(ids[0]);
    expect(get(queue)).toEqual([ids[2]]);
  });
});
