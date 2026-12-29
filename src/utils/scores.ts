export function formatAccuracyScore(score: number | null | undefined): string {
  if (score === null || score === undefined || Number.isNaN(score)) {
    return 'Not available';
  }
  return `${Math.round(score)}%`;
}
