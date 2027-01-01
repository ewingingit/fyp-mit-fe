import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { UserProfile } from '@/api/types';
import { Text, TextInput } from '@/components/ui/app-text';
import { AppIcon } from '@/components/ui/icon';
import { Fonts } from '@/constants/theme';
import { getProfileActionError } from '@/features/profile/get-profile-action-error';
import { ProfileActionButton } from '@/features/profile/components/profile-action-button';
import { ProfileNotice } from '@/features/profile/components/profile-notice';
import { useTheme } from '@/hooks/use-theme';

const DISPLAY_NAME_MAX_LENGTH = 80;

type ProfileAccountCardProps = {
  profile: UserProfile;
  onSaveName: (displayName: string | null) => Promise<unknown>;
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

export function ProfileAccountCard({ profile, onSaveName }: ProfileAccountCardProps) {
  const theme = useTheme();
  const [isEditing, setIsEditing] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const storedName = profile.display_name?.trim() ?? '';
  const displayName = storedName || displayNameFromEmail(profile.email);
  const initials = initialsFromName(displayName, profile.email);
  const roleLabel = profile.role === 'clinician' ? 'Clinician' : 'Patient';
  const roleColors =
    profile.role === 'clinician'
      ? { backgroundColor: theme.sageSoft, borderColor: theme.sage, color: theme.sage }
      : { backgroundColor: theme.primarySoft, borderColor: theme.primary, color: theme.primary };
  const memberSince = formatDate(profile.created_at);

  const startEditing = () => {
    setDraftName(storedName);
    setError(null);
    setSaved(false);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setIsFocused(false);
    setError(null);
  };

  const handleSave = async () => {
    if (isSaving) return;

    const normalized = draftName.replace(/\s+/g, ' ').trim();
    if (normalized.length > DISPLAY_NAME_MAX_LENGTH) {
      setError(`Display name must be ${DISPLAY_NAME_MAX_LENGTH} characters or fewer.`);
      return;
    }

    setIsSaving(true);
    setError(null);
    setSaved(false);
    try {
      await onSaveName(normalized || null);
      setIsEditing(false);
      setIsFocused(false);
      setSaved(true);
    } catch (failure) {
      setError(getProfileActionError(failure, 'Your display name could not be updated. Please try again.'));
    } finally {
      setIsSaving(false);
    }
  };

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
        <Text style={[styles.metaLabel, { color: theme.textSecondary }]}>Display name</Text>
        {isEditing ? (
          <View style={{ gap: 10 }}>
            <TextInput
              value={draftName}
              onChangeText={(value) => {
                setDraftName(value);
                if (error) setError(null);
                if (saved) setSaved(false);
              }}
              editable={!isSaving}
              maxLength={DISPLAY_NAME_MAX_LENGTH}
              autoCapitalize="words"
              autoCorrect={false}
              placeholder="How your name appears to your care team"
              placeholderTextColor={theme.muted}
              selectionColor={theme.primary}
              accessibilityLabel="Display name"
              returnKeyType="done"
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              onSubmitEditing={() => {
                void handleSave();
              }}
              style={[
                styles.input,
                {
                  backgroundColor: theme.background,
                  borderColor: isFocused ? theme.primary : theme.border,
                  color: theme.text,
                },
              ]}
            />
            <Text style={[styles.hint, { color: theme.textSecondary }]}>
              Up to {DISPLAY_NAME_MAX_LENGTH} characters. Leave blank to use the name from your
              email.
            </Text>
            {error ? <ProfileNotice tone="error" message={error} /> : null}
            <View style={styles.editActions}>
              <ProfileActionButton
                label={isSaving ? 'Saving…' : 'Save name'}
                tone="primary"
                disabled={isSaving}
                onPress={() => {
                  void handleSave();
                }}
              />
              <ProfileActionButton
                label="Cancel"
                tone="secondary"
                disabled={isSaving}
                onPress={cancelEditing}
              />
            </View>
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            <Text style={[styles.metaValue, { color: storedName ? theme.text : theme.textSecondary }]}>
              {storedName || 'Uses the name from your email'}
            </Text>
            {saved ? <ProfileNotice tone="success" message="Display name updated." /> : null}
            <View style={styles.editActions}>
              <ProfileActionButton
                label="Edit display name"
                tone="secondary"
                onPress={startEditing}
              />
            </View>
          </View>
        )}
      </View>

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
  input: {
    minHeight: 52,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    fontSize: 16,
  },
  hint: {
    fontSize: 12,
    lineHeight: 18,
  },
  editActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
});
