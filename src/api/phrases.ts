import { ApiError, fetchApi, requestJson } from '@/api/client';
import type { Phrase } from '@/api/types';

export async function listPhrases(): Promise<Phrase[]> {
  const phrases = await requestJson<Phrase[]>('/api/v1/phrases', { method: 'GET' });
  if (!Array.isArray(phrases)) {
    throw new ApiError(500, 'Unexpected phrase data from the server.', 'INVALID_RESPONSE');
  }
  return phrases;
}

export async function fetchReferenceAudioResponse(phraseId: string): Promise<Response> {
  return fetchApi(
    `/api/v1/phrases/${encodeURIComponent(phraseId)}/reference-audio`,
    { method: 'GET' },
    30_000
  );
}
