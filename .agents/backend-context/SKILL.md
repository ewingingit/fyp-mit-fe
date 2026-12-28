# MIT Evaluation Pipeline — Design & Implementation Plan

> Status: **Design (locked decisions, pending implementation).** Supersedes the empty placeholder that previously existed here.

## 0. TL;DR

Three evaluation components already exist and run as asynchronous post-processing on the
backend (`process_attempt_job`). This document (a) records what already exists, (b) locks the
decisions for the **next phase**, and (c) specifies a **client-side live feedback loop** for
Phases 3/4 that runs alongside — but never replaces — the post-processing scorer.

| Component | Technique | Status |
| :--- | :--- | :--- |
| Pronunciation | MFCC + gap-compensated DTW, score on reference-active syllable windows | ✅ Implemented |
| Prosody | DTW warping-path deviation ("intensity") vs 1:1 diagonal | ✅ Implemented |
| Pitch | Per-syllable `librosa.pyin` F0, DTW-aligned, semitone error | ✅ Implemented |
| Live feedback loop | Client-side YIN pitch + energy onset vs reference playback clock | 🔲 New (this phase) |

---

## 1. Current State (already implemented)

The pipeline already does exactly what the three requested components describe. No re-implementation
of these is needed; they may need **calibration**, not **construction**.

### 1.1 Pronunciation evaluation — `backend/app/services/pronunciation/pronunciation.py`

- **"Receive patient sing/spoke audio and evaluate pronunciation accuracy to the target phrase."**
  Implemented as `evaluate_pronunciation_mfcc_dtw`.
- **"Utilise DTW to align each spoken syllable to played syllable."**
  Implemented. 13 MFCC + 13 delta coefficients, 16 kHz mono, 25 ms frames / 10 ms hop.
  `run_dtw` aligns the full reference utterance to the patient utterance; reference-active
  syllable windows are mapped through the warping path to isolate per-syllable cost.
- Score = `pronunciation_calibration(normalized_mean_frame_cost)`, a provisional monotonic
  linear transform (100 at cost 0 → 0 at `PRONUNCIATION_DISTANCE_CEILING = 25.0`).
- Explicitly **provisional / not clinically calibrated** (`PRONUNCIATION_CALIBRATION_VERSION = "provisional-linear-v1"`).

### 1.2 Prosodic evaluation — `backend/app/services/prosody/prosody.py`

- **"Use the intensity of DTW to determine how accurate the patient's prosody is."**
  Implemented *exactly* as requested. `prosody_intensity` measures deviation of the chronological
  warping path `W` from a 1:1 diagonal:
  - `diagonal_variance`: variance of `i − j` (offset variance);
  - `slope_deviation`: cumulative slope deviation from 1:1, plus unit penalties for
    user-side inserted steps.
  - `intensity = 0.5·diagonal_variance + 0.5·slope_deviation`.
- Score = `prosody_calibration(intensity)` (100 at 0 → 0 at `PROSODY_INTENSITY_SCALE = 8.0`).
- Does **not** reuse pronunciation MFCC cost — prosody is timing/alignment only.

### 1.3 Pitch evaluation — `backend/app/services/f0_calibration/pitch.py`

- **"Evaluate each syllable pitch to the actual produced syllable pitch."**
  Implemented as `evaluate_pitch_phases_3_4` (Phases 3/4 only; Phase 5 exempt).
- Per-syllable `librosa.pyin` (fmin 60 Hz, fmax 500 Hz), voiced frames only; per-syllable voiced
  contours DTW-aligned (`align_voiced_contour`); mean absolute **semitone** error (transposition
  invariant vs `F_LOW_HZ` reference) → `pitch_calibration` (100 at 0 → 0 at 12 st).
- Phases 3/4 only by contract.

### 1.4 Orchestration — `backend/app/services/evaluation/evaluation.py` + `attempt_service/attempt_service.py`

- `run_attempt_evaluation`: normalize (ffmpeg → 16 kHz mono 16-bit PCM) → trim → evaluate →
  return `EvaluationScores{pronunciation, prosody, pitch}`.
- `process_attempt_job`: async background worker, persisted `evaluation_status` lifecycle
  (`pending → processing → completed | failed`), never fabricates scores, uploads normalized WAV.
- Phase gates in `scoring.py` (`evaluate_phase`): Phases 3/4 require pronunciation/prosody ≥ 80,
  pitch ≥ 60; Phase 5 requires pronunciation/prosody ≥ 80, no pitch.

---

## 2. Locked decisions (from design interview)

1. **Post-processing stays the scoring of record.** Live feedback does not change the stored score.
2. **Live feedback = real-time per-syllable visual cues only** (pitch on/off, timing early/late).
   Not persisted. No live score preview.
3. **Live DSP runs client-side.** Backend ships reference metadata (already returns
   `syllable_onsets_ms`, `reference_f0_hz`, `bpm`); backend is otherwise untouched for live.
4. **Live pitch = YIN autocorrelation**, pure JS, on ~50–100 ms buffers; per-syllable median vs target.
5. **Live timing = energy/RMS onset detection** vs reference syllable onset windows; flag early/late on deviation.
6. **Frontend = Expo Go mobile app** (separate repository; path TBD).
7. **Transport = `expo-audio`** recording (PCM buffers via `setOnAudioSampleReceived`) + pure-JS YIN;
   no native module, keeps Expo Go compatibility.
8. **Sync anchor = reference playback clock** (patient sings along; `syllable_onsets_ms` + `bpm`).
9. **Pitch cue tolerance = ±1 semitone (100 cents)** — more forgiving than backend ±50¢ (practice mode).
10. **Timing cue tolerance = ±250 ms** onset deviation flags early/late.
11. **Scope = Phases 3/4 only** (unison singing; clean pitch+timing anchor). Phase 5 keeps post-processing only.

---

## 3. New work: client-side live feedback loop (Phases 3/4)

### 3.1 Reference metadata contract (backend — already satisfied)

The client needs, per phrase:

- `syllable_onsets_ms: number[]` — beat-grid onsets (already returned by `POST /phrases` / `GET /phrases`).
- `reference_f0_hz: number[]` — per-syllable target F0 (already returned).
- `bpm: number` — tempo (already returned).

**No backend changes required for the live loop's data input.** (One optional additive endpoint is
noted in §5 if we want a slimmer payload.)

### 3.2 Client data flow

```
reference playback (expo-audio)  ──► playback clock t (ms)
mic capture (expo-audio)          ──► PCM float buffers (16 kHz mono)
        │
        ├─► YIN pitch estimator ──► voiced F0 per ~50 ms frame
        │        │
        │        └─► per active syllable: median F0 vs target_hz
        │                  │
        │                  └─► |cents| ≤ 100 ? green : red   (pitch cue)
        │
        └─► energy/RMS onset detector ──► detected syllable onset time
                 │
                 └─► vs reference onset window (±250 ms)
                          early (< −250) / on-time / late (> +250)   (timing cue)
```

### 3.3 Cue definitions

| Cue | Computation | On | Off / trigger |
| :--- | :--- | :--- | :--- |
| Pitch on/off | YIN F0 per frame → per-syllable median `f0_med`; `cents = 1200·log2(f0_med / target_hz)` | green when `|cents| ≤ 100` | red when `|cents| > 100` (or unvoiced → neutral) |
| Timing early/late | energy onset detector returns `onset_est`; `Δ = onset_est − window.onset_ms` | on-time when `|Δ| ≤ 250` | "early" when `Δ < −250`, "late" when `Δ > +250` |

### 3.4 Key implementation notes (Expo Go constraints)

- **No Web Audio API.** Use `expo-audio`'s `AudioRecorder` with
  `setOnAudioSampleReceived(callback)` to obtain raw PCM (`Float32Array` + sample rate). Resample to
  16 kHz if the device delivers a different rate.
- **YIN in pure JS.** ~100 ms @ 16 kHz = 1600 samples — small enough to run on the JS thread at
  frame rate, but keep it bounded (process only the current active syllable window). Candidate libs:
  `pitchfinder` (YIN) or a hand-rolled YIN (~40 lines). Prefer `pitchfinder` for correctness, vendored.
- **Playback clock.** Record the reference playback start timestamp; derive current syllable index from
  `syllable_onsets_ms` + `bpm` (and the known N-beat phrase duration).
- **Cues are ephemeral.** Nothing is written to storage or sent to backend. The existing
  `POST /sessions/{id}/attempts` multipart recording submission remains the **only** source of scored truth.

### 3.5 What live loop does NOT do

- Does not compute/store pronunciation/prosody/pitch scores.
- Does not gate session advancement.
- Does not persist any audio or cue state.
- Does not run on Phase 5.

---

## 4. Backend changes (minimal / additive)

1. *(Optional)* Slim reference-metadata endpoint for live mode (e.g. reuse `GET /phrases/{id}/reference-audio`
   plus existing `GET /phrases`), returning only `syllable_onsets_ms`, `reference_f0_hz`, `bpm`, `syllables`.
   Not required — the existing `GET /phrases` list already carries these.
2. **No change** to scoring, persistence, or the evaluation DSP.

---

## 5. Storage scalability concern (user-raised)

**Current answer: audio is not stored as DB blobs — it already lives in Supabase Storage (object storage).**

- Reference audio → private bucket `phrases` (one small 16 kHz mono WAV per phrase, deduped by cache key).
- Attempt recordings → private bucket `recordings` (16 kHz mono 16-bit normalized WAV per attempt).

16 kHz mono 16-bit PCM ≈ **32 KB/s**. A 10 s attempt ≈ **320 KB**; a 30 s attempt ≈ **~1 MB**.
This is object-storage-friendly and does not bloat Postgres.

**Long-term policy options (pick later, not blocking):**

| Option | Effect |
| :--- | :--- |
| (Recommended) **Retention TTL** | Delete `recordings` objects older than N days (e.g. 90) via scheduled job; keep scores + metadata in DB. |
| **Score-then-discard** | Delete the WAV after scoring completes; keep only `recording_path` + scores. |
| **Keep-all** | Fine at prototype scale; revisit at multi-user scale. |

Decision deferred; recommend **Retention TTL** as the default long-term answer. No schema change needed now.

---

## 6. Refinement backlog (existing eval — calibration, not construction)

The three implemented scorers are marked `provisional`. Before treating them as production truth:

1. **Calibration curves** — `pronunciation.py` (`25.0` ceiling), `prosody.py` (`8.0` scale),
   `pitch.py` (`12.0` st ceiling) are monotonic linear guesses. Validate against a multi-speaker
   labeled set (clinician-pass vs clinician-fail) and refit thresholds.
2. **Pronunciation ↔ prosody independence** — confirm prosody uses only `W` (it does) and that the
   two don't collapse into one signal.
3. **Pitch reference for calibrated phrases** — verify `reference_f0_hz` from calibration flows
   correctly into `evaluate_pitch_phases_3_4` (already documented as transposition-invariant).
4. **Voiced-coverage edge cases** — short/creaky syllables can drop pyin frames; current code
   skips (not invents) missing user F0 per syllable. Confirm this penalty is acceptable clinically.

---

## 7. Suggested implementation order

1. **Frontend PoC (Expo Go)** — mic capture + YIN + playback clock; render pitch/timing cues for Phases 3/4.
   Hardcoded reference metadata for one phrase ("I want water").
2. **Wire real metadata** — fetch `syllable_onsets_ms` + `reference_f0_hz` + `bpm` from `GET /phrases`.
3. **Threshold tuning** — verify ±100¢ / ±250 ms against a few real attempts; adjust if noisy.
4. **Backend additive endpoint** (optional) — slim live-metadata payload if `GET /phrases` proves heavy.
5. **Storage retention** (optional, later) — scheduled cleanup of `recordings` bucket.
6. **Calibration backlog** (§6) — separate workstream, not part of the live loop.

---

## 8. Open items

- **Frontend repo path** — Expo Go app lives in a separate directory; path TBD (user will supply).
- **Live pitch library** — `pitchfinder` (vendored) vs hand-rolled YIN; pick during PoC.
- **Storage retention** — confirm TTL window (90 days) and who runs the cleanup job.
- **Threshold validation** — ±100¢ / ±250 ms are starting values; tune against real recordings.

---

## 9. Non-negotiables (carried from repo conventions)

- Scoring of record stays server-side (reproducible, override-safe). Live loop never writes scores.
- Backend stays CPU-only, Python 3.12; SoulX-Singer stays the sole renderer; no new renderer/fallback.
- Attempt audio stays 16 kHz mono 16-bit PCM; patient WAV only in private Supabase buckets.
- `praat-parselmouth` remains verification/analysis only, never synthesis.