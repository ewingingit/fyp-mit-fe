import { materializeAudioBytes, releaseMaterializedAudio } from '@/audio/local-audio';

/**
 * Cache keys for transient Test Phrase preview audio. Prefer the backend's
 * stable preview id so the same draft/tempo maps to one local file; fall back
 * to a per-request key if the header is absent.
 */
export function previewAudioCacheKey(previewId: string | null): string {
  if (previewId) return `preview-${previewId}.wav`;
  const suffix = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
  return `preview-${suffix}.wav`;
}

export function materializePreviewAudio(
  cacheKey: string,
  bytes: Uint8Array,
  contentType: string
): Promise<string> {
  return materializeAudioBytes(cacheKey, bytes, contentType);
}

export function releasePreviewAudio(cacheKey: string): Promise<void> {
  return releaseMaterializedAudio(cacheKey);
}
