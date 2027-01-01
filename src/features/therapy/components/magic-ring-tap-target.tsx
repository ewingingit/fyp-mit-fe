import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { MagicRings } from '@/components/ui/magic-ring';
import { useThemeMode } from '@/features/theme/theme-context';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

const BEAT_RING_SCALES = [1.26, 1.19, 1.12] as const;

type MagicRingTapTargetProps = {
  onTap: () => void;
  label: string;
  hint?: string;
  disabled?: boolean;
  size?: number;
  getBeatProgress?: () => number | null;
};

export function MagicRingTapTarget({
  onTap,
  label,
  hint,
  disabled = false,
  size = 224,
  getBeatProgress,
}: MagicRingTapTargetProps) {
  const theme = useTheme();
  const { isDark } = useThemeMode();
  const reducedMotion = useReducedMotion();
  const [pressScale] = useState(() => new Animated.Value(1));
  const [pulseKey, setPulseKey] = useState(0);
  const [beatRings] = useState(() =>
    BEAT_RING_SCALES.map(() => ({
      scale: new Animated.Value(1),
      opacity: new Animated.Value(0),
    }))
  );

  const animatePress = (pressed: boolean) => {
    if (reducedMotion) return;
    Animated.spring(pressScale, {
      toValue: pressed ? 0.9 : 1,
      useNativeDriver: Platform.OS !== 'web',
      friction: 6,
      tension: 140,
    }).start();
  };

  useEffect(() => {
    if (reducedMotion || !getBeatProgress) {
      for (const ring of beatRings) ring.opacity.setValue(0);
      return;
    }

    let frame = 0;
    const update = () => {
      const progress = getBeatProgress();
      if (progress === null) {
        for (const ring of beatRings) ring.opacity.setValue(0);
      } else {
        const clamped = Math.max(0, Math.min(1, progress));
        const envelope = Math.sin(Math.PI * clamped);
        beatRings.forEach((ring, index) => {
          const outer = BEAT_RING_SCALES[index];
          ring.scale.setValue(1 + (outer - 1) * (1 - clamped));
          ring.opacity.setValue(envelope * (0.58 - index * 0.08));
        });
      }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [beatRings, getBeatProgress, reducedMotion]);

  return (
    <View style={{ width: size, height: size }}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {beatRings.map((ring, index) => (
          <Animated.View
            key={index}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: size,
              height: size,
              borderRadius: size / 2,
              borderWidth: 2,
              borderColor: index % 2 === 0 ? theme.primary : theme.sage,
              opacity: ring.opacity,
              transform: [{ scale: ring.scale }],
            }}
          />
        ))}
      </View>

      <Pressable
        onPress={() => {
          animatePress(false);
          setPulseKey((value) => value + 1);
          onTap();
        }}
        onPressIn={() => animatePress(true)}
        onPressOut={() => animatePress(false)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={hint}
        accessibilityState={{ disabled }}
        hitSlop={8}
        style={({ pressed }) => ({
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: theme.surface,
          borderWidth: 1,
          borderColor: theme.border,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#0B2225',
          shadowOpacity: 0.14,
          shadowRadius: 20,
          shadowOffset: { width: 0, height: 10 },
          elevation: 5,
          opacity: disabled ? 0.55 : pressed ? 0.94 : 1,
        })}
      >
        <View style={[StyleSheet.absoluteFill, { pointerEvents: 'none' }]}>
          <MagicRings
            color={theme.primary}
            colorTwo={theme.sage}
            ringCount={5}
            motion="breathe"
            speed={0}
            lineThickness={2.4}
            glow={1.1}
            baseRadius={0.25}
            radiusStep={0.1}
            expansion={0.1}
            clickBurst
            pulseKey={pulseKey}
            intro={false}
            theme={isDark ? 'dark' : 'light'}
            opacity={0.95}
          />
        </View>

        <Animated.View
          style={{
            width: size * 0.38,
            height: size * 0.38,
            borderRadius: size * 0.19,
            backgroundColor: theme.primary,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
            transform: [{ scale: pressScale }],
            pointerEvents: 'none',
          }}
        >
          <AppIcon
            name={{ ios: 'hand.tap.fill', android: 'touch_app', web: 'touch_app' }}
            size={Math.round(size * 0.13)}
            color={theme.primaryText}
          />
          <Text
            style={{
              color: theme.primaryText,
              fontSize: 11,
              fontWeight: '900',
              letterSpacing: 1.2,
            }}
          >
            TAP
          </Text>
        </Animated.View>
      </Pressable>
    </View>
  );
}
