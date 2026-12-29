import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { listAccessRequests, listApprovedPatients } from '@/api/relationships';
import type { ClinicianPatientRequest, PatientProfile, UserRole } from '@/api/types';
import { getUserFacingError } from '@/utils/errors';

export function useProfileRelationships(role: UserRole | null) {
  const [patients, setPatients] = useState<PatientProfile[]>([]);
  const [requests, setRequests] = useState<ClinicianPatientRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      // reloadKey re-runs this focus effect when the user taps Refresh.
      void reloadKey;

      if (!role) {
        setIsLoading(false);
        return;
      }

      let cancelled = false;
      setIsLoading(true);
      setError(null);

      const load =
        role === 'clinician'
          ? listApprovedPatients().then((data) => {
              if (cancelled) return;
              setPatients(data);
              setRequests([]);
            })
          : listAccessRequests().then((data) => {
              if (cancelled) return;
              setRequests(data);
              setPatients([]);
            });

      load
        .catch((loadError) => {
          if (cancelled) return;
          setError(
            getUserFacingError(
              loadError,
              role === 'clinician'
                ? 'Could not load your patients. Please try again.'
                : 'Could not load your care connections. Please try again.'
            )
          );
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });

      return () => {
        cancelled = true;
      };
    }, [role, reloadKey])
  );

  const reload = useCallback(() => {
    setReloadKey((value) => value + 1);
  }, []);

  return { patients, requests, isLoading, error, reload };
}
