# FitGenius onboarding implementation plan

## Journey and audit
The blueprint targets three to five minutes from registration to dashboard. Its phases cover discovery, backend foundation, the awakening, six chapters, rewards, motion, finalization, resume, testing and staged release. Completion is a profile write. Generating an AI plan is a subsequent dashboard action.

The web client uses React 18, Vite 5, React Router 6, Axios, Zustand, TanStack Query, Tailwind and Framer Motion. RegisterPage already enters /onboarding and LoginPage chooses it from the user's completion flag. App.tsx lazy loads the wizard outside AppLayout. The existing wizard holds answers in memory until completing with /api/profile/onboarding/complete. Profile settings, the planner and the dashboard already read these profile records.

FastAPI authenticates the web client with its own access and refresh tokens. SQLAlchemy owns PostgreSQL schema through Alembic. Supabase Auth and its schema live in the separate Expo app under fitgenius/. Migrating identities across these apps would affect existing accounts. Keep web requests scoped through get_current_active_user. Keep new tables private to the backend database role.

## Architecture and dependencies
1. Keep /onboarding as the single route. Render landing, measurement, mission, schedule, equipment, nutrition, editable review and reveal in one chapter shell. Preserve accessibility choices and existing profile editing.
2. Add one versioned draft per user. Keep chapter answers and progress together. Reuse user_profiles, accessibility_profiles, nutrition goals and user_gamification for completed preferences and XP.
3. Mount start, me, chapter save, validation, completion and status under /api/onboarding. Validate answers per chapter and serialize mutations per user. Award 100/150/150/150/100/200 points once. Existing completed accounts bypass onboarding.
4. Hydrate saved state before editing. Acknowledge each save before advancing. Keep failed submissions editable. The dashboard uses its current profile APIs. Do not put sensitive draft answers in analytics.
5. Produce chapter imagery before integrating scenes. Use responsive WebP, page-local CSS and reduced-motion overrides. See the visual storyboard.

## Acceptance and release
Use backend pytest with isolated test users for ownership, validation, retries, XP and profile materialization. Use Vitest and Playwright for registration, back/edit, reload, resume, completion, sign-in, touch sizes and reduced motion. Build the production bundle. Deploy the migration before the web client. Pilot with internal accounts before new registrations. Measure chapter completion and error rates without submitting answers to analytics.

Risks include legacy goal enums, separate identity stores, cached user flags, draft concurrency and older completed profiles. Reuse canonical enum values where compatible and retain detailed choices in the versioned draft. Test an existing completed user as well as a fresh registration.

An installation with Supabase Auth can also configure SUPABASE_AUTH_ISSUER and SUPABASE_AUTH_PUBLIC_JWKS with the exact project issuer and its public signing-key set. Refresh these public keys during key rotation. The shared access-token dependency verifies the signature, audience, expiration, issuer and authenticated role, then resolves sub against users.id. Existing web registrations still use FastAPI credentials. External identities require a matching provisioned local ID; email is never used to link accounts.
