import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';

import { listCalibrations } from '@/api/calibrations';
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

type CalibrationLoadState = {
  userId: string | null;
  phase: 'idle' | 'loading' | 'ready' | 'error';
  calibration: VocalCalibration | null;
  error: string | null;
};

const CalibrationStatusContext = createContext<CalibrationStatusValue | null>(null);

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

export function CalibrationStatusProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: isAuthLoading } = useAuth();
  const [state, setState] = useState<CalibrationLoadState>({
    userId: null,
    phase: 'idle',
    calibration: null,
    error: null,
  });
  const requestRef = useRef(0);

  const userId = user?.user_id ?? null;
  const userRole = user?.role ?? null;
  const activePatientId = userRole === 'patient' ? userId : null;

  const load = useCallback(
    async (showLoading: boolean) => {
      const requestId = requestRef.current + 1;
      requestRef.current = requestId;
      const patientId = userRole === 'patient' ? userId : null;

      if (!patientId) {
        setState({ userId: null, phase: 'ready', calibration: null, error: null });
        return;
      }

      if (showLoading) {
        setState({ userId: patientId, phase: 'loading', calibration: null, error: null });
      }

      try {
        const calibrations = await listCalibrations();
        if (requestRef.current !== requestId) return;
        setState({
          userId: patientId,
          phase: 'ready',
          calibration: latestCalibratedAudio(calibrations),
          error: null,
        });
      } catch (loadError) {
        if (requestRef.current !== requestId) return;
        setState({
          userId: patientId,
          phase: 'error',
          calibration: null,
          error: getUserFacingError(loadError, 'Could not check your voice calibration.'),
        });
      }
    },
    [userId, userRole]
  );

  useEffect(() => {
    if (isAuthLoading) return;
    // Defer loading so setState runs off the effect body on initial mount.
    const timer = setTimeout(() => {
      void load(false);
    }, 0);
    return () => {
      clearTimeout(timer);
      requestRef.current += 1;
    };
  }, [isAuthLoading, load]);

  const refresh = useCallback(() => {
    if (!activePatientId) return;
    void load(true);
  }, [activePatientId, load]);

  const setCalibration = useCallback(
    (next: VocalCalibration) => {
      requestRef.current += 1;
      setState({
        userId: activePatientId,
        phase: 'ready',
        calibration: hasCalibratedAudio(next) ? next : null,
        error: null,
      });
    },
    [activePatientId]
  );

  const awaitingPatientStatus =
    activePatientId !== null && state.userId !== activePatientId;
  const isLoading = isAuthLoading || awaitingPatientStatus || state.phase === 'loading';
  const matchesActivePatient =
    activePatientId !== null && state.userId === activePatientId && state.phase !== 'loading';
  const error = matchesActivePatient ? state.error : null;
  const calibration = matchesActivePatient ? state.calibration : null;

  const value = useMemo<CalibrationStatusValue>(
    () => ({
      isCalibrated: !isLoading && hasCalibratedAudio(calibration),
      isLoading,
      error,
      refresh,
      setCalibration,
    }),
    [calibration, error, isLoading, refresh, setCalibration]
  );

  return (
    <CalibrationStatusContext.Provider value={value}>
      {children}
    </CalibrationStatusContext.Provider>
  );
}

export function useCalibrationStatus(): CalibrationStatusValue {
  const context = useContext(CalibrationStatusContext);
  if (!context) {
    throw new Error('useCalibrationStatus must be used inside CalibrationStatusProvider');
  }
  return context;
}
