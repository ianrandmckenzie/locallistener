/**
 * Converts a user-picked image into square (1:1) artwork stored as webp.
 * The image is center-cropped, downscaled to at most `size`, and encoded
 * via canvas. Browsers without a webp encoder (older Safari) fall back to
 * whatever the canvas produces (png) — the rest of the app only cares that
 * it's an image Blob.
 *
 * @param {File|Blob} file the source image
 * @param {number} size maximum square edge in px
 * @returns {Promise<Blob>}
 */
export async function imageFileToWebP(file, size = 512, quality = 0.85) {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const side = Math.min(bitmap.width, bitmap.height);
    const sx = (bitmap.width - side) / 2;
    const sy = (bitmap.height - side) / 2;
    const target = Math.min(size, side);

    const canvas = document.createElement('canvas');
    canvas.width = target;
    canvas.height = target;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, sx, sy, side, side, 0, 0, target, target);

    const blob = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality)
    );
    if (!blob) throw new Error('Could not encode the image.');
    return blob;
  } finally {
    bitmap.close();
  }
}
