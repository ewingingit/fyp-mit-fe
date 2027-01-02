export const queryKeys = {
  phrases: ['phrases'] as const,
  calibrations: (patientId: string | null) => ['calibrations', patientId] as const,
  relationshipRequests: (userId: string | null) =>
    ['relationships', userId, 'requests'] as const,
  relationshipPatients: (userId: string | null) =>
    ['relationships', userId, 'patients'] as const,
  relationships: (userId: string | null) => ['relationships', userId] as const,
  attempt: (attemptId: string) => ['attempts', attemptId] as const,
};
