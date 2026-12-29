import { Platform } from 'react-native';

const webAudioUrls = new Map<string, string>();

function safeCacheKey(cacheKey: string) {
  return cacheKey.replace(/[^a-zA-Z0-9._-]/g, '_');
}

/**
 * Writes generated audio bytes to a cache file on native, or a blob URL on web,
 * returning a local source that expo-audio can play without network streaming.
 */
export async function materializeAudioBytes(
  cacheKey: string,
  bytes: Uint8Array,
  mimeType: string
): Promise<string> {
  const key = safeCacheKey(cacheKey);

  if (Platform.OS === 'web') {
    const cached = webAudioUrls.get(key);
    if (cached) return cached;

    const blob = new Blob([bytes as unknown as BlobPart], { type: mimeType });
    const url = URL.createObjectURL(blob);
    webAudioUrls.set(key, url);
    return url;
  }

  const { Directory, File, Paths } = await import('expo-file-system');
  const directory = new Directory(Paths.cache, 'mit-audio');
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }

  const file = new File(directory, key);
  if (file.exists && file.size === bytes.byteLength) {
    return file.uri;
  }

  if (file.exists) file.delete();
  file.create({ overwrite: true });
  await file.write(bytes);
  return file.uri;
}

/**
 * Removes a previously materialized audio source so transient audio (such as a
 * Test Phrase preview) does not outlive the state that produced it.
 */
export async function releaseMaterializedAudio(cacheKey: string): Promise<void> {
  const key = safeCacheKey(cacheKey);

  if (Platform.OS === 'web') {
    const cached = webAudioUrls.get(key);
    if (!cached) return;
    URL.revokeObjectURL(cached);
    webAudioUrls.delete(key);
    return;
  }

  const { Directory, File, Paths } = await import('expo-file-system');
  const directory = new Directory(Paths.cache, 'mit-audio');
  if (!directory.exists) return;

  const file = new File(directory, key);
  if (file.exists) file.delete();
}
