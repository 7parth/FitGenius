# FitGenius — Precision Bio-AI Fitness & Wellness Platform

**FitGenius** is a full-stack, accessible, AI-powered fitness and wellness web platform that combines personalized workout recommendations, real-time browser computer-vision form tracking, conversational AI coaching, nutrition/macro tracking, wearable recovery analytics, and gamification.

> **Current Active Scope:** The production-ready web application in `web/` (React + FastAPI + Supabase PostgreSQL). An earlier Expo React Native prototype in `fitgenius/` is intentionally deferred until web deployment is finalized.

---

## 1. What FitGenius Does (Core Capabilities)

1. **5-Step Personalized Onboarding & Accessibility Profiling**
   * Collects demographics, fitness level (`beginner` / `intermediate` / `advanced`), primary goal (`weight_loss`, `muscle_gain`, `endurance`, `flexibility`, `general`), training location/equipment, and accessibility needs (visual, hearing, mobility preferences) without treating disability info as a medical diagnosis.
2. **3-Stage Hybrid Workout Recommendation Engine**
   * Automatically adapts based on user history, equipment, accessibility filters, and wearable fatigue level (`NORMAL` / `REDUCED` / `RECOVERY`):
     * **Stage 1 — Rule-Based (< 3 sessions):** Cold-start matching against goals, difficulty, equipment, and accessibility exclusions.
     * **Stage 2 — Content-Based (3–19 sessions):** Preference-vector scoring across exercise categories and primary muscle groups, with a novelty bonus for unseen exercises.
     * **Stage 3 — ML Hybrid (20+ sessions):** Collaborative filtering via `scikit-learn` **`TruncatedSVD`** trained on a `log1p`-scaled user × exercise interaction matrix, with automatic fallback to Stage 2 if the model artifact has not yet been trained.
3. **Live Workout Player & Progress Analytics**
   * Template-based or recommendation-driven workouts with live timer, set/rep/weight/RPE logging, exercise swapping, session completion/abandonment, personal records, 7d/30d/90d/1y charts, and activity calendar.
4. **Real-Time Browser Computer Vision Pose Studio**
   * Runs **100% client-side in the browser** via `@mediapipe/pose` (33-keypoint skeletal tracking) and WebRTC camera stream—no raw video leaves the device.
   * Supports 5 exercises (`squat`, `push_up`, `bicep_curl`, `shoulder_press`, `lunge`) with joint-angle rep counting, confidence scoring, rest timer, optional **Web Speech API** voice cues, and backend persistence of set scores/reps/feedback.
5. **AI Fitness Coach ("Coach Genesis")**
   * Persistent multi-turn conversations enriched with user profile, wearable biosensors (HRV, resting HR, sleep, recovery score), and recent workout context.
   * Server-side provider chain: **LangChain + Groq** (primary) → **OpenAI** (fallback) → **Contextual Biometric Simulator** (offline fallback).
   * Supports Markdown/GFM replies, quick prompts, text/CSV/JSON attachment drafts, and Web Speech voice input/output.
6. **AI Nutrition & Macro Planner**
   * Daily calorie, protein, carbohydrate, and fat tracking against customizable goals and dietary preferences (`anything`, `vegetarian`, `vegan`, `keto`, `paleo`, `high_protein`).
   * Curated meal/recipe suggestions with filters (`High protein`, `Low carb`, `≤20 min`) and 1-click meal logging.
   * Packaged-food **barcode lookup** via the public **Open Food Facts API**.
7. **Wearable Telemetry & Fatigue Recovery**
   * Logs manual/device metrics (steps, active calories, resting/avg/max HR, HRV, sleep hours/quality, recovery score) and computes weighted fatigue state (`NORMAL` / `REDUCED` / `RECOVERY`) that directly adjusts workout recommendation intensity.
8. **Gamification, Real-Time Notifications & Admin Suite**
   * **Gamification:** Points (`base(difficulty) × duration_multiplier × streak_multiplier`), levels, streaks, unlockable achievements, PostgreSQL-backed leaderboard (never exposes user emails), and community challenges.
   * **Notifications:** Persisted notification center with unread badge polling, category icons, mark-read/mark-all-read, and delete.
   * **Admin Dashboard:** Role-protected (`admin`) user management, exercise catalog CRUD, challenge creation, platform stats, and on-demand `TruncatedSVD` model retraining.
9. **GDPR Privacy & Accessibility (WCAG 2.1 AA)**
   * **Personal Data Export:** Machine-readable JSON download (`GET /api/profile/export`) covering account, profile, accessibility settings, workouts, nutrition, coach threads, notifications, wearables, and achievements.
   * **Permanent Account Deletion:** Password-confirmed purge (`DELETE /api/profile/account`) deleting all owned rows in FK-safe order while retaining a single non-identifying `account_deleted` audit record.
   * **WCAG 2.1 AA:** High-contrast theme, font scaling (`sm`/`md`/`lg`/`xl`), reduced motion, simplified UI mode, skip-to-main link, visible 2px focus rings, `Escape`-dismissible dialogs/drawers, and screen-reader-friendly ARIA markup.

---

## 2. System Architecture

```mermaid
flowchart LR
    User["Browser / PWA<br/>(React 18 + Vite + MediaPipe + Web Speech)"]

    subgraph Edge["Production Reverse Proxy"]
        Nginx["Nginx 1.27<br/>(SPA static assets + /api proxy)"]
    end

    subgraph Backend["FastAPI Backend (Python 3.11)"]
        API["13 REST Routers<br/>(JWT Auth, RBAC, SlowAPI Rate Limits)"]
        ML["ML & Services<br/>(Rule/Content/TruncatedSVD, Fatigue, Gamification)"]
        Coach["AI Coach Orchestrator<br/>(LangChain Groq -> OpenAI -> Simulator)"]
    end

    subgraph External["Managed Services & External APIs"]
        DB[("Supabase PostgreSQL<br/>(22 tables via SQLAlchemy + Alembic)")]
        Groq["Groq LPU / OpenAI APIs<br/>(Server-side keys only)"]
        OFF["Open Food Facts API<br/>(Barcode nutrition lookup)"]
    end

    User -->|HTTPS / Same-Origin| Nginx
    User -->|Barcode lookup| OFF
    Nginx -->|/api/*| API
    API --> ML
    API --> Coach
    API -->|SQLAlchemy ORM + SSL| DB
    Coach -->|Server-side inference| Groq
```

---

## 3. Complete Technology Stack (Everything Used)

### Frontend (`web/frontend/`)

| Category                                | Technology / Package                                                                                                                     | Version                                          | Purpose                                                                       |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------- |
| **Framework & Language**          | React, React DOM, TypeScript                                                                                                             | `18.3.1`, `5.6.3`                            | Component UI & strict static typing                                           |
| **Build & PWA**                   | Vite, `vite-plugin-pwa`, `workbox-window`                                                                                            | `5.4.10`, `0.21.1`, `7.3.0`                | Fast bundling, offline app shell, service worker caching                      |
| **Styling & Design**              | Tailwind CSS, PostCSS, Autoprefixer, `clsx`, `tailwind-merge`, Stitch dark tokens (`Outfit`, `Inter`, Material Symbols Outlined) | `3.4.14`                                       | Responsive dark telemetry UI + high-contrast/font-scale themes                |
| **Routing & State**               | `react-router-dom`, Zustand (`persist`), TanStack React Query                                                                        | `6.27.0`, `5.0.1`, `5.60.5`                | Lazy-loaded routes, persisted auth/accessibility stores, server-state caching |
| **Forms & Validation**            | `react-hook-form`, `@hookform/resolvers`, `zod`                                                                                    | `7.53.1`, `3.9.1`, `3.23.8`                | Schema-validated onboarding, auth, profile, and admin forms                   |
| **HTTP Client**                   | `axios`                                                                                                                                | `1.7.7`                                        | JWT attachment + automatic single-use refresh-token rotation on `401`       |
| **Data Visualization & Motion**   | `recharts`, `framer-motion`, `lucide-react`, `date-fns`                                                                          | `2.13.3`, `11.11.17`, `0.460.0`, `4.1.0` | Progress/wearable charts, animations, icons, date formatting                  |
| **Computer Vision (Client-Side)** | `@mediapipe/pose`, `@mediapipe/camera_utils`, `@mediapipe/drawing_utils`                                                           | `0.5.x`, `0.3.x`                             | Real-time 33-landmark pose estimation & rep counting in browser               |
| **Markdown & Voice**              | `react-markdown`, `remark-gfm`, Web Speech API (`SpeechRecognition` / `speechSynthesis`)                                         | `10.1.0`, `4.0.1`                            | Rich AI Coach Markdown rendering + hands-free voice cues/input                |
| **Testing & Linting**             | Playwright (`@playwright/test`), Vitest, Testing Library, ESLint 9 (`eslint.config.js`), `typescript-eslint`, Prettier             | `1.63.0`, `2.1.4`, `9.13.0`                | E2E browser journeys, unit/DOM tests, flat-config linting                     |

### Backend (`web/backend/`)

| Category                           | Technology / Package                                                                        | Version                                                           | Purpose                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| **Web Framework**            | FastAPI, Uvicorn (`[standard]`), Gunicorn (prod), `python-multipart`                    | `0.115.0`, `0.30.6`                                           | Async REST API (`13` routers under `/api/*`)                                                      |
| **Validation & Settings**    | Pydantic, `pydantic-settings`, `email-validator`, `python-dotenv`                     | `2.9.2`, `2.5.2`, `2.2.0`                                   | Request/response schemas & shared `web/.env` loading + startup validation                           |
| **Database & Migrations**    | SQLAlchemy ORM, Alembic, `psycopg2-binary`, **Supabase PostgreSQL**                 | `2.0.35`, `1.13.3`, `2.9.9`                                 | Sole runtime persistence (SSL-enforced); 5 versioned migrations (`001`–`005`)                    |
| **Auth & Security**          | `bcrypt`, `python-jose[cryptography]`, `slowapi`                                      | `5.0.0`, `3.3.0`, `0.1.9`                                   | SHA-256 pre-hashed bcrypt passwords, HS256 JWTs, single-use refresh rotation, RBAC, IP rate limiting  |
| **AI & Machine Learning**    | `langchain-groq`, `langchain-core`, `openai`, `scikit-learn`, `numpy`, `pandas` | `1.1.3`, `1.6.5`, `1.51.2`, `1.5.2`, `2.1.1`, `2.2.3` | Coach Genesis LLM routing (Groq primary / OpenAI fallback) & `TruncatedSVD` collaborative filtering |
| **HTTP & Testing / Quality** | `httpx`, `pytest`, `pytest-asyncio`, `ruff`, `black`                              | `0.27.2`, `8.3.3`, `0.7.0`, `24.10.0`                     | Deployment smoke checks, 112-test suite, linting & formatting                                         |

### Infrastructure, DevOps & CI/CD

* **Containerization:** Docker + Docker Compose (`web/docker-compose.yml` for dev; `web/docker-compose.prod.yml` with multi-stage `Dockerfile.prod` running Gunicorn + Uvicorn workers and Nginx `1.27-alpine`).
* **No Redis / Local Postgres Runtime:** Redis and local Postgres containers were intentionally removed; all persistence, leaderboards, and refresh-token revocation live in **Supabase PostgreSQL**, and rate limiting is process-local via SlowAPI.
* **CI/CD (`.github/workflows/ci.yml`):** Automated GitHub Actions pipeline on `master` running:
  1. **Backend job:** Disposable PostgreSQL 16 service → `ruff check .` → `black --check .` → `py_compile` → `alembic upgrade head` & head verification → `pytest tests/`.
  2. **Frontend job:** `npx tsc --noEmit` → `npm run lint` → `npm run build`.
  3. **E2E job:** Playwright Chromium tests (`core_journey.spec.ts`, `account_surfaces.spec.ts`, plus public/accessibility/PWA smoke checks).
  4. **Docker job (on push to `master`):** Builds production backend and frontend images.

---

## 4. Database Schema (Supabase PostgreSQL — 22 Tables)

Managed exclusively via Alembic (`001_initial_schema.py` through `005_account_deleted_audit_action.py`):

* **Identity & Settings:** `users`, `user_profiles`, `accessibility_profiles`, `revoked_refresh_tokens`, `audit_logs`
* **Exercises & Workouts:** `exercises`, `workout_templates`, `workout_template_exercises`, `workout_sessions`, `workout_session_exercises`, `exercise_performances`
* **AI & Recommendations:** `recommendations`, `ai_conversations`
* **Nutrition:** `user_nutrition_goals`, `nutrition_logs`
* **Gamification & Social:** `achievements`, `user_achievements`, `user_gamification`, `challenges`, `challenge_participants`
* **Wearables & Notifications:** `wearable_data`, `notifications`

*Seeded reference catalog (`scripts/seed_data.py`):* **44 exercises**, **10 achievements**, and **15 workout templates**.

---

## 5. Backend API & Frontend Route Map

### Backend API Routers (`/api/*`)

| Prefix                   | Router Module          | Responsibilities                                                                                                   |
| ------------------------ | ---------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `/api/auth`            | `auth.py`            | Register, login, single-use refresh-token rotation, logout revocation, `/me`                                     |
| `/api/profile`         | `profile.py`         | Basic/fitness/accessibility profile, onboarding step state, GDPR JSON export, password-verified account deletion   |
| `/api/exercises`       | `exercises.py`       | Search/filter exercises (category, difficulty, equipment, muscle, pose support), alternatives, admin CRUD          |
| `/api/workouts`        | `workouts.py`        | Templates, start session (template or recommended plan), log sets, swap exercise, complete/abandon, history        |
| `/api/recommendations` | `recommendations.py` | Generate 3-stage personalized workout, latest plan, feedback rating, history                                       |
| `/api/pose`            | `pose.py`            | Persist MediaPipe set scores/reps/feedback & retrieve pose history                                                 |
| `/api/coach`           | `coach.py`           | Coach engine status, send message (Groq/OpenAI/sim), list/get/archive conversations                                |
| `/api/nutrition`       | `nutrition.py`       | Daily macro summary, log/delete meals, macro/diet goals, AI recipe ideas                                           |
| `/api/progress`        | `progress.py`        | Summary stats, metric time-series (`7d`/`30d`/`90d`/`1y`), exercise PRs, activity calendar                 |
| `/api/gamification`    | `gamification.py`    | Points/level/streak summary, achievements, PostgreSQL leaderboard, join/update challenges                          |
| `/api/wearables`       | `wearables.py`       | Log wearable telemetry, list readings, compute `NORMAL`/`REDUCED`/`RECOVERY` fatigue assessment              |
| `/api/notifications`   | `notifications.py`   | Paginated notifications, unread badge count, mark read/all read, delete                                            |
| `/api/admin`           | `admin.py`           | Platform metrics, user list/role/active updates with audit logs, challenge management, `TruncatedSVD` retraining |
| `/api/health`          | `main.py`            | API & live database connectivity check                                                                             |

### Frontend Pages (`web/frontend/src/pages/`)

* **Public / Auth:** `/login`, `/register`, `*` (`NotFoundPage`)
* **Onboarding:** `/onboarding` (5-step wizard)
* **Core App:** `/dashboard`, `/workout/recommend`, `/workout/session/:sessionId`, `/workout/summary/:sessionId`, `/workout/pose`, `/exercises`, `/exercises/:id`, `/nutrition`, `/coach`, `/progress`, `/wearables`, `/achievements`, `/leaderboard`, `/challenges`, `/settings/accessibility`, `/settings/profile`
* **Admin Only:** `/admin`, `/admin/users`, `/admin/exercises`, `/admin/challenges`

---

## 6. Security, Privacy & Accessibility Highlights

* **Authentication & Token Hygiene:** Short-lived access tokens (`15m`), rotated single-use refresh tokens (`7d`) with unique `jti` claims and PostgreSQL revocation (`revoked_refresh_tokens`), plus logout revocation.
* **Password Hashing:** SHA-256 pre-hash + `bcrypt` (handles passwords >72 bytes safely); enforces ≥8 chars with uppercase and numeric requirements.
* **Server-Only AI Keys:** `GROQ_API_KEY` and `OPENAI_API_KEY` exist only in backend environment config and never reach the browser bundle or API payloads.
* **Ownership & RBAC:** Every user-owned query filters by `current_user.id` (verified by cross-user negative tests); admin endpoints require `role == "admin"` and record `AuditLog` entries.
* **Startup & Production Guards:** Refuses non-Supabase or non-SSL `DATABASE_URL` values outside tests, rejects placeholder or `<64`-character `SECRET_KEY` in production, sets security headers (`X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, production HSTS, Nginx CSP), and masks raw DB errors in production health checks.
* **No XSS Sinks / Raw SQL:** Zero `dangerouslySetInnerHTML` usage; all database queries use SQLAlchemy ORM.

---

## 7. Repository Layout

```text
FitGenius/
├── .github/workflows/ci.yml      # GitHub Actions CI (backend, frontend, Playwright E2E, Docker)
├── PROJECT_OVERVIEW.md           # This shareable project overview
├── context/                      # Research papers, Stitch UI designs, and progress-tracker.md
├── fitgenius/                    # Deferred Expo React Native app (paused while web is primary)
└── web/
    ├── .env.example              # Environment template (Supabase Pooler, JWT, Groq, Vite API URL)
    ├── README.md                 # Developer setup, migrations, demo seeds, and release runbook
    ├── docker-compose.yml        # Local dev stack (backend + frontend)
    ├── docker-compose.prod.yml   # Production overrides (Gunicorn + Nginx)
    ├── backend/
    │   ├── alembic/versions/     # Migrations 001 through 005
    │   ├── app/
    │   │   ├── api/              # 13 FastAPI routers
    │   │   ├── core/             # Config, DB, security, deps, startup checks
    │   │   ├── ml/               # 3-stage recommendation engine + TruncatedSVD trainer
    │   │   ├── models/           # 22 SQLAlchemy ORM tables
    │   │   ├── schemas/          # Pydantic v2 schemas
    │   │   └── services/         # Coach, exercise, fatigue, gamification, wearable services
    │   ├── scripts/              # seed_data.py, seed_demo_data.py, seed_nutrition_demo.py, deploy_smoke.py
    │   └── tests/                # 112 pytest tests (auth, RBAC, ownership, deletion, ML, journeys)
    └── frontend/
        ├── e2e/                  # Playwright E2E specs (core journey, account surfaces, auth, a11y, PWA)
        ├── nginx.conf            # Production SPA + /api reverse proxy + CSP/gzip headers
        └── src/
            ├── components/       # AppLayout, Sidebar, NotificationBell, UI primitives
            ├── hooks/            # Web Speech API voice hook
            ├── lib/              # Axios client with token refresh interceptor
            ├── pages/            # All feature, onboarding, settings, and admin views
            └── store/            # Persisted Zustand auth & accessibility stores
```

---

## 8. Quick Start (Local Development)

1. **Configure Environment:** Copy `web/.env.example` to `web/.env`, set `DATABASE_URL` to your Supabase PostgreSQL **Session Pooler URI** (`?sslmode=require`), generate a 64+ char `SECRET_KEY`, and optionally set `GROQ_API_KEY`.
2. **Start Backend (`http://localhost:8000`):**
   ```sh
   cd web/backend
   .venv/bin/python3 -m alembic upgrade head
   .venv/bin/python3 scripts/seed_data.py
   .venv/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
   ```
3. **Start Frontend (`http://localhost:5173`):**
   ```sh
   cd web/frontend
   npm ci
   npm run dev
   ```
4. **Run Verification Suite:**
   * **Backend:** `cd web/backend && .venv/bin/ruff check . && .venv/bin/black --check . && .venv/bin/pytest tests/ -q` *(112 passed)*
   * **Frontend:** `cd web/frontend && npm run lint && npx tsc --noEmit && npm run build`
   * **E2E (Chromium):** `cd web/frontend && npx playwright test e2e/core_journey.spec.ts e2e/account_surfaces.spec.ts --project=chromium`
   * **Post-Deploy Smoke Check:** `cd web/backend && .venv/bin/python3 scripts/deploy_smoke.py --api-url <API_URL> --frontend-dist ../frontend/dist`
