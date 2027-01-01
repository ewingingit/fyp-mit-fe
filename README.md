# MIT Therapy (Mobile Frontend)

An Expo / React Native app for **Melodic Intonation Therapy (MIT)** — a calm, paced mobile workspace for intoned speech practice.

The app is a client for the MIT backend API. The backend owns phrase storage, reference audio, attempt evaluation, and accuracy scoring; this repo handles the clinician/patient-facing workflow, audio capture and playback, and display of returned results.

## Tentative app outline

### Navigation

- **Welcome (`/`)** — first-launch welcome screen with a **Start** button. Returning users are redirected straight to Perform Therapy. First-launch state is persisted with AsyncStorage.
- **Bottom tabs (post-welcome):**
  1. **Perform Therapy** (`/therapy`) — phrase library and entry point for six-step sessions.
  2. **Create Sentence** (`/create`) — phrase composer, tempo selection, transient Test Phrase audition, and Save Phrase workflow.
  3. **Calibration** (`/calibration`) — record and save a sustained-vowel voice calibration.
  4. **History** (`/history`) — past attempts, accuracy results, and recordings saved on this device.
  5. **Profile** (`/profile`) — account details, display name editing, clinician access requests, and patient approval/revocation.
- **Stack routes:**
  - `/session/[phraseId]` — six-step MIT therapy session.
  - `/attempt/[attemptId]` — attempt detail with accuracy breakdown.

### Current implementation status

| Area | Status |
| --- | --- |
| Welcome / first-launch flow | Implemented |
| Perform Therapy phrase library (fetch phrases, reference audio preview, loading/empty/error states) | Implemented |
| Six-step therapy session | Implemented |
| Attempt evaluation polling and attempt detail screen | Implemented |
| Calibration recording, upload, and user-scoped status | Implemented |
| Create Sentence composer, BPM selection (25–70), Save Phrase with draft/error handling | Implemented |
| Test Phrase audio audition (transient preview with synchronized metronome, Stop/Replay) | Implemented |
| History list and recording playback | Implemented (device-local attempt ledger; statuses refreshed via `GET /attempts/{id}`) |
| Profile, display name edit, and clinician/patient access requests | Implemented |
| Client-side live pitch/timing cues | Not yet implemented |

### Six-step clinical workflow

Selecting a phrase in Perform Therapy starts a session at `/session/[phraseId]`. Each step opens with a tap-through intro overlay, then runs its activity:

1. **Metronome Primer** — listen to the metronome at the phrase tempo.
2. **Tap Sync Check** — tap the orb in time with the metronome.
3. **Listen & Tap** — reference phrase plays with the metronome; tap along without singing.
4. **Faded Unison** — four trials with cue volume fading 100% → 75% → 50% → 25%; patient audio is recorded.
5. **Delayed Recall** — model plays once, then after a silent pause the patient sings independently while tapping; audio is recorded.
6. **Functional Test** — contextual prompt is shown/spoken, and the patient responds; audio is recorded.

Clinical vocal steps 4–6 map to backend evaluation phases 3–5 and are uploaded as session attempts. The client polls evaluation (`pending → processing → completed | failed`) and never fabricates scores. Steps 1–3 stay local. Clinical step numbers are intentionally distinct from backend evaluation phase numbers.

### Backend integration

All API requests go through `src/api/client.ts`. Configure the backend base URL with `EXPO_PUBLIC_API_URL`:

- **Android emulator default:** `http://10.0.2.2:8000`
- **iOS simulator / web default:** `http://127.0.0.1:8000`
- **Physical device:** set `EXPO_PUBLIC_API_URL` to your computer's LAN address, e.g. `http://192.168.1.20:8000`

Endpoints currently used:

- `GET /api/v1/phrases`
- `POST /api/v1/phrases` (Save Phrase only; synthesizes/uploads reference audio)
- `POST /api/v1/phrases/preview` (Test Phrase only; transient WAV bytes, no persistence)
- `GET /api/v1/phrases/{id}/reference-audio`
- `GET /api/v1/calibrations` (current user's calibration status)
- `POST /api/v1/calibrations` (sustained-vowel calibration upload)
- `POST /api/v1/sessions`
- `GET /api/v1/sessions/{id}`
- `POST /api/v1/sessions/{id}/attempts` (multipart audio upload)
- `GET /api/v1/attempts/{id}`
- `POST /api/v1/attempts/{id}/override`
- `GET /api/v1/profile`
- `PATCH /api/v1/profile` (display name)
- `GET /api/v1/patients` (clinician's approved patients)
- `GET /api/v1/clinician-patient-requests`
- `POST /api/v1/clinician-patient-requests` (clinician requests access with a patient account ID)
- `POST /api/v1/clinician-patient-requests/{id}/approve` (patient approves)
- `POST /api/v1/clinician-patient-requests/{id}/reject` (patient rejects)
- `DELETE /api/v1/clinician-patient-relationships/{clinicianId}` (patient revokes access)

## Prerequisites

- **Node.js 22.13+** (Expo SDK 58 requirement; Node 24 LTS works)
- **npm** (this repo uses `package-lock.json`)
- **MIT backend API** running and reachable from the device/emulator (default port `8000`)
- One of:
  - **Expo Go** on a physical Android/iOS device
  - Android emulator
  - iOS simulator (macOS only)
  - A web browser (limited; microphone/audio behavior varies by browser)
- A development build via EAS or `npx expo run:ios|android` if a native module is not available in Expo Go

## Getting started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Start the backend API**

   Run the MIT backend separately on port `8000` (or whatever host/port you choose).

3. **Configure the API URL**

   Create a `.env.local` file in the project root (it is gitignored):

   ```bash
   EXPO_PUBLIC_API_URL=http://<backend-host>:8000
   ```

   - Android emulator: `http://10.0.2.2:8001`
   - iOS simulator / web: `http://127.0.0.1:8001`
   - Physical device: use your computer's LAN IP and port `8001`, e.g. `http://192.168.1.20:8001`; the device and computer must be on the same network.

   `npm start` runs a local API proxy on port `8001` that forwards to the FastAPI backend on `127.0.0.1:8000`, so devices on the LAN can reach it even when the backend only listens on loopback or Windows Firewall blocks `python.exe` on public networks. Start the backend on port `8000`, then run `npm start`. Use `npm run proxy` to run the proxy on its own.

   `EXPO_PUBLIC_*` values are inlined at bundle time, so restart the dev server after changing the URL.

4. **Start the Expo dev server**

   ```bash
   npm start
   # or, to start only Expo if the proxy is already running:
   npx expo start
   ```

   Pass `-c` to clear the cache after changing `.env.local` (e.g. `npm start -- -c`).

   Then open the app:

   | Command | Target |
   | --- | --- |
   | `npm run android` | Android emulator / connected device |
   | `npm run ios` | iOS simulator (macOS) |
   | `npm run web` | Web browser |
   | Scan the QR code in Expo Go | Physical device |

   The first launch shows the Welcome screen. Tap **Start** to enter Perform Therapy.

   If a native module is missing from Expo Go, create a development build instead:

   ```bash
   npx expo run:android
   # or
   npx expo run:ios
   # or in the cloud
   npx eas-cli@latest build --profile development
   ```

5. **Grant microphone permission**

   Recording steps and calibration require microphone access. Accept the permission prompt on first use (`expo-audio` is configured in `app.json`).

## Scripts

| Script | Purpose |
| --- | --- |
| `npm start` | Start the local API proxy and the Expo dev server |
| `npm run android` | Start and open on Android |
| `npm run ios` | Start and open on iOS |
| `npm run web` | Start and open on web |
| `npm run lint` | Run ESLint via Expo |
| `npx tsc --noEmit` | Type-check the project |

> `npm run reset-project` is the template's starter-reset script and will move the current app code into `example/`. Do not run it for this project.

## Project structure

```text
src/
  app/                    Expo Router routes
    index.tsx             Welcome / first-launch screen
    (tabs)/               Bottom-tab screens
      _layout.tsx
      therapy.tsx         Perform Therapy phrase library
      create.tsx          Create Sentence composer
      calibration.tsx     Calibration capture and status
      history.tsx         History list, attempt status sync, recording playback
      profile.tsx         Profile, care connections, access requests
    session/[phraseId].tsx  Six-step therapy session
    attempt/[attemptId].tsx Attempt detail / accuracy feedback
  api/                    Typed API client and endpoint wrappers
  audio/                  Recording, metronome, reference audio, uploads
  components/             Shared layout and UI primitives
  constants/              Theme, routes
  features/
    therapy/              Session UI, intro overlays, step activity, hooks
    attempts/             Accuracy breakdown, polling helpers
    calibration/          Calibration status provider, capture UI, upload hook
    create/               Sentence draft rules, composer components, save/audition hooks
    profile/              Account card, access request card, relationship cards, profile hooks
  hooks/                  Theme, color scheme, reduced motion
  utils/                  Error formatting, score/time helpers
.agents/skills/           UI direction and backend-context references
```

## Tech stack

- Expo SDK 58 / React Native 0.88 / React 19
- Expo Router (file-based routing, typed routes)
- TypeScript
- Tamagui
- `expo-audio` (playback, metronome support, recording)
- React Native Reanimated, Gesture Handler, SVG

## Troubleshooting

- **“Could not reach the server” / network errors** — confirm the backend is running on port `8000`, `npm start` (which runs the API proxy on port `8001`) is active, and `EXPO_PUBLIC_API_URL` points at the right host and port (`8001` for the proxy, `8000` only if the backend itself is bound to `0.0.0.0` and allowed through the firewall). If the backend or proxy was just restarted, retry the calibration check from the app.
- **Microphone unavailable** — verify OS permission for Expo Go or the development build, then retry the recording step.
- **Audio preview/recording fails on web** — use a physical device, emulator, or development build for full audio behavior.
- **Updated `.env.local` has no effect** — restart `npx expo start` with a clean cache: `npx expo start -c`.

## Notes and limitations

- Attempt evaluation is asynchronous and server-side. The UI displays pending/processing/failed states without placeholder scores.
- Reference audio is served through the backend-authorized phrase endpoint; the app does not expose storage credentials or private paths.
- **History is device-local:** because the backend has no session/attempt list endpoint, submitted attempt metadata is kept per signed-in user in AsyncStorage and statuses/scores are refreshed with `GET /api/v1/attempts/{id}`. A copy of each submitted recording is kept in app document storage for playback; when that copy is missing or expired, History shows a clear unavailable state instead of reading private storage paths.
- Calibration status is read from the signed-in patient's stored calibration rows; a calibration counts as present only when it has a stored recording path. Status fails closed while loading or unavailable, and new calibration recordings are uploaded through `POST /api/v1/calibrations`.
- **Test Phrase preview:** audition calls `POST /api/v1/phrases/preview`, which synthesizes and streams WAV bytes without creating a phrase, Storage object, session, attempt, score, or History entry. Sentence/BPM edits invalidate the preview, stop playback, and release the transient local audio file; only Save Phrase persists the phrase.
- **BPM ranges:** Create Sentence and Test Phrase follow the 25–70 BPM requirement (matching backend preview validation 25–70); backend `PhraseCreate.bpm` accepts 25–200.
- Live syllable counting mirrors the backend spelling heuristic for immediate feedback; the backend re-validates with its syllabification service on save and remains authoritative.
- Development references live in `.agents/skills/mit-ui/SKILL.md` (UI/workflow requirements) and `.agents/skills/backend-context/SKILL.md` (evaluation pipeline and live-feedback plan).
