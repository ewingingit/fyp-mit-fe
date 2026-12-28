---
name: mit-ui
description: Design and implement the MIT mobile app UI across welcome, phrase library, six-step therapy, calibration, phrase creation/audition, accuracy feedback, and history. Use when changing MIT app screens, navigation, visual design, or interaction flows.
---

# MIT Mobile UI Design Requirements

## Purpose and scope

Design an accessible, calm, mobile-first melodic intonation therapy (MIT) app prototype. Preserve clinical workflow semantics and backend authority. This skill captures UI direction, screen-by-screen requirements, interaction states, and known backend constraints. It does not authorize inventing missing backend behavior.

## Project constraints

- This is an Expo / React Native app using Expo Router. Follow repository `AGENTS.md`.
- Before using or changing Expo, EAS, or React Native APIs, inspect the `expo` major version in `package.json`, read the matching versioned Expo docs, and follow the specific API docs. Do not assume remembered APIs remain valid.
- Keep route screens under `src/app/`; keep reusable non-route components outside route files.
- Prefer existing and Expo-recommended modules. Check applicable available skills before adding dependencies.
- Maintain cross-platform behavior, mobile-first layout, responsive safe areas, performant animation, accessible touch targets and reduced-motion support.
- Make app behavior reflect real backend contracts; label prototype-hardcoded values as temporary.

## Visual system and typography

- **Tone:** calm, warm clinical; reassuring and clear, not childish, gamified, or overly decorative.
- **Palette:** warm cream background, deep teal/indigo text and primary actions, muted sage/green for completed or positive states, restrained coral as a secondary accent. Maintain readable contrast. Color must not be the only status cue.
- **Typography:** use San Francisco / iOS system sans for titles, paired with a soft humanist sans for supporting text when an appropriate cross-platform font is already available. Use native system fallbacks on platforms where San Francisco is unavailable. Keep body copy calm, minimal, readable, and well-spaced; avoid decorative fonts and dense paragraphs. Do not add a font dependency without checking Expo SDK compatibility and project conventions.
- **Spacing/surfaces:** generous mobile spacing, clear hierarchy, softly rounded cards and controls, restrained shadows/glow. Orb glow should communicate interaction/state, not overwhelm.
- **Animation:** smooth, brief transitions between intro cards and phase states. Respect reduced-motion settings with shorter fades or non-animated state changes. Never make animation block essential controls.

## Navigation and app entry

### Welcome / startup

- Show a welcoming startup screen with product identity, concise supportive message, subtle intro animation, and a clear **Start** button.
- Show welcome on first launch only for current prototype; Start enters Perform Therapy. Persisting first-launch state is an implementation choice, but do not repeatedly interrupt returning users.
- Keep animation lightweight, nonessential, and reduced-motion aware.

### Persistent bottom navigation

After Start, expose four labeled tabs, with icon and text label for clarity and accessibility:

1. **Perform Therapy** — phrase library and therapy session.
2. **Create Sentence** — phrase composer and audio audition.
3. **Calibration** — voice calibration.
4. **History** — past attempts, scores, dates, and recordings.

Use Expo Router navigation. Keep each tab’s navigation state predictable; do not add a fifth score tab. Score/feedback is an attempt detail available after a completed session and from History.

### Calibration gating

- Calibration is currently represented as complete (“yes”) by hardcoded prototype status only. Keep its source replaceable by real backend/device calibration state; do not present the hardcoded value as a permanent product contract.
- For this prototype, require calibration before recording-based therapy and before completing/saving a sentence creation flow. Users may open and draft a sentence, but Test Phrase and Save Phrase are gated until calibrated. History remains accessible.
- Explain gating clearly and offer direct navigation to Calibration; never fail silently.

## Screen 1 — Calibration

- Show this instruction prominently and verbatim: **“Hold an ‘ahhhhhhhh’ for at least 3 seconds at your most comfortable voice.”**
- Provide a large accessible microphone button labeled **Start recording**. State changes must be visible and announced: idle, requesting permission, listening for voice, recording/calibrating, success, and retry/error.
- User taps record; wait for **1.2 seconds of continuous detectable sound** as the sound-presence gate before treating input as a valid calibration capture. Preserve a short pre-roll so the initial sound is not lost. Then confirm at least 3 seconds of voiced “ah” for calibration. Do not confuse the 1.2-second gate with the 3-second target.
- Show simple listening/progress feedback and success/failure with retry. Explain microphone permission denial and provide a retry route.
- Use green/sage plus text/icon for calibrated, and red/coral plus text/icon for not calibrated/error; never communicate status by color alone.
- Do not claim real calibration has happened when prototype flag is merely hardcoded.

## Screen 2 — Perform Therapy phrase library

- Fetch and render intoned phrases from the database/backend. Never substitute fabricated phrase data when the request fails; use explicit loading, empty, and retryable error states.
- Each phrase is a clearly tappable card with:
  - Sentence text.
  - BPM.
  - Last attempted time/date, or “Not attempted”.
  - Independent speaker/play button for reference audio.
- Give phrase cards subtle alternating accent colors down the list to help scanning. Keep contrast and retain a consistent card structure; accents must not imply score/status.
- Recommended ordering: recent/created order using backend-supported fields; do not claim an ordering the API does not provide.
- Make speaker button separately accessible and prevent its tap from accidentally launching the phrase/session.
- Selecting a phrase starts its six-step workflow. If calibration is missing, route to Calibration with a clear return path.

## Screen 3 — Six-step MIT therapy session

### Shared layout

- Keep active phase screen minimal. Match the supplied visual direction: title, six-circle progress tracker, selected phrase, and the main activity/orb. Avoid extra explanatory paragraphs and redundant status copy during activity.
- Six-circle progress indicator is at the top. Completed steps become green check-mark circles; active step is emphasized; upcoming steps are muted. Support screen readers with “Step N of 6: [step title]” semantics.
- The **magic ring/orb** is the tapping-space indicator only in steps that require patient tapping. It should visibly respond to taps and can communicate active beat/timing state. It is not a generic Next button while a step is active.
- Show no Next or Replay action during step activity. When the step is complete, gently dim the background; the orb area becomes a green circular **NEXT** button and a small semi-transparent **Replay** button appears below it. Next advances; Replay replays the relevant example/audio for that step. Do not overlay this end-state before completion.
- Completion criteria and actual audio behavior must follow supported clinical/backend contracts. Do not invent a gate or block advancement based on unimplemented evaluation thresholds.

### Phase introduction overlay

- Before **each** phase starts, darken the current screen and show a concise, readable visual explanation of what happens in that phase.
- Use variable card count by phase: one idea per card; only add cards for distinct necessary instructions. Keep copy minimal and readable, not padded to a fixed count.
- Each card includes clear phase/instruction title, short body, position such as “1 of 2”, and bottom tap prompt (“Tap to continue”; final card says “Tap to begin”). Maintain the visible phase tracker subtly behind the overlay, as in supplied reference.
- Tap advances between cards. Text changes should transition smoothly. On final “Tap to begin”, fade the overlay away and begin that phase. Do not start phase activity before the final confirmation.
- Implement reusable **prop-driven** components, not a central phase-copy registry/config file:
  - `PhaseIntroOverlay` receives `phaseTitle`, caller-provided `cards`, and `onComplete` (plus any necessary animation/accessibility props).
  - `cards` is a caller-provided variable-length array of objects such as `{ title, body, actionLabel? }`. Overlay derives card index/count, handles tap-to-advance and transitions, and calls `onComplete` at final card.
  - The calling phase screen owns and passes its own text. Changing copy or card count should not require changing shared component layout.
  - Use a reusable `IntroCard` presentation component if helpful; it renders props, not embedded phase-specific content.
- Keep reduced-motion behavior accessible; ensure taps cannot skip/trigger duplicated transitions accidentally.

### Six clinical steps and exact activity intent

Do not conflate clinical step numbers with backend evaluation **Phases 3/4/5**. Backend “Phases 3/4” are an evaluation/live-cue scope, not proof that they map one-to-one to the six clinical steps. Show live pitch/timing cues only when the mapping is explicitly established by backend/product design. Never invent live or final scores.

1. **Metronome Primer** — metronome plays at target BPM for about 5–8 seconds. Patient listens; no tapping or singing.
2. **Tap Sync Check** — metronome plays; patient taps the orb/pad. Motor rhythm verification. Backend may evaluate inter-tap interval variance; only show pass/fail if available and specified.
3. **Listen & Tap** — reference two-note intoned phrase plays with metronome; patient taps in synchrony; no singing. Orb indicates tapping space.
4. **Faded Unison** — four progressive trials with cue volume fading 100% → 75% → 50% → 25%. Patient sings with model; vocal audio is recorded. Explain this succinctly across the minimum number of intro cards needed.
5. **Delayed Recall** — model plays once, followed by 3–5 second silent pause. Patient sings independently while tapping; vocal audio is recorded.
6. **Functional Test** — show/speak a contextual scenario prompt; patient speaks/chants the phrase in response; vocal audio is recorded.

### Live feedback constraints

- Backend-context document says client-side live cues are planned for backend Phases 3/4 only: per-syllable pitch on/off and timing early/on-time/late, based on reference playback clock; cues are ephemeral and not persisted. This is distinct from final scoring.
- Live feedback never changes, predicts, or replaces backend post-processing scores. No live score preview.
- Do not show live pitch/timing cues in a clinical step until mapping is explicit. When enabled, present only concise accessible visual cues; color + label/icon; no interruption of performance.
- Keep cue thresholds provisional and code/config determined: pitch ±100 cents and timing ±250 ms are draft values in backend context, not clinical guarantees.
- No live feedback for backend Phase 5 per current backend context.

## Screen 4 — Create Sentence composer

- Let user enter a sentence. Enforce backend-defined syllable limit as user types; display current count, valid/invalid state, and clear guidance. Disable Test Phrase and Save Phrase when text is invalid/over limit. Do not hardcode an invented limit.
- Provide BPM dropdown/select from **25–70 BPM**. Selected BPM belongs to this phrase, persists with it, and determines its therapy metronome tempo, subject to backend contract.
- Show calibration status using green/red (or equivalent positive/error) plus text/icon. Current prototype status is hardcoded complete, but keep replaceable.
- Keep draft work available while calibration is missing; gate Test Phrase and Save Phrase until calibrated, with clear action to calibrate.
- Separate actions: **Test Phrase** auditions audio only; **Save Phrase** persists the current valid phrase to DB.

### Test Phrase audio audition (not therapy)

- Test Phrase plays the generated intoned sentence audio with metronome synchronized at selected BPM so user can judge tempo/intonation and adjust sentence or BPM.
- Auto-play one complete audition after Test Phrase is tapped; expose Stop during playback and Replay after completion. User may tap Test Phrase again to replay.
- Show sentence, selected BPM, playback state, and concise “intoned phrase + metronome” indicator. Do not enter any of six therapy steps.
- **Never** start microphone recording, create a therapy attempt, calculate/show accuracy score, or create a History item from audition.
- Test Phrase must not persist an unsaved phrase. Backend context mentions `POST /phrases` as create/write; do not call a persistence endpoint for audition unless a documented non-persisting preview contract exists. Prefer a documented transient-generation route or explicitly defer audition capability if no safe backend API exists. Do not invent an endpoint or implement deletion-based cleanup as a substitute for non-persistence.
- Any sentence or BPM change invalidates current preview audio; stop playback and generate a fresh preview on next Test Phrase tap. Unsaved draft/cancel/back discards draft and associated transient preview data. Only explicit Save Phrase persists the current version.
- If phrase save fails, retain the draft for retry; clearly distinguish unsaved from saved. Avoid duplicate DB creates on repeat taps.

## Screen 5 — Accuracy feedback / attempt detail

- Show this screen only after all six clinical steps are completed; allow navigation to it from History when available.
- Title/metric terminology must describe **accuracy**, not generic “score”:
  - Overall label: **Overall accuracy score**.
  - Component labels: **Pronunciation accuracy**, **Prosody accuracy**, **Pitch accuracy**, where those fields exist and apply.
- Omit “practice estimate” wording and disclaimer from the earlier mockup. Do not imply clinical validation/certification not supported by backend.
- Overall accuracy score must come from backend response or an explicitly specified scoring contract. Do not average components or fabricate an overall formula in UI.
- Show async evaluation lifecycle honestly: pending/processing (no numeric result yet), completed (show returned metrics), failed (explain and offer retry/support route where supported). Never fabricate scores when evaluation fails.
- Provide concise actionable feedback based on backend-provided sections/results or approved deterministic mapping. Do not diagnose, shame, or state a user has a disorder. Do not invent threshold-to-message mapping without product/backend approval.
- Live phase cues are not final accuracy. Keep transient cues and evaluated results visually distinct.

## Screen 6 — Performance History

- Show prior therapy attempts with phrase, attempt date/time, backend accuracy result/status, and playable user recording when a valid recording reference is available.
- Pending/failed evaluation states must be labeled; do not substitute placeholder percentages.
- Each row/card opens attempt detail with returned overall accuracy and available section feedback.
- Playback uses appropriate backend-authorized recording access; handle missing/expired recording with clear non-crashing state. Backend context says attempt WAVs live in private Supabase Storage, not DB blobs; do not expose storage paths/credentials in UI.
- Provide loading, empty, error, retry, and pagination/refresh behavior as supported. Do not make unsupported retention promises.

## Accessibility and interaction standards

- Every icon-only control (mic, speaker, replay, play/stop, orb tap target) needs an accessible label, role, and state; provide visible label where needed for comprehension.
- Use comfortably large touch targets, high contrast, dynamic text/responsive layout, safe-area-aware spacing, and non-color-only state indicators.
- Make sound/audio instructions understandable without relying only on sound; make visual state changes explicit for hearing-impaired users.
- Avoid rapid flashes, distracting pulse loops, and animation that may impede motor/cognitive users. Respect reduced motion and allow adequate response time.
- Prevent accidental navigation or loss of unsaved sentence edits; confirm destructive discard actions.

## Backend and data integrity guardrails

- Post-processing backend remains scoring authority. Current backend context says `process_attempt_job` asynchronously normalizes/evaluates submitted patient audio and stores `evaluation_status`: `pending → processing → completed | failed`; it does not fabricate scores.
- Attempt audio is submitted through existing documented session-attempt flow; normalized patient audio is 16 kHz mono 16-bit PCM and stored in private Supabase `recordings` storage. Use actual repository API contracts before integrating; this skill summary is not a substitute for checking schemas/routes.
- Reference phrase audio is stored in private `phrases` bucket according to backend context. Use supported signed/authorized playback flow; do not expose private object URLs broadly.
- Backend currently reports phrase metadata including `bpm`, `syllable_onsets_ms`, and `reference_f0_hz` for live-cue use. Fetch actual typed API response and handle missing metadata gracefully.
- Pronunciation/prosody/pitch calibration curves are provisional in backend context. Do not make clinical efficacy claims or present provisional values as clinically calibrated.
- Do not modify backend scoring/persistence contracts to suit visual convenience. If necessary data or non-persisting preview capability is absent, identify gap and request/design additive contract rather than faking behavior.

## Suggested implementation structure

- Keep each route/screen focused; extract reusable views outside `src/app/`, e.g. `PhaseProgress`, `MagicRingTapTarget`, `PhaseIntroOverlay`, `IntroCard`, `PhraseCard`, `CalibrationStatus`, `AccuracyBreakdown`, and `AttemptCard`.
- Keep phrase-specific intro copy in the calling phase screen and pass it as props to `PhaseIntroOverlay`; no global copy registry.
- Separate data/state hooks or services from visual components where that matches established repository patterns. Represent UI states explicitly rather than embedding API assumptions in presentation code.
- Reuse existing magic ring/orb component where appropriate; check its performance, accessibility, reduced-motion, and touch handling before extending.

## Acceptance checklist

Before considering a UI change complete, check:

- [ ] Four labeled tabs and first-launch Start flow remain coherent.
- [ ] Every screen has loading/empty/error/success states appropriate to its data dependencies.
- [ ] Six clinical steps retain their exact distinct activity intent and are not conflated with backend evaluation phases.
- [ ] Intro copy is concise, card count varies by phase, cards are passed as props, taps/animations work, and final card starts phase only after confirmation.
- [ ] Mid-step therapy screen stays minimal; Next/Replay only appear in dimmed end-of-step state.
- [ ] Orb is a tap-space indicator only where tapping is required.
- [ ] Calibration 1.2s sound gate and >=3s sustained “ah” requirement are distinct and clearly shown.
- [ ] Composer enforces backend syllable limit and 25–70 BPM selection.
- [ ] Test Phrase is audio audition only, auto-plays one pass, supports Stop/Replay, creates no therapy attempt/recording/score/history entry, and does not persist phrase.
- [ ] Only Save Phrase persists; edits invalidate audition; failed save retains draft; discard confirmation prevents accidental loss.
- [ ] Accuracy labels use “Overall accuracy score” and section-specific accuracy names; no practice-estimate copy or invented aggregate.
- [ ] History shows accurate attempt dates/status, returned scores, and available recording playback.
- [ ] No clinical/backend claims are fabricated; live cues are ephemeral and gated by explicit mapping.
- [ ] Cross-platform accessibility, safe areas, reduced motion, contrast, and large touch targets are checked.
- [ ] For any Expo/React Native API or dependency change, matching Expo docs were consulted per repository `AGENTS.md`.
- [ ] Run repository lint and `npx tsc --noEmit` before declaring implementation task complete, as required by `AGENTS.md`.

## Known open integration point

The current backend context documents phrase creation and reference metadata but does not establish a safe, non-persisting phrase-audio preview endpoint. Before implementing Test Phrase, inspect backend API/schema. If there is no documented transient-generation capability, keep the UI state/design but do not fake audition through a DB-writing endpoint or create-delete workaround; raise the API gap for a separate decision.
