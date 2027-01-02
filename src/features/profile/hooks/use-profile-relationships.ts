import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef } from 'react';

import {
  approveAccessRequest,
  createAccessRequest,
  listAccessRequests,
  listApprovedPatients,
  rejectAccessRequest,
  revokeClinicianAccess,
} from '@/api/relationships';
import { queryKeys } from '@/api/query-keys';
import type { ClinicianPatientRequest } from '@/api/types';
import { useAuth } from '@/features/auth/auth-context';
import { getUserFacingError } from '@/utils/errors';

export function useProfileRelationships() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.user_id ?? null;
  const role = user?.role ?? null;
  const isClinician = role === 'clinician';

  const {
    data: requestData,
    error: requestsError,
    isFetching: isFetchingRequests,
    isPending: isPendingRequests,
    refetch: refetchRequests,
  } = useQuery({
    queryKey: queryKeys.relationshipRequests(userId),
    queryFn: listAccessRequests,
    enabled: Boolean(userId),
  });

  const {
    data: patientData,
    error: patientsError,
    isFetching: isFetchingPatients,
    isPending: isPendingPatients,
    refetch: refetchPatients,
  } = useQuery({
    queryKey: queryKeys.relationshipPatients(userId),
    queryFn: listApprovedPatients,
    enabled: Boolean(userId) && isClinician,
  });

  const firstFocusRef = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (!userId || !role) return;

      if (firstFocusRef.current) {
        firstFocusRef.current = false;
        return;
      }

      void queryClient.invalidateQueries({
        queryKey: queryKeys.relationships(userId),
        refetchType: 'active',
      });
    }, [queryClient, role, userId])
  );

  const reload = useCallback(async () => {
    if (!userId || !role) return;

    if (isClinician) {
      await Promise.all([refetchRequests(), refetchPatients()]);
      return;
    }
    await refetchRequests();
  }, [isClinician, refetchPatients, refetchRequests, role, userId]);

  const upsertRequestInCache = useCallback(
    (updated: ClinicianPatientRequest) => {
      if (!userId) return;

      queryClient.setQueryData<ClinicianPatientRequest[]>(
        queryKeys.relationshipRequests(userId),
        (current) => {
          const items = current ?? [];
          if (!items.some((item) => item.id === updated.id)) {
            return [updated, ...items];
          }
          return items.map((item) => (item.id === updated.id ? updated : item));
        }
      );
    },
    [queryClient, userId]
  );

  const { mutateAsync: createRequestMutation } = useMutation({
    mutationFn: createAccessRequest,
    onSuccess: (created) => {
      upsertRequestInCache(created);
      if (userId) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.relationshipRequests(userId),
        });
      }
    },
  });

  const { mutateAsync: approveRequestMutation } = useMutation({
    mutationFn: approveAccessRequest,
    onSuccess: upsertRequestInCache,
  });

  const { mutateAsync: rejectRequestMutation } = useMutation({
    mutationFn: rejectAccessRequest,
    onSuccess: upsertRequestInCache,
  });

  const { mutateAsync: revokeClinicianMutation } = useMutation({
    mutationFn: revokeClinicianAccess,
    onSuccess: (_result, clinicianId) => {
      if (!userId) return;

      const requestKey = queryKeys.relationshipRequests(userId);
      const current = queryClient.getQueryData<ClinicianPatientRequest[]>(requestKey);
      const hasApprovedRequest = (current ?? []).some(
        (item) => item.clinician_id === clinicianId && item.status === 'approved'
      );

      if (hasApprovedRequest) {
        queryClient.setQueryData<ClinicianPatientRequest[]>(
          requestKey,
          (items) =>
            (items ?? []).filter(
              (item) =>
                !(item.clinician_id === clinicianId && item.status === 'approved')
            )
        );
        return;
      }

      void queryClient.invalidateQueries({ queryKey: requestKey });
    },
  });

  const requestAccess = useCallback(
    async (patientId: string) => {
      await createRequestMutation(patientId);
    },
    [createRequestMutation]
  );

  const approveRequest = useCallback(
    async (requestId: string) => {
      await approveRequestMutation(requestId);
    },
    [approveRequestMutation]
  );

  const rejectRequest = useCallback(
    async (requestId: string) => {
      await rejectRequestMutation(requestId);
    },
    [rejectRequestMutation]
  );

  const revokeClinician = useCallback(
    async (clinicianId: string) => {
      await revokeClinicianMutation(clinicianId);
    },
    [revokeClinicianMutation]
  );

  const requests = requestData ?? [];
  const patients = isClinician ? (patientData ?? []) : [];
  const isLoading =
    Boolean(userId) &&
    (isClinician
      ? isPendingRequests || isPendingPatients
      : isPendingRequests);
  const isRefreshing =
    Boolean(userId) &&
    (isClinician
      ? isFetchingRequests || isFetchingPatients
      : isFetchingRequests);
  const loadError = isClinician ? (requestsError ?? patientsError) : requestsError;
  const error = loadError
    ? getUserFacingError(
        loadError,
        isClinician
          ? 'Could not load your patients. Please try again.'
          : 'Could not load your care connections. Please try again.'
      )
    : null;

  return {
    patients,
    requests,
    isLoading,
    isRefreshing,
    error,
    reload,
    requestAccess,
    approveRequest,
    rejectRequest,
    revokeClinician,
  };
}
