import { describe, it, expect, beforeEach } from 'vitest';
import { get } from 'svelte/store';
import {
  queue,
  queueIndex,
  currentTrack,
  enqueueToQueue,
  moveQueueItem,
  removeFromQueue,
  setQueueOrder,
  __resetForTesting,
} from '../../src/lib/stores/audio.js';

beforeEach(() => {
  __resetForTesting();
});

describe('queue store helpers', () => {
  it('appends unique tracks to the queue', () => {
    expect(enqueueToQueue(1)).toBe(true);
    expect(enqueueToQueue(2)).toBe(true);
    expect(enqueueToQueue(2)).toBe(false);
    expect(get(queue)).toEqual([1, 2]);
  });

  it('reorders the queue and keeps the current track index in sync', () => {
    currentTrack.set({ id: 2 });
    setQueueOrder([1, 2, 3]);

    expect(moveQueueItem(0, 2)).toBe(true);
    expect(get(queue)).toEqual([2, 3, 1]);
    expect(get(queueIndex)).toBe(0);
  });

  it('removes queue items without disturbing the current track', () => {
    currentTrack.set({ id: 2 });
    setQueueOrder([1, 2, 3]);

    removeFromQueue(1);
    expect(get(queue)).toEqual([2, 3]);
    expect(get(queueIndex)).toBe(0);
  });
});