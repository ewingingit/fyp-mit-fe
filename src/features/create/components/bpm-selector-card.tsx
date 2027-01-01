import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { BPM_OPTIONS, MAX_BPM, MIN_BPM } from '@/features/create/phrase-draft';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

type BpmSelectorCardProps = {
  bpm: number;
  onSelect: (bpm: number) => void;
  disabled?: boolean;
};

export function BpmSelectorCard({ bpm, onSelect, disabled = false }: BpmSelectorCardProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const [isOpen, setIsOpen] = useState(false);

  const open = () => {
    if (disabled) return;
    setIsOpen(true);
  };

  const close = () => setIsOpen(false);

  const select = (value: number) => {
    onSelect(value);
    setIsOpen(false);
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <Text accessibilityRole="header" style={[styles.label, { color: theme.text }]}>
        Tempo
      </Text>

      <Pressable
        onPress={open}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`Tempo ${bpm} beats per minute. Change tempo.`}
        accessibilityHint={`Opens a list of tempos from ${MIN_BPM} to ${MAX_BPM} beats per minute.`}
        accessibilityState={{ disabled }}
        style={({ pressed }) => [
          styles.selectButton,
          {
            backgroundColor: theme.background,
            borderColor: theme.border,
            opacity: disabled ? 0.55 : pressed ? 0.82 : 1,
          },
        ]}
      >
        <View style={styles.valueRow}>
          <Text style={[styles.value, { color: theme.text }]}>{bpm}</Text>
          <Text style={[styles.unit, { color: theme.textSecondary }]}>BPM</Text>
        </View>

        <View style={styles.changeRow}>
          <Text style={[styles.changeText, { color: theme.primary }]}>Change</Text>
          <AppIcon
            name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
            size={18}
            color={theme.primary}
          />
        </View>
      </Pressable>

      <Modal
        visible={isOpen}
        transparent
        animationType={reducedMotion ? 'none' : 'fade'}
        onRequestClose={close}
      >
        <View
          style={[
            styles.overlay,
            {
              paddingBottom: Math.max(16, insets.bottom + 12),
              paddingTop: Math.max(16, insets.top + 12),
            },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={close}
            accessible={false}
            importantForAccessibility="no"
          />

          <View
            style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}
            accessibilityViewIsModal
          >
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleBlock}>
                <Text accessibilityRole="header" style={[styles.sheetTitle, { color: theme.text }]}>
                  Choose tempo
                </Text>
                <Text style={[styles.sheetSubtitle, { color: theme.textSecondary }]}>
                  {MIN_BPM}–{MAX_BPM} beats per minute
                </Text>
              </View>

              <Pressable
                onPress={close}
                accessibilityRole="button"
                accessibilityLabel="Close tempo picker"
                style={({ pressed }) => [
                  styles.closeButton,
                  {
                    backgroundColor: theme.backgroundElement,
                    borderColor: theme.border,
                    opacity: pressed ? 0.78 : 1,
                  },
                ]}
              >
                <AppIcon
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  size={20}
                  color={theme.text}
                />
              </Pressable>
            </View>

            <ScrollView
              style={styles.list}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {BPM_OPTIONS.map((option) => {
                const selected = option === bpm;
                return (
                  <Pressable
                    key={option}
                    onPress={() => select(option)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${option} beats per minute`}
                    style={({ pressed }) => [
                      styles.option,
                      {
                        backgroundColor: selected ? theme.primarySoft : theme.background,
                        borderColor: selected ? theme.primary : theme.border,
                        opacity: pressed ? 0.82 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.optionText, { color: theme.text }]}>{option} BPM</Text>
                    {selected ? (
                      <View style={styles.selectedMark}>
                        <AppIcon
                          name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                          size={18}
                          color={theme.primary}
                        />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  label: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '700',
  },
  selectButton: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  value: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  changeText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '800',
  },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(11, 34, 37, 0.48)',
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '86%',
    alignSelf: 'center',
    borderRadius: 24,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sheetTitleBlock: {
    flex: 1,
    gap: 2,
  },
  sheetTitle: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
  },
  sheetSubtitle: {
    fontSize: 13.5,
    lineHeight: 18,
  },
  closeButton: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 26,
    borderWidth: 1,
  },
  list: {
    flexGrow: 0,
  },
  listContent: {
    gap: 8,
    paddingBottom: 4,
  },
  option: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
  },
  optionText: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  selectedMark: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
