import { LinearGradient } from 'expo-linear-gradient';
import { Animated, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { useTheme } from '@/hooks/use-theme';

type IntroCardProps = {
  title: string;
  body: string;
  pageLabel?: string;
  contentOpacity?: Animated.Value;
};

export function IntroCard({ title, body, pageLabel, contentOpacity }: IntroCardProps) {
  const theme = useTheme();

  const content = (
    <>
      <View style={styles.headerRow}>
        <Text
          style={{
            color: theme.text,
            fontSize: 25,
            lineHeight: 31,
            fontWeight: '700',
            letterSpacing: -0.3,
            flex: 1,
            minWidth: 0,
          }}
        >
          {title}
        </Text>
        {pageLabel ? (
          <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '800' }}>
            {pageLabel}
          </Text>
        ) : null}
      </View>
      <Text style={{ color: theme.textSecondary, fontSize: 16, lineHeight: 24 }}>{body}</Text>
    </>
  );

  return (
    <LinearGradient
      colors={[theme.surface, theme.primarySoft]}
      style={[styles.card, { borderColor: theme.border }]}
    >
      {contentOpacity ? (
        <Animated.View style={{ opacity: contentOpacity, gap: 12 }}>{content}</Animated.View>
      ) : (
        <View style={{ gap: 12 }}>{content}</View>
      )}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 0,
    borderWidth: 1,
    padding: 24,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
});
