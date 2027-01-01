import { useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { IntroCard } from '@/features/therapy/components/intro-card';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

export type IntroCardContent = {
  title: string;
  body: string;
  actionLabel?: string;
};

type PhaseIntroOverlayProps = {
  phaseTitle: string;
  cards: readonly IntroCardContent[];
  onComplete: () => void;
};

export function PhaseIntroOverlay({ phaseTitle, cards, onComplete }: PhaseIntroOverlayProps) {
  const reducedMotion = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [transitioning, setTransitioning] = useState(false);
  const [contentOpacity] = useState(() => new Animated.Value(1));
  const [overlayOpacity] = useState(() => new Animated.Value(1));
  const lockRef = useRef(false);

  if (cards.length === 0) return null;

  const safeIndex = Math.min(index, cards.length - 1);
  const card = cards[safeIndex];
  const isLastCard = safeIndex === cards.length - 1;
  const promptLabel = isLastCard
    ? (card.actionLabel ?? 'Tap to begin')
    : (card.actionLabel ?? 'Tap to continue');
  const pageLabel = cards.length > 1 ? `${safeIndex + 1} / ${cards.length}` : undefined;

  const handleTap = () => {
    if (lockRef.current || transitioning) return;
    lockRef.current = true;

    if (isLastCard) {
      if (reducedMotion) {
        onComplete();
        return;
      }

      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: Platform.OS !== 'web',
      }).start(() => {
        onComplete();
      });
      return;
    }

    setTransitioning(true);
    const outDuration = reducedMotion ? 0 : 120;
    const inDuration = reducedMotion ? 0 : 180;

    Animated.timing(contentOpacity, {
      toValue: 0,
      duration: outDuration,
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      setIndex((current) => Math.min(current + 1, cards.length - 1));
      contentOpacity.setValue(0);
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: inDuration,
        useNativeDriver: Platform.OS !== 'web',
      }).start(() => {
        lockRef.current = false;
        setTransitioning(false);
      });
    });
  };

  return (
    <Animated.View
      style={[styles.overlay, { opacity: overlayOpacity }]}
      accessibilityViewIsModal
      importantForAccessibility="yes"
    >
      <Pressable
        style={styles.pressArea}
        onPress={handleTap}
        disabled={transitioning}
        accessibilityRole="button"
        accessibilityLabel={`${phaseTitle}. ${pageLabel ? `Page ${safeIndex + 1} of ${cards.length}. ` : ''}${card.title}. ${card.body}. ${promptLabel}`}
        accessibilityState={{ disabled: transitioning }}
      >
        <IntroCard
          title={card.title}
          body={card.body}
          pageLabel={pageLabel}
          contentOpacity={contentOpacity}
        />
        <Text style={styles.prompt}>{promptLabel}</Text>
      </Pressable>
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
    backgroundColor: 'rgba(10, 28, 31, 0.76)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 20,
    elevation: 20,
  },
  pressArea: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    gap: 16,
  },
  prompt: {
    color: '#FFFDF8',
    fontSize: 14,
    fontWeight: '700',
    opacity: 0.82,
    textAlign: 'center',
  },
});
