import { ApiError, fetchApi, requestJson } from '@/api/client';
import type { ApiEnvelope, Phrase } from '@/api/types';

export type CreatePhraseInput = {
  text: string;
  bpm: number;
  question_prompt?: string;
  calibration_id?: string;
};

export async function listPhrases(): Promise<Phrase[]> {
  const phrases = await requestJson<Phrase[]>('/api/v1/phrases', { method: 'GET' });
  if (!Array.isArray(phrases)) {
    throw new ApiError(500, 'Unexpected phrase data from the server.', 'INVALID_RESPONSE');
  }
  return phrases;
}

/**
 * Persist a new intoned phrase.
 *
 * This is the only phrase endpoint that writes to the database and uploads
 * reference audio. Synthesis can take up to the backend renderer timeout, so
 * allow a longer client timeout than standard requests.
 */
export async function createPhrase(input: CreatePhraseInput): Promise<Phrase> {
  const payload = await requestJson<Phrase | ApiEnvelope<Phrase>>(
    '/api/v1/phrases',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
    150_000
  );

  const phrase =
    payload && typeof payload === 'object' && 'data' in payload && payload.data
      ? payload.data
      : (payload as Phrase);

  if (
    !phrase ||
    typeof phrase !== 'object' ||
    typeof phrase.id !== 'string' ||
    typeof phrase.text !== 'string'
  ) {
    throw new ApiError(500, 'Unexpected phrase data from the server.', 'INVALID_RESPONSE');
  }

  return phrase;
}

export type PhrasePreviewInput = {
  text: string;
  bpm: number;
  calibration_id?: string;
};

export type PhrasePreviewAudio = {
  bytes: Uint8Array;
  contentType: string;
  previewId: string | null;
  syllableCount: number | null;
  bpm: number | null;
};

function parseOptionalNumber(value: string | null): number | null {
  if (!value) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Transient Test Phrase preview.
 *
 * The backend synthesizes the draft phrase and returns raw WAV bytes without
 * creating a phrase row, Storage object, therapy session, attempt, score, or
 * History entry. Synthesis can take up to the renderer timeout, so this uses
 * the same longer client timeout as phrase creation.
 */
export async function fetchPhrasePreview(input: PhrasePreviewInput): Promise<PhrasePreviewAudio> {
  const response = await fetchApi(
    '/api/v1/phrases/preview',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
    150_000
  );

  const contentType = response.headers.get('content-type')?.split(';')[0]?.trim() ?? '';
  if (!contentType.toLowerCase().startsWith('audio/')) {
    throw new ApiError(500, 'Unexpected preview audio from the server.', 'INVALID_RESPONSE');
  }

  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength <= 44) {
    throw new ApiError(500, 'The server returned empty preview audio.', 'INVALID_RESPONSE');
  }

  return {
    bytes,
    contentType,
    previewId: response.headers.get('x-preview-id'),
    syllableCount: parseOptionalNumber(response.headers.get('x-syllable-count')),
    bpm: parseOptionalNumber(response.headers.get('x-bpm')),
  };
}

export async function fetchReferenceAudioResponse(phraseId: string): Promise<Response> {
  return fetchApi(
    `/api/v1/phrases/${encodeURIComponent(phraseId)}/reference-audio`,
    { method: 'GET' },
    30_000
  );
}
