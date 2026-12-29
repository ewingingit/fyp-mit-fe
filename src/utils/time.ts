function formatLocaleDateTime(date: Date): string {
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatLastAttempted(value?: string | null): string {
  if (!value) return 'Not attempted';

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Not attempted';

  try {
    return `Last attempted ${formatLocaleDateTime(date)}`;
  } catch {
    return 'Previously attempted';
  }
}

export function formatDateTime(value?: string | null): string | null {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  try {
    return formatLocaleDateTime(date);
  } catch {
    return null;
  }
}

export function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
