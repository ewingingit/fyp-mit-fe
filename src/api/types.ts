export type ApiEnvelope<T> = {
  code: number;
  message: string;
  data: T;
};

export type SyllableStress = 'low' | 'high';

export type Syllable = {
  text: string;
  stress: SyllableStress;
  onset_ms: number;
};

export type Phrase = {
  id: string;
  text: string;
  question_prompt: string;
  bpm: number;
  syllables: Syllable[];
  syllable_onsets_ms: number[];
  reference_f0_hz: number[];
  reference_audio_path: string | null;
  created_at: string;
  syllable_count?: number | null;
  calibration_id?: string | null;
  target_low_hz?: number | null;
  target_high_hz?: number | null;
  synthesis_engine?: string | null;
  soulx_prompt_id?: string | null;
  /** Present only once the backend exposes it on the phrase payload. */
  last_attempted?: string | null;
};

export type EvaluationStatus = 'pending' | 'processing' | 'completed' | 'failed';

export type SessionStatus = 'in_progress' | 'completed';

export type VocalCalibration = {
  id: string;
  vowel: 'aah' | 'uhh';
  f0_hz: number;
  low_hz: number;
  high_hz: number;
  interval_semitones: number;
  voiced_ratio?: number | null;
  stability_semitones?: number | null;
  voiced_frame_count?: number | null;
  recording_duration_ms?: number | null;
  recording_path?: string | null;
  extractor_version?: string | null;
  created_at: string;
};

export type AttemptResult = {
  id: string;
  session_id: string;
  phase_number: number;
  attempt_number: number;
  recording_path: string | null;
  evaluation_status: EvaluationStatus;
  pronunciation_score: number | null;
  prosody_score: number | null;
  pitch_score: number | null;
  passed: boolean;
  overridden: boolean;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
};

export type TherapySession = {
  id: string;
  phrase_id: string;
  current_phase: 1 | 2 | 3 | 4 | 5;
  status: SessionStatus;
  final_pronunciation_score: number | null;
  final_prosody_score: number | null;
  final_pitch_score: number | null;
  next_steps_comment: string | null;
  started_at: string;
  completed_at: string | null;
  phase_results: AttemptResult[] | null;
};

export type AttemptMetadata = {
  phase_number: 3 | 4 | 5;
  attempt_number: number;
  tap_timestamps_ms: number[];
  active_start_ms: number;
  active_end_ms: number;
  recording_filename?: string | null;
  recording_content_type?: string | null;
};

export type RecordingUpload = {
  uri: string;
  filename: string;
  contentType: string;
};

export type UserRole = 'patient' | 'clinician';

export type UserProfile = {
  user_id: string;
  email: string;
  role: UserRole;
  display_name?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type AuthResult = {
  authenticated: boolean;
  access_token: string | null;
  refresh_token: string | null;
  token_type: string | null;
  expires_in: number | null;
  expires_at: number | null;
  profile: UserProfile;
};

export type AuthLoginInput = {
  email: string;
  password: string;
};

export type AuthSignupInput = {
  email: string;
  password: string;
  role: UserRole;
};

export type AuthSignupResult = {
  accepted: boolean;
};

export type ClinicianPatientRequestStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export type ClinicianPatientRequest = {
  id: string;
  clinician_id: string;
  patient_id: string;
  status: ClinicianPatientRequestStatus;
  created_at: string;
  updated_at: string;
  responded_at: string | null;
  clinician_display_name?: string | null;
  patient_display_name?: string | null;
};

export type PatientProfile = {
  user_id: string;
  role: 'patient';
  display_name?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};
