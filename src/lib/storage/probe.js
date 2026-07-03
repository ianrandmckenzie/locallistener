/** Reads an audio file's duration by loading just its metadata. */
export function probeDurationFromUrl(url) {
  return new Promise((resolve) => {
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.addEventListener('loadedmetadata', () =>
      resolve(Number.isFinite(probe.duration) ? probe.duration : 0)
    );
    probe.addEventListener('error', () => resolve(0));
    probe.src = url;
  });
}

export async function probeDurationFromBlob(blob) {
  const url = URL.createObjectURL(blob);
  try {
    return await probeDurationFromUrl(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
