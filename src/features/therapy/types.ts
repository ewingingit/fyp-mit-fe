export const CLINICAL_STEPS = [
  { number: 1, title: 'Metronome Primer' },
  { number: 2, title: 'Tap Sync Check' },
  { number: 3, title: 'Listen & Tap' },
  { number: 4, title: 'Faded Unison' },
  { number: 5, title: 'Delayed Recall' },
  { number: 6, title: 'Functional Test' },
] as const;

export type ClinicalStep = 1 | 2 | 3 | 4 | 5 | 6;

export const FADED_TRIAL_VOLUMES = [1, 0.75, 0.5, 0.25] as const;

/**
 * The backend only accepts scored attempts for phases 3, 4, and 5.
 * Clinical vocal steps 4-6 are the recordings that map to those phases:
 * Faded Unison -> 3 (pitch measured), Delayed Recall -> 4 (pitch measured),
 * Functional Test -> 5 (pitch exempt). Clinical steps 1-3 stay local.
 */
export function backendPhaseForStep(step: ClinicalStep): 3 | 4 | 5 | null {
  if (step === 4) return 3;
  if (step === 5) return 4;
  if (step === 6) return 5;
  return null;
}

export function stepTitle(step: ClinicalStep): string {
  return CLINICAL_STEPS[step - 1].title;
}

export type ActivityStage = 'idle' | 'listen' | 'pause' | 'respond' | 'trial';
