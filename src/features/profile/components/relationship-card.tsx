import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/app-text';
import { AppIcon, type AppIconName } from '@/components/ui/icon';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type RelationshipCardProps = {
  icon: AppIconName;
  title: string;
  subtitle?: string;
  idValue?: string;
  timestamp?: string | null;
  badge?: { label: string; tone: 'primary' | 'sage' | 'coral' };
  children?: ReactNode;
};

export function RelationshipCard({
  icon,
  title,
  subtitle,
  idValue,
  timestamp,
  badge,
  children,
}: RelationshipCardProps) {
  const theme = useTheme();

  const badgeColors =
    badge?.tone === 'sage'
      ? { backgroundColor: theme.sageSoft, borderColor: theme.sage, color: theme.sage }
      : badge?.tone === 'coral'
        ? { backgroundColor: theme.coralSoft, borderColor: theme.coral, color: theme.coral }
        : { backgroundColor: theme.primarySoft, borderColor: theme.primary, color: theme.primary };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.topRow}>
        <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
          <AppIcon name={icon} size={22} color={theme.primary} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
            {badge ? (
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: badgeColors.backgroundColor,
                    borderColor: badgeColors.borderColor,
                  },
                ]}
              >
                <Text style={[styles.badgeText, { color: badgeColors.color }]}>{badge.label}</Text>
              </View>
            ) : null}
          </View>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
          ) : null}
          {idValue ? (
            <Text selectable style={[styles.idValue, { color: theme.text, fontFamily: Fonts.mono }]}>
              {idValue}
            </Text>
          ) : null}
          {timestamp ? (
            <Text style={[styles.timestamp, { color: theme.textSecondary }]}>{timestamp}</Text>
          ) : null}
        </View>
      </View>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconCircle: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  title: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  idValue: {
    fontSize: 12,
    lineHeight: 17,
  },
  timestamp: {
    fontSize: 12,
    lineHeight: 17,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
});
