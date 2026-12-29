import { StyleSheet, Text, View } from 'react-native';

import type { UserProfile } from '@/api/types';
import { AppIcon } from '@/components/ui/icon';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type ProfileAccountCardProps = {
  profile: UserProfile;
};

function displayNameFromEmail(email: string) {
  const local = email.split('@')[0]?.trim() ?? '';
  if (!local) return email;
  const words = local.replace(/[._-]+/g, ' ').trim();
  if (!words) return email;
  return words.replace(/\b\w/g, (character) => character.toUpperCase());
}

function initialsFromName(name: string, email: string) {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (words[0]?.[0] ?? email[0] ?? '?').toUpperCase();
}

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function ProfileAccountCard({ profile }: ProfileAccountCardProps) {
  const theme = useTheme();
  const displayName = displayNameFromEmail(profile.email);
  const initials = initialsFromName(displayName, profile.email);
  const roleLabel = profile.role === 'clinician' ? 'Clinician' : 'Patient';
  const roleColors =
    profile.role === 'clinician'
      ? { backgroundColor: theme.sageSoft, borderColor: theme.sage, color: theme.sage }
      : { backgroundColor: theme.primarySoft, borderColor: theme.primary, color: theme.primary };
  const memberSince = formatDate(profile.created_at);

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.identityRow}>
        <View style={[styles.avatar, { backgroundColor: theme.primarySoft }]}>
          <Text style={[styles.avatarText, { color: theme.primary }]}>{initials}</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[styles.name, { color: theme.text }]}>{displayName}</Text>
          <Text style={[styles.email, { color: theme.textSecondary }]}>{profile.email}</Text>
          <View
            style={[
              styles.roleBadge,
              {
                backgroundColor: roleColors.backgroundColor,
                borderColor: roleColors.borderColor,
              },
            ]}
          >
            <AppIcon
              name={
                profile.role === 'clinician'
                  ? { ios: 'stethoscope', android: 'medical_services', web: 'medical_services' }
                  : { ios: 'person', android: 'person', web: 'person' }
              }
              size={16}
              color={roleColors.color}
            />
            <Text style={[styles.roleText, { color: roleColors.color }]}>{roleLabel}</Text>
          </View>
        </View>
      </View>

      <View style={[styles.divider, { backgroundColor: theme.border }]} />

      <View style={styles.metaRow}>
        <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Account ID</Text>
        <Text selectable style={[styles.metaValue, { color: theme.text, fontFamily: Fonts.mono }]}>
          {profile.user_id}
        </Text>
      </View>

      {memberSince ? (
        <View style={styles.metaRow}>
          <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Member since</Text>
          <Text style={[styles.metaValue, { color: theme.text }]}>{memberSince}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 14,
    padding: 18,
    borderRadius: 22,
    borderWidth: 1,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 60,
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
  },
  name: {
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700',
  },
  email: {
    fontSize: 14,
    lineHeight: 20,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 2,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  roleText: {
    fontSize: 12,
    fontWeight: '800',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  metaRow: {
    gap: 4,
  },
  metaLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  metaValue: {
    fontSize: 14,
    lineHeight: 20,
  },
});
