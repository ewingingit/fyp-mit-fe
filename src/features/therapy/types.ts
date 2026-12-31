export const CLINICAL_STEPS = [
  { number: 1, title: 'Feel the Beat' }, 
  { number: 2, title: 'Listen' },
  { number: 3, title: 'Sing Along' },
  { number: 4, title: 'Fade Out' },
  { number: 5, title: 'Try Alone' },
  { number: 6, title: 'Answer Back' },
] as const;

export type ClinicalStep = 1 | 2 | 3 | 4 | 5 | 6;

export const FADED_TRIALS = [
  { from: 1, to: 0.75 },
  { from: 0.75, to: 0.35 },
  { from: 0.35, to: 0 },
] as const;

export const FADED_TRIAL_COUNT = FADED_TRIALS.length;

export const LISTEN_REPETITION_COUNT = 2;
export const LISTEN_REPETITION_GAP_MS = 6000;
export const FADED_TRIAL_INTERLUDE_MS = 3000;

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

export type ActivityStage =
  | 'idle'
  | 'listen'
  | 'pause'
  | 'respond'
  | 'trial'
  | 'gap'
  | 'interlude';
