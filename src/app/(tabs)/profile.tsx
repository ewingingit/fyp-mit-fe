import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import {
  approveAccessRequest,
  createAccessRequest,
  rejectAccessRequest,
  revokeClinicianAccess,
} from '@/api/relationships';
import { Screen } from '@/components/layout/screen';
import { ScreenHeader } from '@/components/layout/screen-header';
import { AppButton } from '@/components/ui/app-button';
import { Text } from '@/components/ui/app-text';
import { ConfirmModal } from '@/components/ui/confirm-modal';
import { PlaceholderCard } from '@/components/ui/placeholder-card';
import { useAuth } from '@/features/auth/auth-context';
import { ProfileAccountCard } from '@/features/profile/components/profile-account-card';
import { ProfileActionButton } from '@/features/profile/components/profile-action-button';
import { ProfileNotice } from '@/features/profile/components/profile-notice';
import { RelationshipCard } from '@/features/profile/components/relationship-card';
import { RequestAccessCard } from '@/features/profile/components/request-access-card';
import { getProfileActionError } from '@/features/profile/get-profile-action-error';
import { useProfileRelationships } from '@/features/profile/hooks/use-profile-relationships';
import { useTheme } from '@/hooks/use-theme';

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
  const { user, signOut, updateProfile } = useAuth();
  const { patients, requests, isLoading, error, reload, upsertRequest, removeRequest } =
    useProfileRelationships(user?.role ?? null);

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
  const pendingOutgoing = isClinician ? requests.filter((item) => item.status === 'pending') : [];

  const runAction = async (key: string, action: () => Promise<unknown>, fallback: string) => {
    if (busyKey) return;
    setBusyKey(key);
    setActionError(null);
    try {
      await action();
    } catch (actionFailure) {
      setActionError(getProfileActionError(actionFailure, fallback));
    } finally {
      setBusyKey(null);
    }
  };

  const handleRequestAccess = async (patientId: string) => {
    const created = await createAccessRequest(patientId);
    upsertRequest(created);
    await reload();
  };

  const handleApprove = (requestId: string) => {
    void runAction(
      `approve:${requestId}`,
      async () => {
        const updated = await approveAccessRequest(requestId);
        upsertRequest(updated);
      },
      'Could not approve this request. Please try again.'
    );
  };

  const handleReject = (requestId: string) => {
    void runAction(
      `reject:${requestId}`,
      async () => {
        const updated = await rejectAccessRequest(requestId);
        upsertRequest(updated);
      },
      'Could not reject this request. Please try again.'
    );
  };

  const handleConfirmRevoke = () => {
    const clinicianId = revokeTarget;
    setRevokeTarget(null);
    if (!clinicianId) return;
    void runAction(
      `revoke:${clinicianId}`,
      async () => {
        await revokeClinicianAccess(clinicianId);
        const requestId = requests.find(
          (item) => item.clinician_id === clinicianId && item.status === 'approved'
        )?.id;
        if (requestId) {
          removeRequest(requestId);
        } else {
          await reload();
        }
      },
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

        <ProfileAccountCard profile={user} onSaveName={updateProfile} />

        {actionError ? <ProfileNotice tone="error" message={actionError} /> : null}

        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>Care connections</Text>
            <Text style={[styles.sectionSubtitle, { color: theme.textSecondary }]}>
              {isClinician
                ? 'Request access with a patient account ID. Only patients who approve your request are listed.'
                : 'Share your account ID with a clinician so they can request access.'}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Refresh care connections"
            accessibilityState={{ disabled: isLoading }}
            hitSlop={8}
            disabled={isLoading}
            onPress={reload}
            style={({ pressed }) => ({
              minHeight: 44,
              paddingHorizontal: 14,
              alignItems: 'center',
              justifyContent: 'center',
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

        {isClinician ? <RequestAccessCard onRequest={handleRequestAccess} /> : null}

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
          patients.length === 0 && pendingOutgoing.length === 0 ? (
            <PlaceholderCard
              icon={{ ios: 'person.2', android: 'group', web: 'group' }}
              title="No patients yet"
              body="Send an access request with a patient's account ID. Patients you link appear here after they approve it."
            />
          ) : (
            <View style={{ gap: 12 }}>
              {patients.length > 0 ? (
                <View style={{ gap: 10 }}>
                  <Text style={[styles.subSectionTitle, { color: theme.text }]}>
                    Approved patients
                  </Text>
                  {patients.map((patient) => {
                    const memberSince = formatDate(patient.created_at);
                    return (
                      <RelationshipCard
                        key={patient.user_id}
                        icon={{ ios: 'person', android: 'person', web: 'person' }}
                        title={patient.display_name?.trim() || 'Patient'}
                        subtitle="Approved access to therapy data"
                        idValue={patient.user_id}
                        timestamp={memberSince ? `Account created ${memberSince}` : null}
                        badge={{ label: 'Approved', tone: 'sage' }}
                      />
                    );
                  })}
                </View>
              ) : null}

              {pendingOutgoing.length > 0 ? (
                <View style={{ gap: 10 }}>
                  <Text style={[styles.subSectionTitle, { color: theme.text }]}>
                    Pending requests
                  </Text>
                  {pendingOutgoing.map((request) => {
                    const requestedOn = formatDate(request.created_at);
                    return (
                      <RelationshipCard
                        key={request.id}
                        icon={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
                        title={request.patient_display_name?.trim() || 'Patient'}
                        subtitle="Waiting for the patient to approve your request"
                        idValue={request.patient_id}
                        timestamp={requestedOn ? `Requested ${requestedOn}` : null}
                        badge={{ label: 'Pending', tone: 'coral' }}
                      />
                    );
                  })}
                </View>
              ) : null}
            </View>
          )
        ) : (
          <View style={{ gap: 12 }}>
            {activeRequests.length === 0 && pendingRequests.length === 0 ? (
              <PlaceholderCard
                icon={{ ios: 'stethoscope', android: 'medical_services', web: 'medical_services' }}
                title="No clinician linked"
                body="When a clinician sends you an access request using your account ID, it appears here for you to approve or reject."
              />
            ) : null}

            {pendingRequests.length > 0 ? (
              <View style={{ gap: 10 }}>
                <Text style={[styles.subSectionTitle, { color: theme.text }]}>
                  Pending requests
                </Text>
                {pendingRequests.map((request) => {
                  const requestedOn = formatDate(request.created_at);
                  const isApproving = busyKey === `approve:${request.id}`;
                  const isRejecting = busyKey === `reject:${request.id}`;
                  return (
                    <RelationshipCard
                      key={request.id}
                      icon={{ ios: 'clock', android: 'schedule', web: 'schedule' }}
                      title={request.clinician_display_name?.trim() || 'Clinician'}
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

            {activeRequests.length > 0 ? (
              <View style={{ gap: 10 }}>
                <Text style={[styles.subSectionTitle, { color: theme.text }]}>
                  Approved clinicians
                </Text>
                {activeRequests.map((request) => {
                  const approvedOn = formatDate(request.responded_at ?? request.created_at);
                  const isRevoking = busyKey === `revoke:${request.clinician_id}`;
                  return (
                    <RelationshipCard
                      key={request.id}
                      icon={{ ios: 'stethoscope', android: 'medical_services', web: 'medical_services' }}
                      title={request.clinician_display_name?.trim() || 'Clinician'}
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
