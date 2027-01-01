import { ApiError } from '@/api/client';
import type { AttemptResult } from '@/api/types';

const FRIENDLY_CODE_MESSAGES: Record<string, string> = {
  PHRASE_NOT_FOUND: 'This phrase is no longer available.',
  PHRASE_NOT_READY: 'This phrase is still getting ready. Try again in a moment.',
  REFERENCE_AUDIO_NOT_READY: 'The reference audio is not ready yet. Try again in a moment.',
  SESSION_NOT_FOUND: 'This therapy session could not be found.',
  ATTEMPT_NOT_FOUND: 'This recording attempt could not be found.',
  DUPLICATE_ATTEMPT: 'This attempt was already submitted.',
  PHRASE_NOT_SAVED: 'This recording could not be saved.',
  EMPTY_AUDIO: 'No audio was recorded. Please try again.',
  INVALID_AUDIO: 'The recording could not be read. Please try again.',
  UNSUPPORTED_RECORDING: 'This recording format is not supported. Please try again.',
  AUDIO_TOO_SHORT: 'The recording was too short to score. Please try again.',
  AUDIO_TOO_LONG: 'The recording was too long. Please try again.',
  AUDIO_TOO_LARGE: 'The recording file is too large. Please try again.',
  INVALID_TRIM: 'The recording timing could not be used. Please try again.',
  INVALID_METADATA: 'The recording details could not be prepared. Please try again.',
  VALIDATION_ERROR: 'Some recording details could not be read. Please try again.',
  INTERNAL_ERROR: 'The therapy service ran into a problem. Please try again.',
  SUPABASE_UNAVAILABLE: 'The therapy service is temporarily unavailable. Please try again.',
  FFMPEG_UNAVAILABLE: 'Audio processing is temporarily unavailable. Please try again.',
  STORAGE_UPLOAD_FAILED: 'The recording could not be saved. Please try again.',
  STORAGE_AUDIO_UNAVAILABLE: 'Audio could not be loaded right now. Please try again.',
  INVALID_CREDENTIALS: 'Incorrect email or password. Please try again.',
  UNAUTHORIZED: 'Please sign in again to continue.',
  AUTH_UNAVAILABLE: 'Sign-in is temporarily unavailable. Please try again.',
  FORBIDDEN: 'Your account does not have permission for this action.',
  PATIENT_NOT_FOUND: 'No patient account was found for that ID.',
  REQUEST_NOT_FOUND: 'That access request is no longer available.',
  RELATIONSHIP_NOT_FOUND: 'That care connection was not found.',
  RELATIONSHIP_CONFLICT: 'A pending or approved connection already exists.',
  RELATIONSHIP_UNAVAILABLE: 'Care connections are temporarily unavailable. Please try again.',
  AUTHORIZATION_UNAVAILABLE: 'Access control is temporarily unavailable. Please try again.',
  PROFILE_UNAVAILABLE: 'Profile service is temporarily unavailable. Please try again.',
  PROFILE_UPDATE_FAILED: 'Your profile could not be updated. Please try again.',
};

const ATTEMPT_ERROR_MESSAGES: Record<string, string> = {
  NO_SPEECH: 'No speech or singing was detected in the recording. Please try again.',
  AUDIO_TOO_SHORT: 'The recording was too short to score. Please try again.',
  NO_VOICED_F0: 'No clear pitch was detected in the recording. Please try again.',
  DSP_FAILED: 'The recording could not be analyzed. Please try again or skip this step.',
};

export function getUserFacingError(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    if (error.semanticCode && FRIENDLY_CODE_MESSAGES[error.semanticCode]) {
      return FRIENDLY_CODE_MESSAGES[error.semanticCode];
    }
    if (error.semanticCode === 'NETWORK_ERROR' || error.semanticCode === 'TIMEOUT') {
      return error.message;
    }
    return error.message || fallback;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export function getAttemptFailureMessage(attempt: AttemptResult): string {
  if (attempt.error_code && ATTEMPT_ERROR_MESSAGES[attempt.error_code]) {
    return ATTEMPT_ERROR_MESSAGES[attempt.error_code];
  }
  if (attempt.error_message) return attempt.error_message;
  return 'The recording could not be scored. Please try again.';
}
