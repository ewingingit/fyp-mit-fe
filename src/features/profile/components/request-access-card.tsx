import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { AuthField } from '@/features/auth/components/auth-field';
import { getProfileActionError } from '@/features/profile/get-profile-action-error';
import { ProfileNotice } from '@/features/profile/components/profile-notice';
import { useTheme } from '@/hooks/use-theme';

type RequestAccessCardProps = {
  onRequest: (patientId: string) => Promise<void>;
};

export function RequestAccessCard({ onRequest }: RequestAccessCardProps) {
  const theme = useTheme();
  const [patientId, setPatientId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleChange = (value: string) => {
    setPatientId(value);
    if (error) setError(null);
    if (success) setSuccess(null);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;

    const normalized = patientId.trim();
    if (!normalized) {
      setSuccess(null);
      setError('Enter the patient account ID first.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await onRequest(normalized);
      setPatientId('');
      setSuccess('Access request sent. The patient can approve it from their Profile.');
    } catch (failure) {
      setError(getProfileActionError(failure, 'Could not send the access request. Please try again.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={{ gap: 6 }}>
        <Text style={[styles.title, { color: theme.text }]}>Request patient access</Text>
        <Text style={[styles.body, { color: theme.textSecondary }]}>
          Enter a patient&apos;s account ID to ask them to add you as their clinician. They approve
          the request from their Profile.
        </Text>
      </View>

      <AuthField
        label="Patient account ID"
        value={patientId}
        onChangeText={handleChange}
        placeholder="Paste the patient's account ID"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        editable={!isSubmitting}
        maxLength={64}
        returnKeyType="done"
        hint="The patient can copy this from the Account ID field on their Profile."
        onSubmitEditing={() => {
          void handleSubmit();
        }}
      />

      {error ? <ProfileNotice tone="error" message={error} /> : null}
      {success ? <ProfileNotice tone="success" message={success} /> : null}

      <AppButton
        label={isSubmitting ? 'Sending request…' : 'Send access request'}
        accessibilityLabel="Send access request"
        disabled={isSubmitting || !patientId.trim()}
        onPress={() => {
          void handleSubmit();
        }}
      />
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
  title: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '700',
  },
  body: {
    fontSize: 14,
    lineHeight: 20,
  },
});
