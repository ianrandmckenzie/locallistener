import { test, expect } from '@playwright/test';
import { goTo, seedTrack } from './helpers.js';

/**
 * Baseline flow: load the app, create a playlist, add a seeded track to it,
 * and trigger playback from the playlist.
 *
 * Tracks are seeded directly into IndexedDB as a generated WAV so the test
 * does not depend on binary fixtures. The app plays any Blob the browser's
 * audio stack accepts, so this exercises the same code path as an uploaded
 * MP3.
 */

test('load app, create a playlist, and play a track from it', async ({ page }) => {
  await page.goto('/');

  // App boots into the library with an idle player bar.
  await expect(page.getByTestId('library-view')).toBeVisible();
  await expect(page.getByTestId('player-bar')).toContainText('Nothing playing');

  // Create a playlist.
  await goTo(page, 'playlists');
  await page.getByTestId('new-playlist-name').fill('Friday Warmup');
  await page.getByTestId('create-playlist').click();
  await expect(page.getByTestId('playlist-list')).toContainText('Friday Warmup');
  await expect(page.getByTestId('playlist-list')).toContainText('0 tracks');

  // Seed a track (the app opened the DB on boot, so the store exists),
  // then reload so the library picks it up.
  const trackId = await seedTrack(page, 'Test Anthem');
  await page.reload();
  await expect(page.getByTestId('track-list')).toContainText('Test Anthem');

  // Quick-add the track to the playlist from the library.
  await page.getByTestId(`add-to-playlist-${trackId}`).click();
  await page.getByRole('button', { name: /Friday Warmup/ }).click();

  // Open the playlist and start playback.
  await goTo(page, 'playlists');
  await expect(page.getByTestId('playlist-list')).toContainText('1 track');
  await page.getByRole('button', { name: /^Friday Warmup/ }).click();
  await expect(page.getByTestId('playlist-tracks')).toContainText('Test Anthem');
  await page.getByTestId('play-playlist').click();

  // The bottom bar now shows the playing track.
  await expect(page.getByTestId('now-playing-title')).toHaveText('Test Anthem');
  await expect(page.getByTestId('play-btn')).toHaveAccessibleName('Pause');

  // Pause from the global bar.
  await page.getByTestId('play-btn').click();
  await expect(page.getByTestId('play-btn')).toHaveAccessibleName('Play');
});

test('repeat and shuffle toggles cycle through their three states', async ({ page }) => {
  await page.goto('/');

  const repeat = page.getByTestId('repeat-btn');
  await expect(repeat).toHaveAccessibleName('Repeat all'); // default on boot
  await repeat.click();
  await expect(repeat).toHaveAccessibleName('Repeat song');
  await repeat.click();
  await expect(repeat).toHaveAccessibleName("Don't repeat");
  await repeat.click();
  await expect(repeat).toHaveAccessibleName('Repeat all');

  const shuffle = page.getByTestId('shuffle-btn');
  await expect(shuffle).toHaveAccessibleName('Shuffle off');
  await shuffle.click();
  await expect(shuffle).toHaveAccessibleName('Shuffle playlist');
  await shuffle.click();
  await expect(shuffle).toHaveAccessibleName('Shuffle all');
  await shuffle.click();
  await expect(shuffle).toHaveAccessibleName('Shuffle off');
});
