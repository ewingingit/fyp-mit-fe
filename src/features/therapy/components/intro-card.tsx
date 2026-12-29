import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '@/components/ui/icon';
import { useTheme } from '@/hooks/use-theme';

type IntroCardProps = {
  phaseTitle: string;
  title: string;
  body: string;
  positionLabel: string;
  promptLabel: string;
};

export function IntroCard({
  phaseTitle,
  title,
  body,
  positionLabel,
  promptLabel,
}: IntroCardProps) {
  const theme = useTheme();

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          shadowColor: '#0B2225',
        },
      ]}
    >
      <View style={styles.topRow}>
        <Text
          style={{
            color: theme.primary,
            fontSize: 12,
            fontWeight: '800',
            letterSpacing: 1.2,
            textTransform: 'uppercase',
            flex: 1,
          }}
        >
          {phaseTitle}
        </Text>
        <Text style={{ color: theme.textSecondary, fontSize: 13, fontWeight: '700' }}>
          {positionLabel}
        </Text>
      </View>

      <View style={{ gap: 10 }}>
        <Text
          style={{
            color: theme.text,
            fontSize: 25,
            lineHeight: 31,
            fontWeight: '700',
            letterSpacing: -0.3,
          }}
        >
          {title}
        </Text>
        <Text style={{ color: theme.textSecondary, fontSize: 16, lineHeight: 24 }}>{body}</Text>
      </View>

      <View
        style={[
          styles.promptRow,
          {
            borderTopColor: theme.border,
          },
        ]}
      >
        <Text style={{ color: theme.primary, fontSize: 15, fontWeight: '800' }}>{promptLabel}</Text>
        <AppIcon
          name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
          size={18}
          color={theme.primary}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 26,
    borderWidth: 1,
    padding: 24,
    gap: 22,
    shadowOpacity: 0.2,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 12 },
    elevation: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  promptRow: {
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
