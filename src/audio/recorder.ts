import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type AudioRecorder,
} from 'expo-audio';

export type MicrophonePermissionResult = {
  granted: boolean;
  canAskAgain: boolean;
};

export async function requestMicrophonePermission(): Promise<MicrophonePermissionResult> {
  const permission = await requestRecordingPermissionsAsync();
  return { granted: permission.granted, canAskAgain: permission.canAskAgain };
}

export async function requestMicrophoneAccess(): Promise<boolean> {
  const permission = await requestMicrophonePermission();
  return permission.granted;
}

export async function setPlaybackAudioMode() {
  try {
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
  } catch {
    // Audio mode is best-effort on platforms that do not support every field.
  }
}

export async function startRecorder(recorder: AudioRecorder) {
  await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
  await recorder.prepareToRecordAsync();
  recorder.record();
}

export async function stopRecorder(recorder: AudioRecorder): Promise<string | null> {
  await recorder.stop();
  await setPlaybackAudioMode();
  return recorder.uri;
}
