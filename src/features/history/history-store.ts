import AsyncStorage from '@react-native-async-storage/async-storage';

import { getStoredSession } from '@/api/token-store';
import type { AttemptResult, EvaluationStatus } from '@/api/types';
import { saveAttemptRecording } from '@/features/history/history-recordings';

const STORAGE_PREFIX = 'mit.history.attempts.v1';
const EVALUATION_STATUSES: readonly EvaluationStatus[] = [
  'pending',
  'processing',
  'completed',
  'failed',
];

export type AttemptHistoryRecord = {
  id: string;
  sessionId: string;
  phraseId: string;
  phraseText: string;
  bpm: number | null;
  phaseNumber: number;
  attemptNumber: number;
  createdAt: string;
  localRecordingUri: string | null;
  attempt: AttemptResult;
};

export type RecordCreatedAttemptInput = {
  phraseId: string;
  phraseText: string;
  bpm: number | null;
  attempt: AttemptResult;
  recordingUri: string | null;
};

function storageKey(userId: string) {
  return `${STORAGE_PREFIX}:${userId}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isEvaluationStatus(value: unknown): value is EvaluationStatus {
  return (
    typeof value === 'string' &&
    EVALUATION_STATUSES.includes(value as EvaluationStatus)
  );
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function numberOrNull(value: unknown): number | null {
  return isFiniteNumber(value) ? value : null;
}

function stringOrNull(value: unknown): string | null {
  return isNonEmptyString(value) ? value : null;
}

function parseAttempt(value: unknown): AttemptResult | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.id) || !isNonEmptyString(value.session_id)) return null;
  if (!isFiniteNumber(value.phase_number) || !isFiniteNumber(value.attempt_number)) return null;
  if (!isEvaluationStatus(value.evaluation_status)) return null;
  if (!isNonEmptyString(value.created_at)) return null;

  return {
    id: value.id,
    session_id: value.session_id,
    phase_number: value.phase_number,
    attempt_number: value.attempt_number,
    recording_path: stringOrNull(value.recording_path),
    evaluation_status: value.evaluation_status,
    pronunciation_score: numberOrNull(value.pronunciation_score),
    prosody_score: numberOrNull(value.prosody_score),
    pitch_score: numberOrNull(value.pitch_score),
    passed: value.passed === true,
    overridden: value.overridden === true,
    error_code: stringOrNull(value.error_code),
    error_message: stringOrNull(value.error_message),
    created_at: value.created_at,
  };
}

function parseHistoryRecord(value: unknown): AttemptHistoryRecord | null {
  if (!isRecord(value)) return null;
  const attempt = parseAttempt(value.attempt);
  if (!attempt) return null;
  if (!isNonEmptyString(value.id) || value.id !== attempt.id) return null;
  if (!isNonEmptyString(value.createdAt)) return null;

  return {
    id: value.id,
    sessionId: isNonEmptyString(value.sessionId) ? value.sessionId : attempt.session_id,
    phraseId: isNonEmptyString(value.phraseId) ? value.phraseId : '',
    phraseText: isNonEmptyString(value.phraseText) ? value.phraseText : 'Therapy phrase',
    bpm: numberOrNull(value.bpm),
    phaseNumber: isFiniteNumber(value.phaseNumber) ? value.phaseNumber : attempt.phase_number,
    attemptNumber: isFiniteNumber(value.attemptNumber)
      ? value.attemptNumber
      : attempt.attempt_number,
    createdAt: value.createdAt,
    localRecordingUri: stringOrNull(value.localRecordingUri),
    attempt,
  };
}

function sortRecords(records: AttemptHistoryRecord[]): AttemptHistoryRecord[] {
  return [...records].sort((a, b) => {
    const left = Date.parse(a.createdAt);
    const right = Date.parse(b.createdAt);
    const safeLeft = Number.isNaN(left) ? 0 : left;
    const safeRight = Number.isNaN(right) ? 0 : right;
    return safeRight - safeLeft;
  });
}

function parseStoredHistory(raw: string | null): AttemptHistoryRecord[] {
  if (!raw) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('Saved attempt history could not be read.');
  }
  if (!Array.isArray(parsed)) {
    throw new Error('Saved attempt history could not be read.');
  }

  return sortRecords(
    parsed.map(parseHistoryRecord).filter((record): record is AttemptHistoryRecord => record !== null)
  );
}

let writeQueue: Promise<void> = Promise.resolve();

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function writeHistory(userId: string, records: AttemptHistoryRecord[]) {
  await AsyncStorage.setItem(storageKey(userId), JSON.stringify(sortRecords(records)));
}

export async function loadAttemptHistory(userId: string): Promise<AttemptHistoryRecord[]> {
  const raw = await AsyncStorage.getItem(storageKey(userId));
  return parseStoredHistory(raw);
}

export async function recordCreatedAttempt(input: RecordCreatedAttemptInput): Promise<void> {
  const session = await getStoredSession();
  const userId = session?.profile.user_id;
  if (!userId) return;

  const localRecordingUri = input.recordingUri
    ? await saveAttemptRecording(input.attempt.id, input.recordingUri)
    : null;

  await enqueueWrite(async () => {
    const records = await loadAttemptHistory(userId);
    if (records.some((record) => record.id === input.attempt.id)) return;

    const record: AttemptHistoryRecord = {
      id: input.attempt.id,
      sessionId: input.attempt.session_id,
      phraseId: input.phraseId,
      phraseText: input.phraseText || 'Therapy phrase',
      bpm: input.bpm,
      phaseNumber: input.attempt.phase_number,
      attemptNumber: input.attempt.attempt_number,
      createdAt: input.attempt.created_at,
      localRecordingUri,
      attempt: input.attempt,
    };
    await writeHistory(userId, [record, ...records]);
  });
}

export async function mergeAttemptSnapshots(attempts: AttemptResult[]): Promise<void> {
  if (attempts.length === 0) return;

  const session = await getStoredSession();
  const userId = session?.profile.user_id;
  if (!userId) return;

  const freshById = new Map(attempts.map((attempt) => [attempt.id, attempt]));
  await enqueueWrite(async () => {
    const records = await loadAttemptHistory(userId);
    let changed = false;
    const next = records.map((record) => {
      const fresh = freshById.get(record.id);
      if (!fresh) return record;
      changed = true;
      return {
        ...record,
        attempt: fresh,
        createdAt: fresh.created_at || record.createdAt,
      };
    });
    if (!changed) return;
    await writeHistory(userId, next);
  });
}
