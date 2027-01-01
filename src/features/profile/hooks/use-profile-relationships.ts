import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { listAccessRequests, listApprovedPatients } from '@/api/relationships';
import type { ClinicianPatientRequest, PatientProfile, UserRole } from '@/api/types';
import { getUserFacingError } from '@/utils/errors';

export function useProfileRelationships(role: UserRole | null) {
  const [patients, setPatients] = useState<PatientProfile[]>([]);
  const [requests, setRequests] = useState<ClinicianPatientRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestVersionRef = useRef(0);

  const load = useCallback(async () => {
    if (!role) {
      requestVersionRef.current += 1;
      setIsLoading(false);
      setError(null);
      return;
    }

    const version = requestVersionRef.current + 1;
    requestVersionRef.current = version;
    setIsLoading(true);
    setError(null);

    try {
      if (role === 'clinician') {
        const [patientList, requestList] = await Promise.all([
          listApprovedPatients(),
          listAccessRequests(),
        ]);
        if (requestVersionRef.current !== version) return;
        setPatients(patientList);
        setRequests(requestList);
      } else {
        const requestList = await listAccessRequests();
        if (requestVersionRef.current !== version) return;
        setRequests(requestList);
        setPatients([]);
      }
    } catch (loadError) {
      if (requestVersionRef.current !== version) return;
      setError(
        getUserFacingError(
          loadError,
          role === 'clinician'
            ? 'Could not load your patients. Please try again.'
            : 'Could not load your care connections. Please try again.'
        )
      );
    } finally {
      if (requestVersionRef.current === version) setIsLoading(false);
    }
  }, [role]);

  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        requestVersionRef.current += 1;
      };
    }, [load])
  );

  const reload = useCallback(async () => {
    await load();
  }, [load]);

  const upsertRequest = useCallback((updated: ClinicianPatientRequest) => {
    setRequests((current) => {
      const exists = current.some((item) => item.id === updated.id);
      if (!exists) return [updated, ...current];
      return current.map((item) => (item.id === updated.id ? updated : item));
    });
  }, []);

  const removeRequest = useCallback((requestId: string) => {
    setRequests((current) => current.filter((item) => item.id !== requestId));
  }, []);

  return { patients, requests, isLoading, error, reload, upsertRequest, removeRequest };
}
