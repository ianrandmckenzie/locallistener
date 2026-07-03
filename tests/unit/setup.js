import 'fake-indexeddb/auto';
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer';

// fake-indexeddb's structured clone does not recognize jsdom's Blob class
// and degrades it to a plain object on write. Node's Blob survives the
// round trip and natively implements slice/arrayBuffer/text, so use it as
// the global in unit tests.
globalThis.Blob = NodeBlob;
globalThis.File = NodeFile;
window.Blob = NodeBlob;
window.File = NodeFile;

/**
 * jsdom does not implement HTMLMediaElement playback or object URLs,
 * so tests run against a fake Audio element that tracks state and
 * dispatches the same events the store listens to.
 */
export class FakeAudio extends EventTarget {
  static instances = [];

  constructor() {
    super();
    this.paused = true;
    this.currentTime = 0;
    this.duration = 0;
    this.volume = 1;
    this.muted = false;
    this.src = '';
    this.preload = '';
    FakeAudio.instances.push(this);
  }

  static get last() {
    return FakeAudio.instances[FakeAudio.instances.length - 1];
  }

  play() {
    this.paused = false;
    this.dispatchEvent(new Event('play'));
    return Promise.resolve();
  }

  pause() {
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
  }

  removeAttribute(name) {
    if (name === 'src') this.src = '';
  }
}

globalThis.Audio = FakeAudio;
window.Audio = FakeAudio;

if (typeof URL.createObjectURL !== 'function') {
  let counter = 0;
  URL.createObjectURL = () => `blob:fake-${counter++}`;
  URL.revokeObjectURL = () => {};
}
