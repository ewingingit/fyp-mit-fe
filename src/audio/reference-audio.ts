import { Platform } from 'react-native';

import { fetchReferenceAudioResponse } from '@/api/phrases';

const webReferenceUrls = new Map<string, string>();

function safePhraseKey(phraseId: string) {
  return phraseId.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export async function prepareReferenceAudio(phraseId: string): Promise<string> {
  const key = safePhraseKey(phraseId);

  if (Platform.OS === 'web') {
    const cached = webReferenceUrls.get(key);
    if (cached) return cached;

    const response = await fetchReferenceAudioResponse(phraseId);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    webReferenceUrls.set(key, url);
    return url;
  }

  const { Directory, File, Paths } = await import('expo-file-system');
  const directory = new Directory(Paths.cache, 'mit-reference-audio');
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }

  const file = new File(directory, `${key}.wav`);
  if (file.exists && file.size > 44) {
    return file.uri;
  }

  const response = await fetchReferenceAudioResponse(phraseId);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (file.exists) file.delete();
  file.create({ overwrite: true });
  await file.write(bytes);
  return file.uri;
}
