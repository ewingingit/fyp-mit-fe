import type { AttemptResult, EvaluationStatus } from '@/api/types';
import type { AppIconName } from '@/components/ui/icon';
import type { AppTheme } from '@/constants/theme';

export type AttemptStatusTone = 'primary' | 'sage' | 'coral';

export type AttemptStatusMeta = {
  label: string;
  tone: AttemptStatusTone;
  icon: AppIconName;
};

export function attemptToneColors(
  tone: AttemptStatusTone,
  theme: AppTheme
): { background: string; foreground: string; border: string } {
  if (tone === 'sage') {
    return {
      background: theme.sageSoft,
      foreground: theme.sage,
      border: theme.sage,
    };
  }
  if (tone === 'coral') {
    return {
      background: theme.coralSoft,
      foreground: theme.coral,
      border: theme.coral,
    };
  }
  return {
    background: theme.primarySoft,
    foreground: theme.primary,
    border: theme.primary,
  };
}

export function attemptEvaluationMeta(status: EvaluationStatus): AttemptStatusMeta {
  if (status === 'completed') {
    return {
      label: 'Evaluation complete',
      tone: 'sage',
      icon: { ios: 'checkmark', android: 'check', web: 'check' },
    };
  }
  if (status === 'failed') {
    return {
      label: 'Scoring failed',
      tone: 'coral',
      icon: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
    };
  }
  if (status === 'processing') {
    return {
      label: 'Scoring in progress',
      tone: 'primary',
      icon: { ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' },
    };
  }
  return {
    label: 'Evaluation pending',
    tone: 'primary',
    icon: { ios: 'clock', android: 'schedule', web: 'schedule' },
  };
}

export function attemptOutcomeMeta(attempt: AttemptResult): AttemptStatusMeta | null {
  if (attempt.overridden) {
    return {
      label: 'Passed by override',
      tone: 'sage',
      icon: { ios: 'checkmark', android: 'check', web: 'check' },
    };
  }
  if (attempt.evaluation_status !== 'completed') return null;
  if (attempt.passed) {
    return {
      label: 'Passed',
      tone: 'sage',
      icon: { ios: 'checkmark', android: 'check', web: 'check' },
    };
  }
  return {
    label: 'Not passed',
    tone: 'coral',
    icon: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  };
}
