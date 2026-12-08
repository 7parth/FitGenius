# FitGenius Web

FitGenius Web is a React/Vite frontend and FastAPI backend. Supabase PostgreSQL is the only application database. The web app uses the backend's SQLAlchemy models and custom JWT authentication; it does not use the Expo app's Supabase Auth schema.

## Requirements

- A Supabase project with PostgreSQL enabled. Get a Session Pooler URI from **Supabase Dashboard → Connect**. Use the project pooler URI on IPv4-only hosts; URL-encode special characters in its password.
- Docker Compose for the containerized web app, or Python 3.11+ and Node.js 20+ for running services directly.
- Optional server-side Groq/OpenAI keys for live AI responses.

There is no local PostgreSQL or Redis service in the web runtime. Tests use an isolated SQLite database in-process; CI uses a disposable PostgreSQL service for migration checks.

## Configure

From `web/`, copy `.env.example` to `.env` and set:

- `DATABASE_URL`: required Supabase PostgreSQL Session Pooler URI with `sslmode=require`.
- `SECRET_KEY`: generate a unique secret with `python3 -c "import secrets; print(secrets.token_hex(64))"`. Production requires at least 64 characters and rejects the sample placeholder.
- `FRONTEND_URL`: production website origin, for example `https://fitgenius.example`.
- `GROQ_API_KEY` and/or `OPENAI_API_KEY`: optional, server-only provider credentials.
- `VITE_API_BASE_URL`: `/api` for the same-origin production proxy, or a full API base ending in `/api` when the API is hosted separately.

Never commit `.env`. The backend refuses to start outside tests unless `DATABASE_URL` points to Supabase PostgreSQL and enables SSL.

## Run for development

```sh
cd web
docker compose up --build
```

The backend applies pending Alembic migrations and runs the idempotent catalog seed script on development startup. The frontend is available at `http://localhost:5173`, and the API at `http://localhost:8000` (`/api/docs` while `DEBUG=true`). The database connection is always the Supabase URL from `.env`.

To run the frontend without Compose, start the backend on port 8000 and then:

```sh
cd web/frontend
npm ci
npm run dev
```

Vite proxies `/api` to the local backend when `VITE_API_BASE_URL` is unset.

## Database migrations and seed data

Migrations are Alembic-managed. Activate the backend virtual environment, then inspect the current revision or apply migrations from `web/backend/`:

```sh
cd web/backend
python -m alembic current
python -m alembic upgrade head
```

`DATABASE_URL` is loaded from `web/.env`; migrations connect directly to Supabase. The development Compose startup also runs `python scripts/seed_data.py`, which idempotently seeds public exercise, achievement, and workout-template catalog data. Do not run development Compose or demo seed scripts against production data.

### Food catalog and portion logging

Apply Alembic revision 011, then load the two USDA archives from the backend environment. Each dry run validates the pinned download and prints aggregate quality checks.

```sh
cd web/backend
python -m scripts.load_foods foundation --dry-run
python -m scripts.load_foods legacy --dry-run
python -m scripts.load_foods foundation
python -m scripts.load_foods legacy
```

In **Nutrition → Log meal**, search a food, select grams or a listed household measure, and review the portion before saving. Use **Create food** for a label or **Create recipe** for weighed ingredients and finished yield. Existing manual entries remain editable. The **Food data sources** page is available from Nutrition. [Data sources, refresh instructions, quality checks and limitations](backend/scripts/FOOD_SOURCES.md)

### Demo data for non-production environments

Demo records are never created automatically. Both scripts take an existing account by email, are idempotent, and are intended for a local or dedicated non-production project only:

```sh
cd web/backend
python scripts/seed_demo_data.py --email demo@example.com          # workout history, wearable rows, notifications, challenge
python scripts/seed_nutrition_demo.py --email demo@example.com --date 2026-11-07   # nutrition goal + sample meals
```

`seed_demo_data.py` only fills empty user-facing areas and leaves profile values and existing history untouched; `seed_nutrition_demo.py` keeps an existing nutrition goal and does not duplicate its sample meals for the chosen date. Neither script touches the public catalog tables. Verify the target account and `DATABASE_URL` first, and never point these scripts at the production project.

## Test and build

Activate the web Python environment and run from `web/`:

```sh
python -m pytest backend/tests -q
cd frontend
npm ci
npm run typecheck
npm run lint
npm run build
```

Backend tests use an in-memory SQLite test fixture. The CI migration job uses a disposable PostgreSQL service; neither is configured as the web application's runtime database.

Browser tests run against the production build (`npm run build && npm run preview`) with API responses mocked per spec:

```sh
npm run test:e2e -- --project=chromium
```

`e2e/core_journey.spec.ts` covers login → onboarding → recommendation → session → set log → completion, and `e2e/account_surfaces.spec.ts` covers nutrition logging, the notification popover, coach conversations, and profile save/export/deletion guards. Persistence for the same flows is covered by `backend/tests/test_user_journey.py` against the real API.

## Production release

Set production secrets and origins in the deployment environment. Build the frontend with `VITE_API_BASE_URL=/api` when it shares an origin with the backend proxy, or provide the full API URL ending in `/api` for a separate API origin.

Apply migrations as an explicit release step **before** bringing up application containers:

```sh
cd web
docker compose -f docker-compose.yml -f docker-compose.prod.yml \
  run --rm --no-deps backend alembic upgrade head
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

Check the migration revision and `GET /api/health` after deployment. Run the post-deployment smoke check from `web/backend` with the deployed API URL and the built bundle:

```sh
cd web/backend
python scripts/deploy_smoke.py --api-url https://fitgenius.example/api --frontend-dist ../frontend/dist
```

It verifies production settings (secret length, non-placeholder key), Supabase connectivity, the Alembic head, API health, and that the built frontend calls the expected API base URL. Warnings do not fail the run; any `FAIL` exits non-zero.

Supabase backups and restore/PITR availability depend on the project's plan and settings: configure backups in Supabase and rehearse a restore to a separate project before storing production data. Keep the previous application image available for rollback; database downgrade scripts are not a substitute for a tested backup.

The web schema is Alembic-managed; revision `005` adds the account-deletion audit action. The initial migration added schema and public seed catalogs only; it did not import historical local users or workout records. Verify the live revision with `python -m alembic current` before and after a release.
