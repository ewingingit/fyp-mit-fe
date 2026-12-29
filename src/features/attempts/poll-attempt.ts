import { getAttempt } from '@/api/attempts';
import type { AttemptResult } from '@/api/types';

export const ATTEMPT_POLL_TIMEOUT_MS = 90_000;

export class AttemptPollTimeoutError extends Error {
  readonly attempt: AttemptResult;

  constructor(attempt: AttemptResult) {
    super('Scoring took longer than expected.');
    this.name = 'AttemptPollTimeoutError';
    this.attempt = attempt;
  }
}

function isTerminal(attempt: AttemptResult) {
  return (
    attempt.evaluation_status === 'completed' || attempt.evaluation_status === 'failed'
  );
}

function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export async function waitForAttempt(
  attemptId: string,
  options: {
    onStatus?: (attempt: AttemptResult) => void;
    shouldStop?: () => boolean;
    timeoutMs?: number;
  } = {}
): Promise<AttemptResult> {
  const timeoutMs = options.timeoutMs ?? ATTEMPT_POLL_TIMEOUT_MS;
  const deadline = Date.now() + timeoutMs;
  let interval = 750;
  let attempt = await getAttempt(attemptId);

  while (!isTerminal(attempt)) {
    options.onStatus?.(attempt);
    if (options.shouldStop?.()) {
      throw new Error('Attempt polling was cancelled.');
    }
    if (Date.now() >= deadline) {
      throw new AttemptPollTimeoutError(attempt);
    }

    await sleep(interval);
    if (options.shouldStop?.()) {
      throw new Error('Attempt polling was cancelled.');
    }
    interval = Math.min(2000, Math.round(interval * 1.25));
    attempt = await getAttempt(attemptId);
  }

  options.onStatus?.(attempt);
  return attempt;
}
