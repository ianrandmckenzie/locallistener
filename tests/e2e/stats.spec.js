import { test, expect } from '@playwright/test';
import { goTo, seedTrack } from './helpers.js';

/**
 * Play-count/listen-time timing itself is covered thoroughly at the unit
 * level (tests/unit/playbackStats.test.js). These E2E checks cover the
 * wiring: stats render for a fresh (unplayed) track, and the Settings
 * toggle actually hides them without needing real-time playback.
 */
test('library shows play stats for an unplayed track and hides them when disabled', async ({ page }) => {
  await page.goto('/');
  await seedTrack(page, 'Fresh Track');
  await page.reload();

  const row = page.getByTestId('track-list');
  await expect(row).toContainText('0 plays');

  await goTo(page, 'settings');
  await page.getByTestId('stats-toggle').uncheck();

  await goTo(page, 'library');
  await expect(page.getByTestId('track-list')).not.toContainText('0 plays');
});
