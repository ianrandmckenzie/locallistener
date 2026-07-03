import { test, expect } from '@playwright/test';
import { goTo } from './helpers.js';

test('storage panel shows quota usage and deployment mode', async ({ page }) => {
  await page.goto('/');
  await goTo(page, 'upload');

  const panel = page.getByTestId('storage-panel');
  await expect(panel).toBeVisible();

  // Both Chromium and WebKit implement navigator.storage.estimate.
  await expect(panel.getByTestId('storage-meter')).toContainText(' of ');

  // Deployment-mode chip reflects the browser's actual capability.
  const folderCapable = await page.evaluate(() => 'showDirectoryPicker' in window);
  await expect(panel).toContainText(
    folderCapable ? 'folder linking available' : 'app storage only'
  );

  // Either persistence is already granted or the request button is offered.
  const persisted = panel.getByTestId('persist-status');
  const persistBtn = panel.getByTestId('persist-btn');
  await expect(persisted.or(persistBtn).first()).toBeVisible();
});

test('linked folders section matches browser capability', async ({ page }) => {
  await page.goto('/');
  await goTo(page, 'upload');

  const section = page.getByTestId('linked-folders');
  await expect(section).toBeVisible();

  const folderCapable = await page.evaluate(() => 'showDirectoryPicker' in window);
  if (folderCapable) {
    await expect(section.getByTestId('link-folder')).toBeVisible();
  } else {
    await expect(section).toContainText("This browser can't link folders");
    await expect(section.getByTestId('link-folder')).toHaveCount(0);
  }
});
