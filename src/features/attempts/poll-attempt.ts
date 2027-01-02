import { getAttempt } from '@/api/attempts';
import type { AttemptResult } from '@/api/types';

export const ATTEMPT_POLL_TIMEOUT_MS = 90_000;

const ATTEMPT_POLL_START_MS = 750;
const ATTEMPT_POLL_MAX_MS = 2_000;
const ATTEMPT_POLL_BACKOFF = 1.25;

export class AttemptPollTimeoutError extends Error {
  readonly attempt: AttemptResult;

  constructor(attempt: AttemptResult) {
    super('Scoring took longer than expected.');
    this.name = 'AttemptPollTimeoutError';
    this.attempt = attempt;
  }
}

export function isTerminalAttempt(attempt: AttemptResult): boolean {
  return (
    attempt.evaluation_status === 'completed' || attempt.evaluation_status === 'failed'
  );
}

export function getAttemptPollIntervalMs(retryCount: number): number {
  return Math.min(
    ATTEMPT_POLL_MAX_MS,
    Math.round(ATTEMPT_POLL_START_MS * Math.pow(ATTEMPT_POLL_BACKOFF, Math.max(0, retryCount)))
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
  let pollAttempt = 0;
  let attempt = await getAttempt(attemptId);

  while (!isTerminalAttempt(attempt)) {
    options.onStatus?.(attempt);
    if (options.shouldStop?.()) {
      throw new Error('Attempt polling was cancelled.');
    }
    if (Date.now() >= deadline) {
      throw new AttemptPollTimeoutError(attempt);
    }

    await sleep(getAttemptPollIntervalMs(pollAttempt));
    pollAttempt += 1;
    if (options.shouldStop?.()) {
      throw new Error('Attempt polling was cancelled.');
    }
    attempt = await getAttempt(attemptId);
  }

  options.onStatus?.(attempt);
  return attempt;
}
