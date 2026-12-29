import { materializeAudioBytes } from '@/audio/local-audio';

const SAMPLE_RATE = 16_000;
const CLICK_SECONDS = 0.035;
const CLICK_HZ = 1000;

const metronomeUriPromises = new Map<number, Promise<string>>();

function writeAscii(view: DataView, offset: number, text: string) {
  for (let index = 0; index < text.length; index += 1) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
}

export function createMetronomeWav(bpm: number): Uint8Array<ArrayBuffer> {
  const safeBpm = Math.min(200, Math.max(25, bpm));
  const beatSamples = Math.max(1, Math.round((60 / safeBpm) * SAMPLE_RATE));
  const dataLength = beatSamples * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  const clickSamples = Math.min(beatSamples, Math.round(CLICK_SECONDS * SAMPLE_RATE));
  for (let index = 0; index < clickSamples; index += 1) {
    const time = index / SAMPLE_RATE;
    const envelope = Math.exp(-time * 85);
    const sample = Math.sin(2 * Math.PI * CLICK_HZ * time) * envelope * 0.55;
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(44 + index * 2, Math.round(clamped * 32767), true);
  }

  return new Uint8Array(buffer);
}

export function getMetronomeUri(bpm: number): Promise<string> {
  const safeBpm = Math.round(Math.min(200, Math.max(25, bpm)));
  const existing = metronomeUriPromises.get(safeBpm);
  if (existing) return existing;

  const promise = materializeAudioBytes(
    `metronome-${safeBpm}bpm.wav`,
    createMetronomeWav(safeBpm),
    'audio/wav'
  ).catch((error) => {
    metronomeUriPromises.delete(safeBpm);
    throw error;
  });

  metronomeUriPromises.set(safeBpm, promise);
  return promise;
}
