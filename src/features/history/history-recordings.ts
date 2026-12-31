import { Platform } from 'react-native';

import { getRecordingUploadInfo } from '@/audio/upload';

const webRecordingUrls = new Map<string, string>();

function safeAttemptKey(attemptId: string) {
  return attemptId.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function recordingExtension(sourceUri: string) {
  const { filename } = getRecordingUploadInfo(sourceUri);
  const match = /\.([a-z0-9]+)$/i.exec(filename);
  return match?.[1]?.toLowerCase() ?? 'm4a';
}

/**
 * Keeps a device-owned copy of the submitted recording for History playback.
 * Returns the persistent file URI on native platforms, or null on web where
 * the blob URL stays available only for the current app session.
 */
export async function saveAttemptRecording(
  attemptId: string,
  sourceUri: string
): Promise<string | null> {
  if (Platform.OS === 'web') {
    webRecordingUrls.set(attemptId, sourceUri);
    return null;
  }

  try {
    const { Directory, File, Paths } = await import('expo-file-system');
    const directory = new Directory(Paths.document, 'mit-attempt-recordings');
    if (!directory.exists) {
      directory.create({ intermediates: true, idempotent: true });
    }

    const source = new File(sourceUri);
    if (!source.exists) return null;

    const destination = new File(
      directory,
      `${safeAttemptKey(attemptId)}.${recordingExtension(sourceUri)}`
    );
    if (destination.exists) destination.delete();
    await source.copy(destination);
    return destination.uri;
  } catch {
    return null;
  }
}

export async function resolveAttemptRecordingUri(
  attemptId: string,
  localRecordingUri: string | null
): Promise<string | null> {
  if (Platform.OS === 'web') {
    return webRecordingUrls.get(attemptId) ?? null;
  }

  if (!localRecordingUri) return null;

  try {
    const { File } = await import('expo-file-system');
    const file = new File(localRecordingUri);
    return file.exists ? file.uri : null;
  } catch {
    return null;
  }
}

export async function findAvailableAttemptRecordings(
  entries: { id: string; localRecordingUri: string | null }[]
): Promise<Set<string>> {
  const available = new Set<string>();
  if (entries.length === 0) return available;

  if (Platform.OS === 'web') {
    for (const entry of entries) {
      if (webRecordingUrls.has(entry.id)) available.add(entry.id);
    }
    return available;
  }

  try {
    const { File } = await import('expo-file-system');
    for (const entry of entries) {
      if (!entry.localRecordingUri) continue;
      try {
        if (new File(entry.localRecordingUri).exists) available.add(entry.id);
      } catch {
        // Missing or inaccessible local files are reported as unavailable.
      }
    }
  } catch {
    return available;
  }

  return available;
}
