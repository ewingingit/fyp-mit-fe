import { ApiError, requestEnvelope } from '@/api/client';
import type { VocalCalibration } from '@/api/types';
import { buildCalibrationFormData } from '@/audio/upload';

export async function listCalibrations(): Promise<VocalCalibration[]> {
  const calibrations = await requestEnvelope<VocalCalibration[]>(
    '/api/v1/calibrations',
    { method: 'GET' },
    15_000
  );

  if (!Array.isArray(calibrations)) {
    throw new ApiError(500, 'Unexpected calibration data from the server.', 'INVALID_RESPONSE');
  }

  return calibrations;
}

export async function createCalibration(uri: string): Promise<VocalCalibration> {
  const formData = await buildCalibrationFormData(uri, 'aah');
  const calibration = await requestEnvelope<VocalCalibration>(
    '/api/v1/calibrations',
    { method: 'POST', body: formData },
    60_000
  );

  if (
    !calibration ||
    typeof calibration !== 'object' ||
    typeof calibration.id !== 'string' ||
    calibration.id.length === 0
  ) {
    throw new ApiError(500, 'Unexpected calibration data from the server.', 'INVALID_RESPONSE');
  }

  return calibration;
}
