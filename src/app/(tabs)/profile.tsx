import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  approveAccessRequest,
  rejectAccessRequest,
  revokeClinicianAccess,
} from '@/api/relationships';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AppButton } from '@/components/ui/app-button';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { AppIcon } from '@/components/ui/icon';
import { PlaceholderCard } from '@/components/ui/placeholder-card';
import { useAuth } from '@/features/auth/auth-context';
import { ProfileAccountCard } from '@/features/profile/components/profile-account-card';
import { ProfileActionButton } from '@/features/profile/components/profile-action-button';
import { RelationshipCard } from '@/features/profile/components/relationship-card';
import { useProfileRelationships } from '@/features/profile/hooks/use-profile-relationships';
import { useTheme } from '@/hooks/use-theme';
import { getUserFacingError } from '@/utils/errors';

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

export default function ProfileScreen() {
  const theme = useTheme();
  const { user, signOut } = useAuth();
  const { patients, requests, isLoading, error, reload } = useProfileRelationships(
    user?.role ?? null
  );

  const [actionError, setActionError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [revokeTarget, setRevokeTarget] = useState<string | null>(null);
  const [signOutVisible, setSignOutVisible] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  if (!user) {
    return (
      <Screen>
        <ScreenHeader title="Profile" subtitle="Your account and care connections." />
        <PlaceholderCard
          icon={{ ios: 'person', android: 'person', web: 'person' }}
          title="Not signed in"
          body="Sign in to view your profile and care connections."
        />
      </Screen>
    );
  }

  const isClinician = user.role === 'clinician';
  const activeRequests = isClinician ? [] : requests.filter((item) => item.status === 'approved');
  const pendingRequests = isClinician ? [] : requests.filter((item) => item.status === 'pending');

  const runAction = async (key: string, action: () => Promise<unknown>, fallback: string) => {
    if (busyKey) return;
    setBusyKey(key);
    setActionError(null);
    try {
      await action();
      reload();
    } catch (actionFailure) {
      setActionError(getUserFacingError(actionFailure, fallback));
    } finally {
      setBusyKey(null);
    }
  };

  const handleApprove = (requestId: string) => {
    void runAction(
      `approve:${requestId}`,
      () => approveAccessRequest(requestId),
      'Could not approve this request. Please try again.'
    );
  };

  const handleReject = (requestId: string) => {
    void runAction(
      `reject:${requestId}`,
      () => rejectAccessRequest(requestId),
      'Could not reject this request. Please try again.'
    );
  };

  const handleConfirmRevoke = () => {
    const clinicianId = revokeTarget;
    setRevokeTarget(null);
    if (!clinicianId) return;
    void runAction(
      `revoke:${clinicianId}`,
      () => revokeClinicianAccess(clinicianId),
      'Could not remove clinician access. Please try again.'
    );
  };

  const handleConfirmSignOut = async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    setSignOutVisible(false);
    try {
      await signOut();
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <>
      <Screen>
        <ScreenHeader title="Profile" subtitle="Your account and care connections." />

        <ProfileAccountCard profile={user} />

        {actionError ? (
          <View
            style={[
              styles.banner,
              { backgroundColor: theme.coralSoft, borderColor: theme.coral },
            ]}
            accessibilityLiveRegion="polite"
          >
            <AppIcon
              name={{ ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' }}
              size={20}
              color={theme.coral}
            />
            <Text style={[styles.bannerText, { color: theme.text }]}>{actionError}</Text>
          </View>
        ) : null}

        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              {isClinician ? 'Patients under your care' : 'Your clinician'}
            </Text>
            <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
              {isClinician
                ? 'Only patients who approved your access request are listed.'
                : 'Clinicians with approved access to your therapy data.'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh care connections"
            hitSlop={8}
            disabled={isLoading}
            onPress={reload}
            style={({ pressed }) => ({
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderRadius: 999,
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.border,
              opacity: isLoading ? 0.5 : pressed ? 0.78 : 1,
            })}
          >
            <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '800' }}>Refresh</Text>
          </Pressable>
        </View>

        {isLoading ? (
          <View style={styles.stateBlock} accessibilityLiveRegion="polite">
            <ActivityIndicator size="large" color={theme.primary} />
            <Text style={{ color: theme.textSecondary, fontSize: 15 }}>
              Loading care connections…
            </Text>
          </View>
        ) : error ? (
          <PlaceholderCard
            icon={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
            title="Couldn't load care connections"
            body={error}
          >
            <AppButton label="Try again" variant="secondary" onPress={reload} />
          </PlaceholderCard>
        ) : isClinician ? (
          patients.length === 0 ? (
            <PlaceholderCard
              icon={{ ios: 'person.2', android: 'group', web: 'group' }}
              title="No patients yet"
              body="Patients appear here once they approve your access request using their account ID."
            />
          ) : (
            <View style={{ gap: 12 }}>
              {patients.map((patient) => {
                const memberSince = formatDate(patient.created_at);
                return (
                  <RelationshipCard
                    key={patient.user_id}
                    icon={{ ios: 'person', android: 'person', web: 'person' }}
                    title="Patient"
                    subtitle="Approved access to therapy data"
                    idValue={patient.user_id}
                    timestamp={memberSince ? `Account created ${memberSince}` : null}
                    badge={{ label: 'Approved', tone: 'sage' }}
                  />
                );
              })}
            </View>
          )
        ) : (
          <View style={{ gap: 12 }}>
            {activeRequests.length === 0 && pendingRequests.length === 0 ? (
              <PlaceholderCard
                icon={{ ios: 'stethoscope', android: 'medical_services', web: 'medical_services' }}
                title="No clinician linked"
                body="When a clinician requests access using your account ID, you can approve or reject it here."
              />
            ) : null}

            {activeRequests.length === 0 && pendingRequests.length > 0 ? (
              <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 20 }}>
                No clinician has approved access yet. Review pending requests below.
              </Text>
            ) : null}

            {activeRequests.map((request) => {
              const approvedOn = formatDate(request.responded_at ?? request.created_at);
              const isRevoking = busyKey === `revoke:${request.clinician_id}`;
              return (
                <RelationshipCard
                  key={request.id}
                  icon={{ ios: 'stethoscope', android: 'medical_services', web: 'medical_services' }}
                  title="Clinician"
                  subtitle="In charge of your therapy care"
                  idValue={request.clinician_id}
                  timestamp={approvedOn ? `Approved ${approvedOn}` : null}
                  badge={{ label: 'Approved', tone: 'primary' }}
                >
                  <ProfileActionButton
                    label={isRevoking ? 'Removing…' : 'Remove access'}
                    tone="danger"
                    disabled={busyKey !== null}
                    onPress={() => setRevokeTarget(request.clinician_id)}
                  />
                </RelationshipCard>
              );
            })}

            {pendingRequests.length > 0 ? (
              <View style={{ gap: 10, marginTop: 4 }}>
                <Text style={[styles.subSectionTitle, { color: theme.text }]}>
                  Pending access requests
                </Text>
                {pendingRequests.map((request) => {
                  const requestedOn = formatDate(request.created_at);
                  const isApproving = busyKey === `approve:${request.id}`;
                  const isRejecting = busyKey === `reject:${request.id}`;
                  return (
                    <RelationshipCard
                      key={request.id}
                      icon={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
                      title="Clinician request"
                      subtitle="Requesting access to your therapy data"
                      idValue={request.clinician_id}
                      timestamp={requestedOn ? `Requested ${requestedOn}` : null}
                      badge={{ label: 'Pending', tone: 'coral' }}
                    >
                      <ProfileActionButton
                        label={isApproving ? 'Approving…' : 'Approve'}
                        tone="primary"
                        disabled={busyKey !== null}
                        onPress={() => handleApprove(request.id)}
                      />
                      <ProfileActionButton
                        label={isRejecting ? 'Rejecting…' : 'Reject'}
                        tone="secondary"
                        disabled={busyKey !== null}
                        onPress={() => handleReject(request.id)}
                      />
                    </RelationshipCard>
                  );
                })}
              </View>
            ) : null}
          </View>
        )}

        <View style={{ marginTop: 4 }}>
          <AppButton
            label={isSigningOut ? 'Signing out…' : 'Sign out'}
            variant="secondary"
            disabled={isSigningOut}
            accessibilityLabel="Sign out"
            onPress={() => setSignOutVisible(true)}
          />
        </View>
      </Screen>

      <ConfirmModal
        visible={revokeTarget !== null}
        title="Remove clinician access?"
        message="This clinician will no longer be able to view your therapy data."
        confirmLabel="Remove access"
        destructive
        onConfirm={handleConfirmRevoke}
        onCancel={() => setRevokeTarget(null)}
      />

      <ConfirmModal
        visible={signOutVisible}
        title="Sign out?"
        message="You will need to sign in again to access your therapy sessions."
        confirmLabel="Sign out"
        destructive
        onConfirm={() => {
          void handleConfirmSignOut();
        }}
        onCancel={() => setSignOutVisible(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
  },
  sectionSubtitle: {
    fontSize: 13,
    lineHeight: 19,
  },
  subSectionTitle: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  stateBlock: {
    alignItems: 'center',
    gap: 12,
    paddingVertical: 28,
  },
});
