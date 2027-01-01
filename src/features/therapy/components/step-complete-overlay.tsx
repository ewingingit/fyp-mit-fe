import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

type StepCompleteOverlayProps = {
  onNext: () => void;
  onReplay: () => void;
  nextAccessibilityLabel?: string;
  replaying?: boolean;
  warning?: string | null;
};

export function StepCompleteOverlay({
  onNext,
  onReplay,
  nextAccessibilityLabel,
  replaying = false,
  warning,
}: StepCompleteOverlayProps) {
  const theme = useTheme();
  const reducedMotion = useReducedMotion();
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: reducedMotion ? 0 : 220,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [opacity, reducedMotion]);

  return (
    <Animated.View style={[styles.overlay, { opacity }]} accessibilityViewIsModal>
      <View style={styles.content}>
        <Pressable
          onPress={onNext}
          accessibilityRole="button"
          accessibilityLabel={nextAccessibilityLabel ?? 'Next step'}
          style={({ pressed }) => ({
            width: 156,
            height: 156,
            borderRadius: 78,
            backgroundColor: theme.sage,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 4,
            borderWidth: 3,
            borderColor: theme.background,
            shadowColor: '#0B2225',
            shadowOpacity: 0.28,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 8 },
            elevation: 8,
            opacity: pressed ? 0.88 : 1,
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          <AppIcon
            name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }}
            size={26}
            color={theme.primaryText}
          />
          <Text
            style={{
              color: theme.primaryText,
              fontSize: 21,
              fontWeight: '900',
              letterSpacing: 1.6,
            }}
          >
            NEXT
          </Text>
        </Pressable>

        <Pressable
          onPress={onReplay}
          disabled={replaying}
          accessibilityRole="button"
          accessibilityLabel={replaying ? 'Playing step example' : 'Replay step audio'}
          accessibilityState={{ disabled: replaying }}
          style={({ pressed }) => ({
            minHeight: 44,
            paddingHorizontal: 18,
            paddingVertical: 10,
            borderRadius: 999,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: 'rgba(251, 248, 242, 0.18)',
            borderWidth: 1,
            borderColor: 'rgba(251, 248, 242, 0.38)',
            opacity: replaying ? 0.65 : pressed ? 0.8 : 1,
          })}
        >
          <AppIcon
            name={{ ios: 'arrow.counterclockwise', android: 'replay', web: 'replay' }}
            size={17}
            color="#FFFDF8"
          />
          <Text style={{ color: '#FFFDF8', fontSize: 14, fontWeight: '700' }}>
            {replaying ? 'Playing…' : 'Replay'}
          </Text>
        </Pressable>

        {warning ? (
          <View style={styles.warningRow} accessibilityLiveRegion="polite">
            <AppIcon
              name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
              size={16}
              color="#FFD7CE"
            />
            <Text style={styles.warningText}>{warning}</Text>
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(10, 28, 31, 0.36)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 15,
    elevation: 15,
  },
  content: {
    alignItems: 'center',
    gap: 18,
  },
  warningRow: {
    maxWidth: 280,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  warningText: {
    color: '#FFF3EE',
    fontSize: 13,
    lineHeight: 18,
    flexShrink: 1,
  },
});
