import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text, TextInput } from '@/components/ui/app-text';
import { AppIcon, type AppIconName } from '@/components/ui/icon';
import type { PhraseDraftAnalysis } from '@/features/create/phrase-draft';
import type { PhraseDraftStatus } from '@/features/create/hooks/use-phrase-draft';
import { useTheme } from '@/hooks/use-theme';

type PhraseComposerCardProps = {
  value: string;
  onChangeText: (value: string) => void;
  analysis: PhraseDraftAnalysis;
  status: PhraseDraftStatus;
  isSaving: boolean;
};

type BadgeTone = 'neutral' | 'positive' | 'error';

const STATUS_BADGE: Record<
  PhraseDraftStatus,
  { label: string; tone: BadgeTone; icon?: AppIconName }
> = {
  empty: { label: 'Draft', tone: 'neutral' },
  invalid: {
    label: 'Needs edits',
    tone: 'error',
    icon: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  },
  unsaved: { label: 'Unsaved draft', tone: 'neutral' },
  'unsaved-changes': { label: 'Unsaved changes', tone: 'neutral' },
  saved: {
    label: 'Saved',
    tone: 'positive',
    icon: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  },
};

export function PhraseComposerCard({
  value,
  onChangeText,
  analysis,
  status,
  isSaving,
}: PhraseComposerCardProps) {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);

  const badge = STATUS_BADGE[status];
  const badgeBackground =
    badge.tone === 'positive'
      ? theme.sageSoft
      : badge.tone === 'error'
        ? theme.coralSoft
        : theme.primarySoft;
  const badgeAccent =
    badge.tone === 'positive'
      ? theme.sage
      : badge.tone === 'error'
        ? theme.coral
        : theme.primary;

  const showInvalidBorder = analysis.issue !== null && analysis.issue !== 'empty';
  const inputBorderColor = showInvalidBorder
    ? theme.coral
    : isFocused
      ? theme.primary
      : theme.border;
  const inputBorderWidth = showInvalidBorder || isFocused ? 2 : 1;

  const syllablesOver = analysis.syllableCount > analysis.maxSyllables;
  const charactersOver = analysis.characterCount > analysis.maxCharacters;

  const showGuidance = analysis.guidance.length > 0;

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.headerRow}>
        <Text accessibilityRole="header" style={[styles.label, { color: theme.text }]}>
          Sentence
        </Text>
        <View
          style={[styles.badge, { backgroundColor: badgeBackground, borderColor: badgeAccent }]}
        >
          {badge.icon ? <AppIcon name={badge.icon} size={13} color={badgeAccent} /> : null}
          <Text style={[styles.badgeText, { color: theme.text }]}>{badge.label}</Text>
        </View>
      </View>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        editable={!isSaving}
        multiline
        textAlignVertical="top"
        autoCapitalize="sentences"
        placeholder="e.g., I want water"
        placeholderTextColor={theme.muted}
        selectionColor={theme.primary}
        accessibilityLabel="Sentence to intone"
        accessibilityHint="Type the sentence you want to turn into an intoned phrase."
        accessibilityState={{ disabled: isSaving }}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.background,
            borderColor: inputBorderColor,
            borderWidth: inputBorderWidth,
          },
        ]}
      />

      <View style={styles.countRow}>
        <View
          style={[
            styles.countChip,
            {
              backgroundColor: syllablesOver ? theme.coralSoft : theme.backgroundElement,
              borderColor: syllablesOver ? theme.coral : theme.border,
            },
          ]}
        >
          <Text style={[styles.countText, { color: theme.text }]}>
            {analysis.syllableCount} / {analysis.maxSyllables} syllables
          </Text>
        </View>

        <View
          style={[
            styles.countChip,
            {
              backgroundColor: charactersOver ? theme.coralSoft : theme.backgroundElement,
              borderColor: charactersOver ? theme.coral : theme.border,
            },
          ]}
        >
          <Text style={[styles.countText, { color: theme.text }]}>
            {analysis.characterCount} / {analysis.maxCharacters} chars
          </Text>
        </View>
      </View>

      {showGuidance ? (
        <View style={styles.messageRow} accessibilityLiveRegion="polite">
          <AppIcon
            name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
            size={15}
            color={theme.coral}
          />
          <Text style={[styles.messageText, { color: theme.coral }]}>{analysis.guidance}</Text>
        </View>
      ) : null}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  label: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '700',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
  },
  input: {
    minHeight: 108,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: 16,
    fontSize: 18,
    lineHeight: 26,
  },
  countRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  countChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  countText: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  messageRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  messageText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
});
