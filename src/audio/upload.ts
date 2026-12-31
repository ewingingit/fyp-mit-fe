import { Platform } from 'react-native';

import type { AttemptMetadata, RecordingUpload } from '@/api/types';

const FALLBACK_BY_PLATFORM: Record<string, { extension: string; contentType: string }> = {
  web: { extension: 'webm', contentType: 'audio/webm' },
  default: { extension: 'm4a', contentType: 'audio/m4a' },
};

export function getRecordingUploadInfo(uri: string): RecordingUpload {
  const cleanUri = uri.split('?')[0].toLowerCase();
  const extensionMatch = /\.([a-z0-9]+)$/.exec(cleanUri);
  const extension = extensionMatch?.[1];

  if (extension === 'm4a') {
    return { uri, filename: 'recording.m4a', contentType: 'audio/m4a' };
  }
  if (extension === 'wav') {
    return { uri, filename: 'recording.wav', contentType: 'audio/wav' };
  }
  if (extension === 'webm') {
    return { uri, filename: 'recording.webm', contentType: 'audio/webm' };
  }
  if (extension === 'aac') {
    return { uri, filename: 'recording.aac', contentType: 'audio/aac' };
  }

  const fallback = FALLBACK_BY_PLATFORM[Platform.OS] ?? FALLBACK_BY_PLATFORM.default;
  return {
    uri,
    filename: `recording.${fallback.extension}`,
    contentType: fallback.contentType,
  };
}

async function appendRecording(formData: FormData, upload: RecordingUpload) {
  if (Platform.OS === 'web') {
    const response = await fetch(upload.uri);
    const blob = await response.blob();
    const browserFile = new File([blob], upload.filename, { type: upload.contentType });
    formData.append('recording', browserFile, upload.filename);
    return;
  }

  // Expo's global fetch rejects React Native's legacy { uri, name, type } parts;
  // an expo-file-system File is the supported native FormData value.
  const { File: ExpoFile } = await import('expo-file-system');
  formData.append('recording', new ExpoFile(upload.uri));
}

export async function buildAttemptFormData(
  uri: string,
  metadata: AttemptMetadata
): Promise<FormData> {
  const upload = getRecordingUploadInfo(uri);
  const formData = new FormData();
  formData.append(
    'metadata',
    JSON.stringify({
      ...metadata,
      recording_filename: upload.filename,
      recording_content_type: upload.contentType,
    })
  );
  await appendRecording(formData, upload);
  return formData;
}

export async function buildCalibrationFormData(
  uri: string,
  vowel: 'aah' | 'uhh'
): Promise<FormData> {
  const upload = getRecordingUploadInfo(uri);
  const formData = new FormData();
  formData.append('metadata', JSON.stringify({ vowel }));
  await appendRecording(formData, upload);
  return formData;
}
