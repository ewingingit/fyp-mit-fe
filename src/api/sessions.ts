import { requestEnvelope } from '@/api/client';
import type { TherapySession } from '@/api/types';

export async function createSession(phraseId: string): Promise<TherapySession> {
  return requestEnvelope<TherapySession>(
    '/api/v1/sessions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phrase_id: phraseId }),
    },
    15_000
  );
}

export async function getSession(sessionId: string): Promise<TherapySession> {
  return requestEnvelope<TherapySession>(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'GET' },
    15_000
  );
}
