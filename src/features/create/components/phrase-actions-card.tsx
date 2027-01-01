import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

type PhraseActionsCardProps = {
  canSave: boolean;
  canDiscard: boolean;
  isSaving: boolean;
  isSavedCurrent: boolean;
  hasSavedVersion: boolean;
  saveError: string | null;
  onSave: () => void;
  onDiscard: () => void;
  onOpenTherapy: () => void;
};

export function PhraseActionsCard({
  canSave,
  canDiscard,
  isSaving,
  isSavedCurrent,
  hasSavedVersion,
  saveError,
  onSave,
  onDiscard,
  onOpenTherapy,
}: PhraseActionsCardProps) {
  const theme = useTheme();

  const saveLabel = isSaving
    ? 'Saving…'
    : saveError
      ? 'Try again'
      : isSavedCurrent
        ? 'Saved'
        : 'Save Phrase';

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      {isSaving ? (
        <View
          style={[
            styles.statusBox,
            { backgroundColor: theme.primarySoft, borderColor: theme.primary },
          ]}
          accessibilityLiveRegion="polite"
        >
          <ActivityIndicator size="small" color={theme.primary} />
          <Text style={[styles.statusText, { color: theme.text }]}>
            Generating audio — up to a minute.
          </Text>
        </View>
      ) : null}

      {saveError ? (
        <View
          style={[
            styles.statusBox,
            { backgroundColor: theme.coralSoft, borderColor: theme.coral },
          ]}
          accessibilityLiveRegion="polite"
        >
          <AppIcon
            name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
            size={16}
            color={theme.coral}
          />
          <Text style={[styles.statusText, { color: theme.text }]}>{saveError}</Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <AppButton
          label={saveLabel}
          onPress={onSave}
          disabled={!canSave}
          accessibilityLabel={saveLabel}
        />

        {hasSavedVersion && isSavedCurrent ? (
          <AppButton
            label="Open Therapy"
            variant="secondary"
            onPress={onOpenTherapy}
            accessibilityLabel="Open Perform Therapy to use the saved phrase"
          />
        ) : null}

        <AppButton
          label="Discard"
          variant="secondary"
          onPress={onDiscard}
          disabled={!canDiscard || isSaving}
          accessibilityLabel="Discard draft"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  statusText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  actions: {
    gap: 10,
  },
});
