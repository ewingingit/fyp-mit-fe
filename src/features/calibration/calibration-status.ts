export type CalibrationStatus = {
  isCalibrated: boolean;
  source: 'prototype' | 'backend';
};

/**
 * Prototype stand-in for the future backend/device calibration state.
 * Replace this source when the calibration screen persists real calibration
 * results; screens consume `useCalibrationStatus()` rather than this constant.
 */
const PROTOTYPE_CALIBRATION_COMPLETE = true;

const PROTOTYPE_STATUS: CalibrationStatus = {
  isCalibrated: PROTOTYPE_CALIBRATION_COMPLETE,
  source: 'prototype',
};

export function getCalibrationStatus(): CalibrationStatus {
  return PROTOTYPE_STATUS;
}

export function useCalibrationStatus(): CalibrationStatus {
  return PROTOTYPE_STATUS;
}
