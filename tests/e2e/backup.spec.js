import { test, expect } from '@playwright/test';
import { goTo, seedTrack, wipeDatabase } from './helpers.js';

/**
 * Device-migration flow: build a small library, export it to a .lap file,
 * wipe the database (simulating a brand-new device), and import the file
 * back. The library and playlists must come back playable.
 */
test('export the library and import it on a "new device"', async ({ page }) => {
  await page.goto('/');

  // Build a library: one track, one playlist containing it.
  const trackId = await seedTrack(page, 'Roundtrip Song');
  await page.reload();
  await goTo(page, 'playlists');
  await page.getByTestId('new-playlist-name').fill('Backup List');
  await page.getByTestId('create-playlist').click();
  await goTo(page, 'library');
  await page.getByTestId(`add-to-playlist-${trackId}`).click();
  await page.getByRole('button', { name: /Backup List/ }).click();

  // Export downloads a .lap file (lives on the Settings tab).
  await goTo(page, 'settings');
  const downloadPromise = page.waitForEvent('download');
  await page.getByTestId('export-library').click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^localplayer-\d{4}-\d{2}-\d{2}\.lap$/);
  const exportPath = await download.path();
  await expect(page.getByTestId('export-status')).toContainText(
    'Exported 1 track and 1 playlist'
  );

  // "New device": wipe everything and confirm the library is empty.
  await wipeDatabase(page);
  await page.reload();
  await expect(page.getByTestId('library-view')).toContainText('No tracks yet');

  // Import stays on the Upload tab.
  await goTo(page, 'upload');
  await page.getByTestId('import-input').setInputFiles(exportPath);
  await expect(page.getByTestId('backup-status')).toContainText(
    'Imported 1 track and 1 playlist'
  );

  // Track and playlist are back, and the track plays.
  await goTo(page, 'library');
  await expect(page.getByTestId('track-list')).toContainText('Roundtrip Song');
  await goTo(page, 'playlists');
  await expect(page.getByTestId('playlist-list')).toContainText('Backup List');
  await page.getByRole('button', { name: /^Backup List/ }).click();
  await expect(page.getByTestId('playlist-tracks')).toContainText('Roundtrip Song');
  await page.getByTestId('play-playlist').click();
  await expect(page.getByTestId('now-playing-title')).toHaveText('Roundtrip Song');
  await expect(page.getByTestId('play-btn')).toHaveAccessibleName('Pause');
});

test('importing a non-export file reports a clear error', async ({ page }) => {
  await page.goto('/');
  await goTo(page, 'upload');
  await page.getByTestId('import-input').setInputFiles({
    name: 'not-an-export.lap',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('this is definitely not a lap file'),
  });
  await expect(page.getByTestId('backup-status')).toContainText('Import failed');
  await goTo(page, 'library');
  await expect(page.getByTestId('library-view')).toContainText('No tracks yet');
});
