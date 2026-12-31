import { materializeAudioBytes } from '@/audio/local-audio';

export const METRONOME_SAMPLE_RATE = 16_000;
const CLICK_SECONDS = 0.035;
const CLICK_HZ = 1000;

const metronomeUriPromises = new Map<number, Promise<string>>();
const clickSampleCache = new Map<number, Float32Array>();

export function getMetronomeClickSamples(sampleRate = METRONOME_SAMPLE_RATE): Float32Array {
  const cached = clickSampleCache.get(sampleRate);
  if (cached) return cached;

  const count = Math.max(1, Math.round(CLICK_SECONDS * sampleRate));
  const samples = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const time = index / sampleRate;
    const envelope = Math.exp(-time * 85);
    const sample = Math.sin(2 * Math.PI * CLICK_HZ * time) * envelope * 0.55;
    samples[index] = Math.max(-1, Math.min(1, sample));
  }
  clickSampleCache.set(sampleRate, samples);
  return samples;
}

function writeAscii(view: DataView, offset: number, text: string) {
  for (let index = 0; index < text.length; index += 1) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
}

export function createMetronomeWav(bpm: number): Uint8Array<ArrayBuffer> {
  const safeBpm = Math.min(200, Math.max(25, bpm));
  const beatSamples = Math.max(1, Math.round((60 / safeBpm) * METRONOME_SAMPLE_RATE));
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
  view.setUint32(24, METRONOME_SAMPLE_RATE, true);
  view.setUint32(28, METRONOME_SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  const click = getMetronomeClickSamples();
  const clickSamples = Math.min(beatSamples, click.length);
  for (let index = 0; index < clickSamples; index += 1) {
    view.setInt16(44 + index * 2, Math.round(click[index] * 32767), true);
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
