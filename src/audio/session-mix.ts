import { getMetronomeClickSamples } from '@/audio/metronome';

/**
 * Session tracks combine the reference phrase and metronome clicks in one WAV
 * so syllable onsets and clicks stay sample-locked on every platform.
 */
type MixReferenceOptions = {
  onsetsMs: readonly number[];
  bpm: number;
  startGain: number;
  endGain: number;
};

type DecodedWav = {
  sampleRate: number;
  samples: Int16Array;
};

function readAscii(bytes: Uint8Array, offset: number, length: number): string {
  let text = '';
  for (let index = 0; index < length; index += 1) {
    text += String.fromCharCode(bytes[offset + index]);
  }
  return text;
}

function writeAscii(view: DataView, offset: number, text: string) {
  for (let index = 0; index < text.length; index += 1) {
    view.setUint8(offset + index, text.charCodeAt(index));
  }
}

export function decodeMonoPcm16Wav(bytes: Uint8Array): DecodedWav {
  if (bytes.byteLength < 44) {
    throw new Error('Reference audio is too small to decode.');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (readAscii(bytes, 0, 4) !== 'RIFF' || readAscii(bytes, 8, 4) !== 'WAVE') {
    throw new Error('Reference audio is not a WAV file.');
  }

  let sampleRate = 0;
  let channels = 0;
  let bitsPerSample = 0;
  let audioFormat = 0;
  let dataOffset = -1;
  let dataSize = 0;

  let offset = 12;
  while (offset + 8 <= bytes.byteLength) {
    const id = readAscii(bytes, offset, 4);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;

    if (id === 'fmt ') {
      if (size < 16) throw new Error('Reference audio format chunk is invalid.');
      audioFormat = view.getUint16(body, true);
      channels = view.getUint16(body + 2, true);
      sampleRate = view.getUint32(body + 4, true);
      bitsPerSample = view.getUint16(body + 14, true);
    } else if (id === 'data') {
      dataOffset = body;
      dataSize = Math.min(size, bytes.byteLength - body);
      break;
    }

    offset = body + size + (size % 2);
  }

  if (audioFormat !== 1 || channels !== 1 || bitsPerSample !== 16) {
    throw new Error('Reference audio must be 16-bit mono PCM.');
  }
  if (sampleRate <= 0 || dataOffset < 0 || dataSize < 2) {
    throw new Error('Reference audio data is missing.');
  }

  const availableSamples = Math.floor(dataSize / 2);
  const samples = new Int16Array(availableSamples);
  for (let index = 0; index < availableSamples; index += 1) {
    samples[index] = view.getInt16(dataOffset + index * 2, true);
  }
  return { sampleRate, samples };
}

export function encodeMonoPcm16Wav(
  samples: Int16Array,
  sampleRate: number
): Uint8Array<ArrayBuffer> {
  const dataLength = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  for (let index = 0; index < samples.length; index += 1) {
    view.setInt16(44 + index * 2, samples[index], true);
  }

  return new Uint8Array(buffer);
}

export function mixReferenceWithMetronome(
  referenceWav: Uint8Array,
  { onsetsMs, bpm, startGain, endGain }: MixReferenceOptions
): Uint8Array<ArrayBuffer> {
  const { sampleRate, samples: reference } = decodeMonoPcm16Wav(referenceWav);
  const output = new Int16Array(reference.length);
  const span = Math.max(1, reference.length - 1);
  const gainDelta = endGain - startGain;

  for (let index = 0; index < reference.length; index += 1) {
    const gain = startGain + gainDelta * (index / span);
    output[index] = Math.round(reference[index] * gain);
  }

  const click = getMetronomeClickSamples(sampleRate);
  const durationMs = (reference.length / sampleRate) * 1000;
  const beatMs = 60000 / Math.max(1, bpm);
  const clickStartMs: number[] =
    onsetsMs.length > 0
      ? onsetsMs.map((value) => value)
      : Array.from(
          { length: Math.max(1, Math.ceil(durationMs / beatMs)) },
          (_, index) => index * beatMs
        );

  for (const onsetMs of clickStartMs) {
    const startSample = Math.round((onsetMs / 1000) * sampleRate);
    if (startSample < 0 || startSample >= output.length) continue;
    const limit = Math.min(click.length, output.length - startSample);
    for (let index = 0; index < limit; index += 1) {
      const mixed = output[startSample + index] + click[index] * 32767;
      output[startSample + index] = Math.max(-32768, Math.min(32767, Math.round(mixed)));
    }
  }

  return encodeMonoPcm16Wav(output, sampleRate);
}
