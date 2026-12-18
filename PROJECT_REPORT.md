# MindMap — Technical Project Audit & Engineering Report

> **Audit Scope:** Full-stack codebase inspection of `backend/`, `frontend/`, and `ml/` in `c:\GitHub\mindmap`. Every claim, metric, file path, and limitation below is derived directly from source code, configuration files, and evaluation artifacts present in the repository.

---

## 1. Project Overview

- **Project Name:** **MindMap** (`MindMap API` in `backend/app/main.py`; `frontend` in `frontend/package.json`)
- **One-Line Description:** A privacy-preserving, real-time virtual classroom platform that performs browser-local facial behavioural inference (engagement and confusion signals) alongside live WebRTC voice/screen-sharing, classroom chat, and teacher analytics.
- **Problem It Solves:** In remote and hybrid classrooms, teachers lack real-time visibility into student engagement and confusion without resorting to invasive video recording or server-side biometric surveillance. MindMap solves this by processing webcam frames **entirely in the student's browser** using MediaPipe Face Landmarker (WASM/WebGL), normalizing against each student's personal rolling baseline, and transmitting **only** 3 discrete derived state fields (`engagement_state`, `confusion_signal`, `confidence`) over WebSockets—never raw video, images, or facial landmarks.
- **Target Users:**
  - **Teachers:** Create classrooms with 6-character join codes, schedule/start/end live sessions, monitor real-time class-wide engagement/confusion telemetry, share screens, speak via WebRTC voice mesh, chat, and review post-session 1-minute bucketed analytics reports.
  - **Students:** Run pre-session camera/landmark device checks, join live sessions via classroom codes, receive private browser-local feedback, participate in WebRTC voice and chat, view session history, and author private post-session self-reflections.
- **Current Status:** **Functional full-stack application (development/staging-ready) with an isolated, concluded ML R&D pipeline.**
  - Frontend includes Vercel SPA rewrite configuration (`frontend/vercel.json`) and environment-driven API/WS URLs (`frontend/src/config/api.js`).
  - Backend includes FastAPI + MongoDB + WebSocket server with production secret validation (`backend/app/core/config.py`).
  - **Live/Demo Links:** Not found in repo.
  - **ML Integration Status:** Intentionally **deferred / not integrated** into production runtime per `ml/reports/PHASE_5_CLOSEOUT_REPORT.md` (the live app uses the client-side personal-baseline rule-based state machine).

---

## 2. Tech Stack

Versions are taken directly from `frontend/package.json`, `backend/requirements.txt`, and `ml/requirements.txt` (note: `backend/requirements.txt` does not pin exact versions).

| Layer | Technologies & Versions | Source File |
| :--- | :--- | :--- |
| **Frontend** | React `^19.2.8`, React DOM `^19.2.8`, React Router DOM `^7.18.2`, Vite `^8.2.0`, `@vitejs/plugin-react` `^6.0.4`, Tailwind CSS `^4.3.3` (`@tailwindcss/vite`), `@mediapipe/tasks-vision` `^1.0.1` | `frontend/package.json` |
| **Backend** | FastAPI, Uvicorn, WebSockets, Pydantic, `pydantic-settings`, `python-dotenv`, `email-validator` (unpinned in requirements) | `backend/requirements.txt` |
| **Database** | MongoDB via `pymongo` (sync driver, connection pooling & TTL/unique/compound indexes) | `backend/requirements.txt`, `backend/app/core/database.py` |
| **AI / ML (Browser Runtime)** | `@mediapipe/tasks-vision` `^1.0.1` (WASM + GPU/CPU delegate, `face_landmarker.task` float16 model via Google Storage CDN), custom pure-JS signal processing & state machine | `frontend/src/hooks/useFaceLandmarker.js`, `frontend/src/features/` |
| **AI / ML (Offline R&D Pipeline)** | `scikit-learn>=1.5.0`, `pandas>=2.0.0`, `numpy>=1.26.0`, `scipy>=1.14.0`, `joblib>=1.4.0`, `pytest>=8.0.0` (optional: `opencv-python>=4.10.0`, `mediapipe>=0.10.14`) | `ml/requirements.txt` |
| **Auth & Security** | `PyJWT` (HS256 bearer tokens, 7-day default expiry), `bcrypt` (password hashing), OAuth2PasswordBearer | `backend/requirements.txt`, `backend/app/core/security.py`, `backend/app/api/deps.py` |
| **Real-Time & Media** | Native WebSockets (FastAPI + browser `WebSocket`), WebRTC (`RTCPeerConnection`, `getDisplayMedia`, `getUserMedia`, Web Audio API `AnalyserNode` for VAD) with Google & Cloudflare STUN servers | `backend/app/routes/ws.py`, `frontend/src/hooks/useClassroomVoice.js`, `frontend/src/hooks/useScreenShare.js`, `frontend/src/features/webrtc/webrtcConfig.js` |
| **DevOps / Linting / Hosting** | Vercel SPA routing (`frontend/vercel.json`), Oxlint `^1.75.0` (`frontend/.oxlintrc.json`), `pytest` (`backend/tests/`, `ml/tests/`). No Dockerfiles or CI/CD workflows found in repo. | `frontend/vercel.json`, `frontend/package.json` |

---

## 3. Architecture

### Folder Structure
```text
mindmap/
├── backend/
│   ├── app/
│   │   ├── api/            # FastAPI dependencies, JWT extraction, role guards (deps.py)
│   │   ├── core/           # Env config + prod secret guard, MongoDB indexes, bcrypt/JWT
│   │   ├── models/         # 8 Pydantic schemas mirroring MongoDB collections
│   │   ├── routes/         # 6 routers: auth, classrooms, sessions, reflections, chat, ws
│   │   ├── schemas/        # Request/response DTOs
│   │   └── services/       # Business logic, in-memory WS room manager, 60s analytics aggregator
│   └── tests/              # 9 pytest integration test modules (38 test functions)
├── frontend/
│   ├── src/
│   │   ├── components/     # 7 core UI components + 5 custom SVG/CSS analytics charts
│   │   ├── config/         # Env-aware API & WS URL derivation (api.js)
│   │   ├── context/        # AuthContext (JWT localStorage + /api/auth/me bootstrap)
│   │   ├── features/       # Pure-JS CV/ML math, baseline tracker, fusion, state machine, WebRTC config + 10 unit test files
│   │   ├── hooks/          # 5 hooks: useCamera, useFaceLandmarker, useSessionWebSocket, useClassroomVoice, useScreenShare
│   │   ├── layouts/        # PublicLayout, DashboardLayout
│   │   └── pages/          # 11 pages across public/ (3), student/ (4), teacher/ (4)
│   └── vercel.json         # SPA fallback rewrite
└── ml/                     # Isolated offline DAiSEE training & evaluation pipeline
    ├── configs/            # Dataset & training hyperparameter configs (26 canonical features)
    ├── evaluation/         # Macro/weighted F1, confusion matrix, rule-based comparator
    ├── labels/             # DAiSEE 4-level ordinal -> binary mapper
    ├── models/             # LogisticRegression, RandomForest, DummyClassifier + .joblib checkpoints
    ├── preprocessing/      # Landmark geometry mirroring JS, temporal aggregation, SafeDomainImputer
    ├── outputs/            # Empirical JSON/Markdown evaluation artifacts
    ├── reports/            # PHASE_5_CLOSEOUT_REPORT.md
    └── tests/              # 7 pytest modules (27 tests)
```

### Component Communication & Design Patterns
- **Backend Pattern:** Layered **Router → Dependency Injection (`deps.py`) → Service Layer (`services/`) → PyMongo Collection** architecture, with Pydantic DTO validation (`schemas/`).
- **Frontend Pattern:** **Context + Custom Hooks + Pure-JS Domain Modules**. All facial feature extraction, temporal buffering, baseline calibration, fusion, and inference live in framework-agnostic JS modules (`frontend/src/features/`) decoupled from React UI.
- **Privacy Boundary:** Raw webcam video and 478 MediaPipe landmarks never leave the browser. Only `{ engagement_state, confusion_signal, confidence }` is sent over WebSocket to `backend/app/routes/ws.py`, which strips/rejects any biometric keys, relays telemetry **only to teachers** via `SessionConnectionManager.send_to_teachers`, and aggregates 60-second buckets in `SessionAnalyticsManager`.

```mermaid
flowchart LR
    subgraph Browser["Student Browser (Client-Side Edge)"]
        CAM[Webcam Stream] --> MP[MediaPipe FaceLandmarker WASM/GPU]
        MP -->|478 Landmarks| FE["Facial Features: EAR, Gaze, 3D Pose"]
        FE --> TB["5s Temporal Buffer + Personal Baseline EMA"]
        TB --> SM["Inference State Machine (Hysteresis)"]
        SM -->|"Only 3 derived fields"| WS_C[useSessionWebSocket]
        MIC[Mic / Web Audio VAD] <-->|WebRTC P2P Mesh| PEERS[Teacher & Peers]
    end

    subgraph Backend["FastAPI Backend"]
        REST["REST API (/api/*)"] --> SVC["Services Layer"]
        WS_S["WebSocket (/ws/sessions/{id})"] --> CM["SessionConnectionManager"]
        WS_S -->|"Biometric Field Guard"| AGG["SessionAnalyticsManager (60s Buckets)"]
        CM <-->|"WebRTC SDP/ICE Relay & Chat"| WS_C
        CM -->|"Teacher-Only Telemetry"| T_UI[Teacher Classroom UI]
        SVC --> DB[(MongoDB)]
        AGG --> DB
    end

    subgraph ML["Offline ML Sandbox (ml/ - Deferred)"]
        DAISEE[(DAiSEE Videos)] --> PY_FE["Python Feature Extractor (Mirrors JS)"]
        PY_FE --> SK["Scikit-Learn Pipelines"]
    end
```

---

## 4. Features

1. **Browser-Local Facial Feature Extraction (`frontend/src/features/facial/`)**
   - **What it does:** Extracts Eye Aspect Ratio (EAR), 2D normalized iris gaze, and 3D head pose (Yaw, Pitch, Roll in degrees) at webcam frame rate (~30 FPS) without transmitting frames.
   - **Implementation:** `eyeFeatures.js` implements Soukupová & Čech (2016) EAR using 6 landmarks per eye (`LEFT_EYE_LANDMARKS`, `RIGHT_EYE_LANDMARKS`). `gazeFeatures.js` computes normalized iris center offsets (`473`, `468`) bounded by eye corners and eyelids. `headPoseFeatures.js` constructs a 3D orthonormal facial coordinate basis (`uX` eye-to-eye, `uY` nose-bridge-to-chin, `uZ = uX × uY`) to derive Euler angles.
   - **Technical Non-Triviality:** Handles coordinate sanitization (rejecting `NaN`/`Infinity`/missing landmarks as `null` rather than `0.0`), GPU-to-CPU WASM delegate fallback (`useFaceLandmarker.js`), and strict monotonic timestamp enforcement for MediaPipe `VIDEO` mode.

2. **Personal Behavioural Baseline Calibration (`frontend/src/features/baseline/baselineTracker.js`)**
   - **What it does:** Learns each student's individual resting EAR, gaze center, and head posture rather than using rigid population thresholds.
   - **Implementation:** `BaselineTracker` collects a warm-up window (`BASELINE_WARMUP_OBSERVATIONS = 30` samples, ~3s at 10 Hz), computes robust **median** baselines, and then adapts slowly via Exponential Moving Average (`BASELINE_ADAPTATION_RATE = 0.02`) over a bounded history (`120` samples). Normalizes deviations to `[0, 1]` using domain scales (`0.20` EAR, `0.50` Gaze, `45.0°` Pose).
   - **Technical Non-Triviality:** Distinguishes `0.0` (perfect match) from `null` (unavailable), preventing missing face detections from corrupting the EMA.

3. **Temporal Buffering, Multimodal Fusion & Hysteresis State Machine (`frontend/src/features/temporal/`, `fusion/`, `inference/`)**
   - **What it does:** Smooths noisy frame-level signals over a 5-second rolling window (`TemporalBuffer(5000, 600)`), fuses valid modalities, and classifies `engagement` (`NORMAL_BEHAVIOUR`, `REDUCED_ENGAGEMENT_LIKE`, `UNCERTAIN`) and `confusion` (`LOW`, `ELEVATED`, `UNCERTAIN`) independently.
   - **Implementation:** `fusionFeatures.js` dynamically renormalizes weights (`ear: 0.35, gaze: 0.35, headPose: 0.30`) when a modality has `< 5` valid samples. `engagementInference.js` computes `0.55*M + 0.30*P + 0.15*A` (modality evidence, persistence, cross-modal agreement). `confusionInference.js` uses gaze dispersion (`stdX`, `stdY`) and head-pose angular std while **explicitly excluding EAR/blinking** so blinks aren't misclassified as confusion. `InferenceStateMachine` enforces `STATE_CONFIRMATION_WINDOWS = 2` consecutive windows of hysteresis before flipping state.
   - **Technical Non-Triviality:** Decouples engagement and confusion as independent dimensions and eliminates UI state flickering via deterministic hysteresis.

4. **Privacy-Enforced Real-Time Telemetry & 60-Second Bucket Analytics (`backend/app/routes/ws.py`, `backend/app/services/analytics_service.py`)**
   - **What it does:** Streams student state updates to the teacher's live dashboard and persists 1-minute aggregated classroom buckets + post-session summaries in MongoDB.
   - **Implementation:** `ws.py` enforces `FORBIDDEN_BIOMETRIC_FIELDS` (rejecting any key containing `landmarks`, `ear`, `gaze`, `pose`, `video`, `frame`, `raw`, etc.) and exact payload key equality. `SessionAggregator` debounces bursts (`< 250ms`), handles out-of-order timestamps (`> 15s` drift), buckets into 60s intervals, and flushes completed buckets to `session_analytics_buckets`.
   - **Technical Non-Triviality:** Zero-biometric server guarantee enforced at the protocol boundary; in-memory `SessionAggregator` reconstructs gracefully if missing and marks `telemetry_status` (`persisted`, `in_memory_live_only`, `persistence_degraded`, `unavailable`).

5. **WebRTC Peer-to-Peer Classroom Voice Mesh & Teacher Screen Sharing (`frontend/src/hooks/useClassroomVoice.js`, `useScreenShare.js`)**
   - **What it does:** Enables multi-peer classroom audio with local Voice Activity Detection (VAD) and teacher-to-student screen sharing.
   - **Implementation:** Uses the FastAPI WebSocket room as a signaling relay (`webrtc_signal`, `get_peers`, `voice_join`/`leave`/`status`, `screenshare_started`/`stopped`). `useClassroomVoice.js` uses Web Audio API `AudioContext` + `AnalyserNode` for local speaking detection and manages a `Map` of `RTCPeerConnection`s with queued ICE candidate buffering. `useScreenShare.js` wraps `navigator.mediaDevices.getDisplayMedia` with idempotent `connectWithViewer` negotiation per student.
   - **Technical Non-Triviality:** Handles WebRTC race conditions (queuing ICE candidates arriving before `setRemoteDescription`), idempotent offer guards (`have-local-offer`), and browser-native `track.onended` cleanup.

6. **Classroom, Session, Chat & Private Reflection Workflows (`backend/app/routes/`, `frontend/src/pages/`)**
   - **What it does:** Full role-based classroom lifecycle: 6-char join codes (`classroom_service.py`), session state machine (`scheduled` → `active` → `ended`), persistent session chat (`chat_service.py`), student session history, and private student reflections (`reflection_service.py`).
   - **Implementation:** Teachers can only view/manage their own classrooms and sessions; students can only access reflections they authored and session details they participated in.

---

## 5. AI / ML Details (Offline Pipeline in `ml/`)

- **Purpose & Status:** Isolated, reproducible training and evaluation pipeline (`ml/`) built to test whether supervised ML models trained on **DAiSEE** (Dataset for Affective States in E-Environments) outperform MindMap's browser-local rule-based heuristics. **Status: Concluded & deferred (`PHASE_5_CLOSEOUT_REPORT.md`); not integrated into `backend/` or `frontend/`.**
- **Feature Alignment (`ml/configs/training_config.py`, `ml/preprocessing/landmark_definitions.py`):**
  - Extracts **26 canonical tabular features** (`CANONICAL_FEATURE_COLUMNS`): 6 EAR, 6 Gaze, 8 Head Pose (degrees), 2 Stability/Spread (`gaze_spread`, `pose_spread`), and 4 Data Quality/Missingness ratios (`valid_frames_ratio`, `ear_valid_ratio`, `gaze_valid_ratio`, `pose_valid_ratio`), using identical landmark indices and formulas as `frontend/src/features/facial/`.
- **Dataset (`ml/data/DAiSEE/`, `ml/reports/PHASE_5_CLOSEOUT_REPORT.md`):**
  - **Total DAiSEE Annotations:** 8,571 clips across 109 unique participants (Train: 5,358 / 69 participants; Validation: 1,429 / 19; Test: 1,784 / 21). Physical disk coverage: 7,919 matched videos (92.4%; 8,232 `.avi` files on disk).
  - **Participant Disjointness:** Verified zero overlap across Train, Validation, and Test (`verify_participant_split_disjointness()` in `ml/preprocessing/daisee_loader.py`).
  - **Experimental Subset:** 180 Train (jointly stratified), 60 Validation, 60 natural Holdout Test clips.
- **Models & Hyperparameters (`ml/models/baselines.py`, `ml/configs/training_config.py`):**
  1. **Zero-Rule Majority Baseline:** `DummyClassifier(strategy="most_frequent")`
  2. **Logistic Regression:** `SafeDomainImputer(strategy="median")` → `StandardScaler()` → `LogisticRegression(C=1.0, penalty="l2", solver="lbfgs", class_weight="balanced", max_iter=1000, random_state=42)`
  3. **Random Forest:** `SafeDomainImputer(strategy="median")` → `RandomForestClassifier(n_estimators=100, max_depth=8, min_samples_split=4, min_samples_leaf=2, class_weight="balanced", random_state=42)`
- **Empirical Evaluation Results (Holdout Test Set, $N=60$, `ml/reports/PHASE_5_CLOSEOUT_REPORT.md` & `ml/outputs/`):**
  - **Binary Engagement** ($0=\{0,1\}$ Reduced [$N=4$, *inconclusive $<5$*], $1=\{2,3\}$ Engaged [$N=56$]):
    - Majority Baseline: Macro F1 `0.4828`, Accuracy `93.3%`, Reduced F1 `0.0000`
    - Logistic Regression: Macro F1 `0.4695`, Accuracy `65.0%`, Reduced F1 `0.1600` (2/4 recalled, 19 false alarms)
    - Random Forest: Macro F1 `0.6207`, Accuracy `91.7%`, Reduced F1 `0.2857` (1/4 recalled, 2 false alarms)
  - **Binary Confusion** ($0=\{0,1\}$ Low/No [$N=55$], $1=\{2,3\}$ Elevated [$N=5$]):
    - Majority Baseline: Macro F1 `0.4783`, Accuracy `91.7%`, Elevated F1 `0.0000`
    - Logistic Regression: Macro F1 `0.4271`, Accuracy `63.3%`, Elevated F1 `0.0833` (1/5 recalled, 18 false alarms)
    - Random Forest: Macro F1 `0.4643`, Accuracy `86.7%`, Elevated F1 `0.0000` (0/5 recalled, 3 false alarms)
- **Conclusion:** Population-level static models failed to beat the majority baseline on Confusion and exhibited unacceptable false-alarm rates, validating MindMap's decision to retain **client-side personal baseline calibration**.

---

## 6. Backend and API

**Total Endpoints:** **33 HTTP REST endpoints + 1 WebSocket endpoint = 34 endpoints**.

| Resource | Method & Route | Auth / Role | Source |
| :--- | :--- | :--- | :--- |
| **System** | `GET /health` | Public | `backend/app/main.py` |
| **Auth** (`/api/auth`) | `POST /register`, `POST /login` | Public | `backend/app/routes/auth.py` |
| | `GET /me` | Authenticated | `backend/app/routes/auth.py` |
| **Classrooms** (`/api/classrooms`) | `POST /`, `PUT /{classroom_id}`, `DELETE /{classroom_id}`, `GET /{classroom_id}/sessions`, `GET /{classroom_id}/sessions/history` | Teacher | `backend/app/routes/classrooms.py` |
| | `GET /`, `GET /{classroom_id}`, `GET /code/{join_code}/active-session` | Authenticated | `backend/app/routes/classrooms.py` |
| **Sessions** (`/api/sessions`) | `GET /teacher/history`, `GET /history`, `POST /`, `GET /{session_id}`, `POST /{session_id}/start`, `POST /{session_id}/end`, `GET /{session_id}/summary`, `GET /{session_id}/analytics/summary`, `GET /{session_id}/analytics/buckets`, `GET /{session_id}/participants` | Teacher | `backend/app/routes/sessions.py` |
| | `GET /student/history`, `GET /{session_id}/student-details`, `POST /{session_id}/join`, `POST /{session_id}/leave`, `GET /{session_id}/participation` | Student | `backend/app/routes/sessions.py` |
| **Reflections** (`/api/reflections`) | `POST /`, `GET /`, `GET /{reflection_id}`, `PUT /{reflection_id}`, `DELETE /{reflection_id}` | Student | `backend/app/routes/reflections.py` |
| **Chat** (`/api/sessions`) | `GET /{session_id}/chat` (`limit` 1–200) | Authenticated (owner/participant) | `backend/app/routes/chat.py` |
| **WebSocket** (`/ws`) | `WS /sessions/{session_id}` (handles `ping`, `student_behaviour_update`, `chat_message`, `webrtc_signal`, `screenshare_started`, `screenshare_stopped`, `voice_join`, `voice_leave`, `voice_status`, `get_peers`) | JWT via `?token=` or `Authorization: Bearer` | `backend/app/routes/ws.py` |

- **Authentication & Authorization:** JWT (`HS256`, 7-day expiry) decoded in `get_user_from_token` (`backend/app/api/deps.py`), with role dependencies `require_teacher` and `require_student` plus resource-ownership checks in services.
- **Validation & Error Handling:** Pydantic schemas (`backend/app/schemas/`) with field constraints (e.g., `ReflectionCreate` 1–2000 chars, `ChatMessageCreate` 1–500 chars); strict WebSocket JSON/enum/key validation returning `{"type": "error", ...}` or closing with `WS_1008_POLICY_VIOLATION`.
- **Rate Limiting:** **Not found in repo** at the HTTP API layer (only a 250ms per-student telemetry debounce in `SessionAggregator.record_telemetry`).
- **Third-Party Integrations:** MongoDB (`pymongo`); no external AI/LLM/payment/email APIs in backend.

---

## 7. Database

MongoDB (`mindmap_db` default) with **8 collections** defined via Pydantic models in `backend/app/models/` and indexed in `backend/app/core/database.py`:

1. `users` (`UserModel`): `_id`, `name`, `email` (unique), `password_hash`, `role` (`student` | `teacher`), `created_at`.
2. `classrooms` (`ClassroomModel`): `_id`, `name`, `description`, `join_code` (unique 6-char), `teacher_id` (indexed), `is_active`, `created_at`.
3. `sessions` (`SessionModel`): `_id`, `classroom_id` (indexed), `teacher_id` (indexed), `title`, `description`, `status` (`scheduled` | `active` | `ended`, indexed), `scheduled_at`, `started_at`, `ended_at`, `created_at`. Compound index: `(classroom_id, created_at desc)`.
4. `participants` (`ParticipantModel`): `_id`, `session_id` (indexed), `classroom_id` (indexed), `student_id` (indexed), `joined_at`, `left_at`, `status` (`joined` | `left`). **Partial unique index** on `(session_id, student_id)` where `status == "joined"` prevents duplicate active joins while allowing rejoin history.
5. `session_analytics_buckets` (`AnalyticsBucketModel`): `_id` (`{session_id}_b{bucket_index}`), `session_id`, `bucket_index` (unique compound `(session_id, bucket_index)`), `start_time` (**TTL index: `expireAfterSeconds = 90 * 86400`**), `end_time`, `reporting_students`, `total_samples`, state counts & percentages, `mean_confidence`, `data_quality`.
6. `session_analytics_summaries` (`SessionAnalyticsSummaryModel`): `_id`, `session_id` (unique), `classroom_id`, `teacher_id`, `duration_seconds`, `peak_reporting_students`, `total_observations`, `engagement_distribution`, `confusion_distribution`, `telemetry_status`, `data_quality`. Compound indexes on `(teacher_id, created_at desc)` and `(classroom_id, created_at desc)`.
7. `reflections` (`ReflectionModel`): `_id`, `student_id`, `session_id`, `classroom_id`, `what_went_well`, `what_was_difficult`, `improvement_goal`, `created_at`, `updated_at`. Indexes: `(student_id, created_at desc)`, `(student_id, session_id)`.
8. `chat_messages` (`ChatMessageModel`): `_id`, `session_id`, `classroom_id`, `sender_id`, `sender_name`, `sender_role`, `content`, `created_at`. Indexes: `(session_id, created_at asc)`, `(classroom_id, created_at desc)`.

---

## 8. Frontend

- **Pages & Routing (`frontend/src/App.jsx`):** **11 pages** wrapped in **2 layouts** (`PublicLayout`, `DashboardLayout`) with `ProtectedRoute` role enforcement:
  - Public (3): `LandingPage`, `LoginPage`, `RegisterPage`
  - Student (4): `StudentDashboard`, `JoinClassroom`, `DeviceCheck`, `StudentClassroom`
  - Teacher (4): `TeacherDashboard`, `CreateClassroom`, `TeacherClassroom`, `SessionReport`
- **Components (`frontend/src/components/`):** **12 reusable components** — 7 core (`Button`, `Input`, `PageContainer`, `StatusBadge`, `ClassroomChat`, `ClassroomVoiceControls`, `ScreenShareViewer`) and **5 custom zero-dependency SVG/Tailwind analytics visualizations** (`DistributionBarChart`, `ConfusionDistributionChart`, `TimelineTrendChart`, `FourLevelIndicator`, `MetricCard`).
- **State Management:** React Context (`AuthContext.jsx` with `localStorage` JWT persistence) + local component state and refs for high-frequency 30 FPS CV/telemetry loops.
- **Notable UX Features:**
  - Pre-session `DeviceCheck.jsx` verifying camera + MediaPipe landmark detection before joining.
  - Bounded exponential-backoff WebSocket reconnection (`useSessionWebSocket.js`: max 5 retries, 1s–10s with jitter, generation token to discard stale socket callbacks, immediate stop on `1008` policy rejection).
  - Live teacher monitoring dashboard (`TeacherClassroom.jsx`) with active participant telemetry, staleness tracking, WebRTC voice/screen share, and chat.

---

## 9. Security and Quality

- **Password & Auth Security:** `bcrypt` salted hashing (`backend/app/core/security.py`); `PyJWT` HS256 tokens; `Settings.validate_production_settings` (`backend/app/core/config.py`) **rejects startup in `ENVIRONMENT=production`** if `JWT_SECRET` is in `INSECURE_SECRETS` or `< 32` characters.
- **Privacy & Input Validation:** WebSocket `FORBIDDEN_BIOMETRIC_FIELDS` filter + strict payload key equality (`ws.py`); Pydantic field length/type validation (`schemas/`); explicit `CORS_ORIGINS` list (`config.py`, `main.py`).
- **Testing & Linting (Observed Results):**
  - **ML Tests (`ml/tests/`):** 7 test files, **27/27 passed** (`python -m pytest ml/tests -q`, 1 sklearn `FutureWarning`).
  - **Frontend Unit Tests (`frontend/src/**/test_*.js`):** 11 Node test files, **11/11 passed** (`node <file>`).
  - **Frontend Linting (`frontend/`):** `npm run lint` (`oxlint`) **passed with 0 errors and 62 warnings** across 64 files in 194ms.
  - **Backend Tests (`backend/tests/`):** 9 test files containing **38 test functions** (requires live MongoDB `MONGODB_URI`; partially observed passing against MongoDB before stopping).
- **CI/CD, Logging, Docker:** Python `logging` used in `analytics_service.py`. **No Dockerfile, docker-compose, or CI/CD pipeline files found in repo.**

---

## 10. Hard Problems and Engineering Decisions

1. **Zero-Biometric Privacy Boundary Enforcement:** Enforcing privacy architecturally rather than by policy—running MediaPipe WASM locally (`useFaceLandmarker.js`), stripping landmarks before WebSocket emit, and enforcing `FORBIDDEN_BIOMETRIC_FIELDS` + exact key-set checks on the server (`backend/app/routes/ws.py`).
2. **Personal Baseline Calibration vs. Population ML:** Empirical evaluation on DAiSEE (`ml/reports/PHASE_5_CLOSEOUT_REPORT.md`) proved population-level Random Forest/Logistic Regression models failed to beat majority baselines on confusion (Macro F1 `0.4643` vs `0.4783`) due to 91.7%–93.3% class imbalance and individual blink/posture variance. The team kept the client-side median warm-up + slow EMA (`alpha=0.02`) `BaselineTracker`.
3. **Preventing State Flicker with Deterministic Hysteresis:** `InferenceStateMachine` (`inferenceStateMachine.js`) requires 2 consecutive matching windows (`STATE_CONFIRMATION_WINDOWS`) before transitioning `stableEngagementState` or `stableConfusionState`, preventing noisy single-frame oscillations in the teacher UI.
4. **Decoupling Confusion from Blinking:** `confusionInference.js` explicitly excludes EAR/blinking and relies on gaze dispersion (`stdX`, `stdY`) and head-pose angular std, avoiding false-positive confusion alerts when students blink naturally.
5. **Preventing Duplicate Joins While Preserving Rejoin History:** MongoDB partial unique index on `participants` (`(session_id, student_id)` where `status: "joined"` in `backend/app/core/database.py`) enforces at-most-one active session membership while allowing students to leave and rejoin cleanly.
6. **WebRTC Signaling Race Conditions & Stale WebSockets:** `useClassroomVoice.js` and `useScreenShare.js` buffer incoming ICE candidates until `remoteDescription` is set and enforce `have-local-offer` idempotency; `useSessionWebSocket.js` uses a monotonic `generationRef` token so late `onclose`/`onerror` events from replaced sockets cannot corrupt new connections.
7. **90-Day Storage Boundedness for High-Frequency Telemetry:** `SessionAggregator` (`analytics_service.py`) debounces student emits (`<250ms`), aggregates in-memory into 60-second buckets, and stores buckets in MongoDB with a 90-day TTL index (`expireAfterSeconds=90*86400`), while keeping permanent lightweight `session_analytics_summaries`.

---

## 11. Quantifiable Facts

| Metric | Verified Value | Source / Verification Method |
| :--- | :--- | :--- |
| **Total Tracked Source Files (`.py`, `.js`, `.jsx`)** | **146 files** (82 `.py`, 36 `.js`, 28 `.jsx`) | `git ls-files` |
| **Total Lines of Code (`.py`, `.js`, `.jsx`)** | **19,814 lines** (7,445 `.py`, 7,018 `.js`, 5,351 `.jsx`) | `git ls-files` line count |
| **API Endpoints** | **34 total** (33 HTTP REST + 1 WebSocket with 10 msg types) | `backend/app/main.py`, `backend/app/routes/*.py` |
| **Database Collections / Models** | **8 collections / Pydantic models** | `backend/app/models/*.py`, `backend/app/core/database.py` |
| **User Roles** | **2** (`teacher`, `student`) | `backend/app/api/deps.py`, `backend/app/services/auth_service.py` |
| **Frontend Pages & Layouts** | **11 pages** (3 public, 4 student, 4 teacher), **2 layouts** | `frontend/src/App.jsx` |
| **Frontend Components & Hooks** | **12 UI components** (7 core + 5 charts), **5 custom hooks** | `frontend/src/components/`, `frontend/src/hooks/` |
| **ML Canonical Features** | **26 features** (6 EAR, 6 Gaze, 8 Pose, 2 Spread, 4 Quality) | `ml/configs/training_config.py` |
| **ML Baseline Models & Saved Checkpoints** | **3 model types**, **6 `.joblib` files** | `ml/models/baselines.py`, `ml/models/saved/` |
| **DAiSEE Dataset Scope** | **8,571 annotated clips**, **109 participants**, **7,919 matched videos** (92.4% disk coverage); **180/60/60** train/val/test subset | `ml/reports/PHASE_5_CLOSEOUT_REPORT.md` |
| **Automated Tests** | **27/27 ML tests passed**; **11/11 frontend Node test files passed**; **38 backend test functions** across 9 files | `pytest ml/tests`, `node test_*.js`, `backend/tests/` |
| **Third-Party External APIs** | **0** in backend; **MediaPipe CDN + STUN servers** in frontend | `frontend/src/hooks/useFaceLandmarker.js`, `webrtcConfig.js` |

---

## 12. Unique Selling Points

1. **Verifiable Edge-AI Privacy Architecture:** Not just "privacy-friendly" in docs—the server actively rejects any WebSocket payload containing biometric keywords (`FORBIDDEN_BIOMETRIC_FIELDS` in `backend/app/routes/ws.py`), and 100% of MediaPipe 478-landmark math runs in-browser.
2. **Rigorous Scientific Honesty in ML R&D (`ml/`):** Built a full, leak-free, participant-disjoint DAiSEE pipeline (`ml/preprocessing/daisee_loader.py`), discovered the 93.3% majority-class accuracy trap, and **chose not to ship** underperforming ML models (`PHASE_5_CLOSEOUT_REPORT.md`), documenting why personal baseline calibration outperforms static population classifiers.
3. **Zero-Dependency Custom CV & Analytics Visualization:** Both the signal-processing pipeline (`frontend/src/features/`) and the 5 SVG/Tailwind analytics charts (`frontend/src/components/analytics/`) are written in clean, unit-tested vanilla JS/React without heavy third-party charting or state-management libraries.
4. **Full Real-Time Classroom Suite:** Combines live behavioural telemetry, WebRTC P2P voice with Web Audio VAD, teacher screen sharing, and persistent session chat over a single authenticated WebSocket room (`ws.py`).

---

## 13. Gaps and Honest Limitations

1. **Student Classroom Enrollment List Stubbed (`backend/app/routes/classrooms.py#L36-L39`):** `GET /api/classrooms/` returns `[]` for students with a comment *"Students will eventually get classrooms they belong to. Returning empty for now"*, and `classroom_service.py#L50` has a `# TODO: Check student membership when implemented` in `get_classroom_by_id`.
2. **Offline ML Models Not Integrated into Production:** The `.joblib` models in `ml/models/saved/` are R&D artifacts only; live inference uses deterministic rule-based heuristics and personal baseline thresholds, not trained ML weights.
3. **Peer-to-Peer WebRTC Mesh Scalability:** `useClassroomVoice.js` and `useScreenShare.js` establish direct `RTCPeerConnection`s per peer (`Map`) using STUN only (no TURN server configured by default in `webrtcConfig.js`), which limits scalability to small cohorts and may fail behind strict symmetric NATs.
4. **No HTTP Rate Limiting or CI/CD / Docker:** No rate-limiting middleware on `/api/auth/login` or REST endpoints, and no `Dockerfile`, `docker-compose.yml`, or GitHub Actions workflows in the repository.
5. **In-Memory WebSocket Room & Analytics State:** `SessionConnectionManager` (`connection_manager.py`) and `SessionAnalyticsManager` (`analytics_service.py`) store active room sockets and in-progress 60s buckets in single-process Python memory, meaning horizontal multi-worker scaling would require Redis/pub-sub.
6. **Lint Warnings & Unpinned Backend Dependencies:** `oxlint` reports 62 warnings (0 errors) in `frontend/`, and `backend/requirements.txt` does not pin package versions.

---

## 14. Interview Prep (10 Likely Technical Questions)

1. **How do you guarantee student video/biometrics never reach your backend?**
   *Answer:* MediaPipe Face Landmarker runs in-browser via WASM (`useFaceLandmarker.js`). Only 3 derived fields (`engagement_state`, `confusion_signal`, `confidence`) are sent over WebSocket, and `backend/app/routes/ws.py` enforces both exact key-set matching and a `FORBIDDEN_BIOMETRIC_FIELDS` blocklist.
2. **Why did you choose rule-based personal baseline calibration over your trained Random Forest/Logistic Regression models?**
   *Answer:* On the participant-disjoint DAiSEE holdout set ($N=60$), 91.7%–93.3% class imbalance caused Random Forest to score `0.4643` Macro F1 on Confusion (worse than the `0.4783` majority baseline) and Logistic Regression to produce 18 false alarms out of 55 calm students. Personal median + slow EMA (`alpha=0.02`) calibration adapts to each student's natural blink rate and posture.
3. **How do you prevent noisy single-frame predictions from flickering on the teacher's dashboard?**
   *Answer:* Two layers: a 5-second rolling `TemporalBuffer` (`temporalBuffer.js`) and `InferenceStateMachine` (`inferenceStateMachine.js`), which requires `STATE_CONFIRMATION_WINDOWS = 2` consecutive matching windows before transitioning state.
4. **How does your system handle missing or occluded facial landmarks?**
   *Answer:* Feature extractors return `null` (never `0.0`) on invalid coordinates. `fusionFeatures.js` checks a `MIN_MODALITY_SAMPLES = 5` threshold per modality and dynamically renormalizes weights across remaining valid modalities, or gates to `UNCERTAIN` if all are invalid.
5. **How did you prevent data leakage in your ML pipeline?**
   *Answer:* `DAiSEEConfig.extract_participant_id()` parses the 6-digit subject ID from clip names, and `verify_participant_split_disjointness()` (`ml/preprocessing/daisee_loader.py`) asserts empty intersections across Train (69 subjects), Validation (19), and Test (21).
6. **How do you prevent a student from joining the same active session twice while keeping historical attendance records?**
   *Answer:* MongoDB has a partial unique index on `participants` for `(session_id, student_id)` filtered by `{"status": "joined"}` (`backend/app/core/database.py`). When a student leaves (`status: "left"`), they can rejoin later without violating uniqueness.
7. **How is telemetry aggregated and stored without bloating MongoDB?**
   *Answer:* `SessionAggregator` (`analytics_service.py`) debounces emits `<250ms`, aggregates samples into 60-second buckets, flushes completed buckets to `session_analytics_buckets` with a 90-day MongoDB TTL index, and writes a permanent `session_analytics_summaries` document on session end.
8. **How do you handle WebRTC signaling race conditions in classroom voice and screen sharing?**
   *Answer:* Both `useClassroomVoice.js` and `useScreenShare.js` buffer incoming ICE candidates in a `Map` until `remoteDescription` is set, and `connectWithViewer` checks `signalingState === 'have-local-offer'` for idempotency.
9. **How does your WebSocket client handle dropped connections vs. auth/session rejections?**
   *Answer:* `useSessionWebSocket.js` uses exponential backoff (1s–10s with jitter, max 5 retries) and a `generationRef` token to ignore stale socket events, but immediately enters `'failed'` without retrying on `1008` policy violations or `session_ended` events.
10. **What are the biggest scaling bottlenecks in the current architecture?**
    *Answer:* (1) `SessionConnectionManager` and `SessionAnalyticsManager` hold active rooms and current-minute buckets in single-process Python memory (preventing multi-worker horizontal scaling without Redis), and (2) WebRTC voice/screen-share uses a client-side P2P mesh without an SFU or TURN server.
