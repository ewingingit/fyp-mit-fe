import { requestEnvelope } from '@/api/client';
import type { ClinicianPatientRequest, PatientProfile } from '@/api/types';

export async function listApprovedPatients(): Promise<PatientProfile[]> {
  const data = await requestEnvelope<PatientProfile[]>(
    '/api/v1/patients',
    { method: 'GET' },
    20_000
  );
  return Array.isArray(data) ? data : [];
}

export async function listAccessRequests(): Promise<ClinicianPatientRequest[]> {
  const data = await requestEnvelope<ClinicianPatientRequest[]>(
    '/api/v1/clinician-patient-requests',
    { method: 'GET' },
    20_000
  );
  return Array.isArray(data) ? data : [];
}

export async function createAccessRequest(patientId: string): Promise<ClinicianPatientRequest> {
  return requestEnvelope<ClinicianPatientRequest>(
    '/api/v1/clinician-patient-requests',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patient_id: patientId }),
    },
    20_000
  );
}

export async function approveAccessRequest(requestId: string): Promise<ClinicianPatientRequest> {
  return requestEnvelope<ClinicianPatientRequest>(
    `/api/v1/clinician-patient-requests/${encodeURIComponent(requestId)}/approve`,
    { method: 'POST' },
    20_000
  );
}

export async function rejectAccessRequest(requestId: string): Promise<ClinicianPatientRequest> {
  return requestEnvelope<ClinicianPatientRequest>(
    `/api/v1/clinician-patient-requests/${encodeURIComponent(requestId)}/reject`,
    { method: 'POST' },
    20_000
  );
}

export async function revokeClinicianAccess(clinicianId: string): Promise<void> {
  await requestEnvelope<null>(
    `/api/v1/clinician-patient-relationships/${encodeURIComponent(clinicianId)}`,
    { method: 'DELETE' },
    15_000
  );
}
