/** Clicks whichever nav variant (desktop sidebar / mobile tabs) is visible. */
export async function goTo(page, viewId) {
  const desktop = page.getByTestId(`nav-${viewId}`);
  if (await desktop.isVisible().catch(() => false)) {
    await desktop.click();
  } else if (viewId === 'settings') {
    await page.getByTestId('mobile-nav-settings-menu').click();
    await page.getByTestId('dropup-all-settings').click();
  } else {
    await page.getByTestId(`mobile-nav-${viewId}`).click();
  }
}

/**
 * Seeds one playable track into LocalAudioPlayerDB; returns its id.
 *
 * The audio is a generated WAV stored as a raw ArrayBuffer rather than a
 * Blob: WebKit's IndexedDB rejects synthetic Blobs written from an ephemeral
 * test context, and the player accepts either representation.
 */
export async function seedTrack(page, title) {
  return page.evaluate(async (trackTitle) => {
    function makeWavBuffer(seconds, rate) {
      const n = seconds * rate;
      const buf = new ArrayBuffer(44 + n * 2);
      const v = new DataView(buf);
      const str = (o, s) => {
        for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i));
      };
      str(0, 'RIFF');
      v.setUint32(4, 36 + n * 2, true);
      str(8, 'WAVE');
      str(12, 'fmt ');
      v.setUint32(16, 16, true);
      v.setUint16(20, 1, true); // PCM
      v.setUint16(22, 1, true); // mono
      v.setUint32(24, rate, true);
      v.setUint32(28, rate * 2, true);
      v.setUint16(32, 2, true);
      v.setUint16(34, 16, true);
      str(36, 'data');
      v.setUint32(40, n * 2, true);
      return buf;
    }

    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('LocalAudioPlayerDB');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    const id = await new Promise((resolve, reject) => {
      const tx = db.transaction('tracks', 'readwrite');
      const req = tx.objectStore('tracks').add({
        title: trackTitle,
        artist: 'E2E Artist',
        album: 'E2E Album',
        duration: 2,
        fileBlob: makeWavBuffer(2, 8000),
        type: 'single',
        timestamps: [],
      });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return id;
  }, title);
}

/** Empties every object store, simulating a brand-new device. */
export async function wipeDatabase(page) {
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const req = indexedDB.open('LocalAudioPlayerDB');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await Promise.all(
      ['tracks', 'playlists', 'playback_state'].map(
        (store) =>
          new Promise((resolve, reject) => {
            const tx = db.transaction(store, 'readwrite');
            tx.objectStore(store).clear();
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
          })
      )
    );
    db.close();
  });
}
