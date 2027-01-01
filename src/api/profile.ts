import { requestEnvelope } from '@/api/client';
import type { UserProfile } from '@/api/types';

export async function fetchProfile(): Promise<UserProfile> {
  return requestEnvelope<UserProfile>('/api/v1/profile', { method: 'GET' }, 20_000);
}

export async function updateProfile(displayName: string | null): Promise<UserProfile> {
  return requestEnvelope<UserProfile>(
    '/api/v1/profile',
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ display_name: displayName }),
    },
    20_000
  );
}
