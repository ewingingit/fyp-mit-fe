import { requestEnvelope } from '@/api/client';
import type { AttemptResult } from '@/api/types';

export async function submitAttempt(
  sessionId: string,
  formData: FormData
): Promise<AttemptResult> {
  // Do not set Content-Type manually: fetch must add the multipart boundary.
  return requestEnvelope<AttemptResult>(
    `/api/v1/sessions/${encodeURIComponent(sessionId)}/attempts`,
    { method: 'POST', body: formData },
    60_000
  );
}

export async function getAttempt(attemptId: string): Promise<AttemptResult> {
  return requestEnvelope<AttemptResult>(
    `/api/v1/attempts/${encodeURIComponent(attemptId)}`,
    { method: 'GET' },
    15_000
  );
}

export async function overrideAttempt(attemptId: string): Promise<AttemptResult> {
  return requestEnvelope<AttemptResult>(
    `/api/v1/attempts/${encodeURIComponent(attemptId)}/override`,
    { method: 'POST' },
    15_000
  );
}
