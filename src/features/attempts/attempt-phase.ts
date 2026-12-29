/**
 * Backend-scored attempts are numbered 3-5 and correspond to the final three
 * clinical steps. Keep this mapping in one place so labels never imply that
 * clinical step numbers equal backend evaluation phases.
 */
export function attemptPhaseTitle(phaseNumber: number): string {
  if (phaseNumber === 3) return 'Faded Unison';
  if (phaseNumber === 4) return 'Delayed Recall';
  if (phaseNumber === 5) return 'Functional Test';
  return `Evaluation phase ${phaseNumber}`;
}
