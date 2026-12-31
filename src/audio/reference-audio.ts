import { Platform } from 'react-native';

import { fetchReferenceAudioResponse } from '@/api/phrases';

type ReferenceAudioSource = {
  uri: string;
  bytes: Uint8Array;
};

const webReferenceUrls = new Map<string, string>();
const referenceSources = new Map<string, Promise<ReferenceAudioSource>>();

function safePhraseKey(phraseId: string) {
  return phraseId.replace(/[^a-zA-Z0-9_-]/g, '_');
}

async function loadReferenceSource(phraseId: string): Promise<ReferenceAudioSource> {
  const key = safePhraseKey(phraseId);

  if (Platform.OS === 'web') {
    const cached = webReferenceUrls.get(key);
    if (cached) {
      const bytes = new Uint8Array(await (await fetch(cached)).arrayBuffer());
      return { uri: cached, bytes };
    }

    const response = await fetchReferenceAudioResponse(phraseId);
    const bytes = new Uint8Array(await response.arrayBuffer());
    const contentType = response.headers.get('content-type') || 'audio/wav';
    const blob = new Blob([bytes as unknown as BlobPart], { type: contentType });
    const url = URL.createObjectURL(blob);
    webReferenceUrls.set(key, url);
    return { uri: url, bytes };
  }

  const { Directory, File, Paths } = await import('expo-file-system');
  const directory = new Directory(Paths.cache, 'mit-reference-audio');
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }

  const file = new File(directory, `${key}.wav`);
  if (file.exists && file.size > 44) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    return { uri: file.uri, bytes };
  }

  const response = await fetchReferenceAudioResponse(phraseId);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (file.exists) file.delete();
  file.create({ overwrite: true });
  await file.write(bytes);
  return { uri: file.uri, bytes };
}

export function prepareReferenceSource(phraseId: string): Promise<ReferenceAudioSource> {
  const key = safePhraseKey(phraseId);
  const existing = referenceSources.get(key);
  if (existing) return existing;

  const promise = loadReferenceSource(phraseId).catch((error) => {
    referenceSources.delete(key);
    throw error;
  });
  referenceSources.set(key, promise);
  return promise;
}

export async function prepareReferenceAudio(phraseId: string): Promise<string> {
  const source = await prepareReferenceSource(phraseId);
  return source.uri;
}
