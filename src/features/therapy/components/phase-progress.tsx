import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

export type PhaseProgressItem = {
  title: string;
};

type PhaseProgressProps = {
  steps: readonly PhaseProgressItem[];
  /** 1-based active step. A value beyond the last step marks every step complete. */
  currentStep: number;
  completedSteps?: readonly number[];
};

export function PhaseProgress({ steps, currentStep, completedSteps = [] }: PhaseProgressProps) {
  const theme = useTheme();
  const total = steps.length;
  const allComplete = currentStep > total;

  return (
    <View style={styles.row} accessibilityRole="text">
      <View style={[styles.connector, { backgroundColor: theme.border }]} />
      {steps.map((step, index) => {
        const stepNumber = index + 1;
        const completed = allComplete || completedSteps.includes(stepNumber);
        const active = !completed && currentStep === stepNumber;
        const stateLabel = completed ? 'completed' : active ? 'current step' : 'upcoming';

        return (
          <View
            key={step.title}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`Step ${stepNumber} of ${total}: ${step.title}, ${stateLabel}`}
            style={[
              styles.circle,
              {
                backgroundColor: completed
                  ? theme.sage
                  : active
                    ? theme.primary
                    : theme.surface,
                borderColor: completed
                  ? theme.sage
                  : active
                    ? theme.primary
                    : theme.border,
                borderWidth: active ? 2 : 1.5,
                transform: [{ scale: active ? 1.08 : 1 }],
              },
            ]}
          >
            {completed ? (
              <AppIcon
                name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                size={18}
                color={theme.primaryText}
              />
            ) : (
              <Text
                style={{
                  color: active ? theme.primaryText : theme.muted,
                  fontSize: 13,
                  fontWeight: '800',
                }}
              >
                {stepNumber}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 6,
    position: 'relative',
  },
  connector: {
    position: 'absolute',
    left: 28,
    right: 28,
    top: '50%',
    height: 2,
    opacity: 0.7,
  },
  circle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
});
