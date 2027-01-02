import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { listCalibrations } from '@/api/calibrations';
import { queryKeys } from '@/api/query-keys';
import type { VocalCalibration } from '@/api/types';
import { useAuth } from '@/features/auth/auth-context';
import { getUserFacingError } from '@/utils/errors';

export type CalibrationStatus = {
  isCalibrated: boolean;
  isLoading: boolean;
  error: string | null;
};

export type CalibrationStatusValue = CalibrationStatus & {
  refresh: () => void;
  setCalibration: (calibration: VocalCalibration) => void;
};

const CALIBRATIONS_STALE_TIME_MS = 60_000;

function hasCalibratedAudio(calibration: VocalCalibration | null): boolean {
  return Boolean(
    calibration &&
      typeof calibration.id === 'string' &&
      calibration.id.length > 0 &&
      typeof calibration.recording_path === 'string' &&
      calibration.recording_path.trim().length > 0
  );
}

function latestCalibratedAudio(items: VocalCalibration[]): VocalCalibration | null {
  return (
    items
      .filter(hasCalibratedAudio)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] ?? null
  );
}

export function useCalibrationStatus(): CalibrationStatusValue {
  const { user, isLoading: isAuthLoading } = useAuth();
  const queryClient = useQueryClient();
  const patientId = user?.role === 'patient' ? user.user_id : null;

  const {
    data: calibrationData,
    error: queryError,
    isLoading: isQueryLoading,
    refetch,
  } = useQuery({
    queryKey: queryKeys.calibrations(patientId),
    queryFn: listCalibrations,
    enabled: !isAuthLoading && Boolean(patientId),
    staleTime: CALIBRATIONS_STALE_TIME_MS,
    select: latestCalibratedAudio,
  });

  const calibration = calibrationData ?? null;
  const isLoading = isAuthLoading || (Boolean(patientId) && isQueryLoading);
  const error =
    patientId && queryError && calibrationData === undefined
      ? getUserFacingError(queryError, 'Could not check your voice calibration.')
      : null;

  const refresh = useCallback(() => {
    if (!patientId) return;
    void refetch();
  }, [patientId, refetch]);

  const setCalibration = useCallback(
    (next: VocalCalibration) => {
      if (!patientId) return;
      queryClient.setQueryData<VocalCalibration[]>(
        queryKeys.calibrations(patientId),
        (current) => [next, ...(current ?? []).filter((item) => item.id !== next.id)]
      );
    },
    [patientId, queryClient]
  );

  return useMemo<CalibrationStatusValue>(
    () => ({
      isCalibrated: !isLoading && !error && hasCalibratedAudio(calibration),
      isLoading,
      error,
      refresh,
      setCalibration,
    }),
    [calibration, error, isLoading, refresh, setCalibration]
  );
}
