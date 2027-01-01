import { ApiError } from '@/api/client';
import { getUserFacingError } from '@/utils/errors';

export function getProfileActionError(error: unknown, fallback: string): string {
  if (
    error instanceof ApiError &&
    error.semanticCode &&
    error.semanticCode !== 'VALIDATION_ERROR' &&
    error.message
  ) {
    return error.message;
  }
  return getUserFacingError(error, fallback);
}
