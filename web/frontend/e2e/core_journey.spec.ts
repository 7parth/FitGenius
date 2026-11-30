import { test, expect } from './fixtures'

test('authenticated user generates a plan, logs a workout, and reaches the summary', async ({ page }) => {
  const plan = {
    id: 'recommendation-1',
    stage: 'rule_based',
    confidence_score: 0.65,
    payload: {
      rationale: 'A strength plan based on the selected profile and targets.',
      estimated_duration_minutes: 45,
      adjustments: { intensity_modifier: 1, fatigue_level: 'NORMAL' },
      exercises: [{
        exercise_id: 'exercise-1',
        name: 'Push-Up',
        category: 'strength',
        difficulty: 'beginner',
        sets: 1,
        reps: 10,
        duration_seconds: null,
        rest_seconds: 60,
        supports_pose_analysis: false,
      }],
    },
  }

  const exercise = {
    id: 'exercise-1',
    name: 'Push-Up',
    slug: 'push-up',
    description: 'A bodyweight pushing exercise.',
    category: 'strength',
    difficulty: 'beginner',
    primary_muscles: ['chest'],
    secondary_muscles: ['triceps'],
    equipment_required: [],
    is_bodyweight: true,
    instructions: [],
    tips: [],
    video_url: null,
    thumbnail_url: null,
    default_sets: 1,
    default_reps: 10,
    default_duration_seconds: null,
    rest_seconds: 60,
    calories_per_minute: null,
    accessibility_categories: [],
    contraindications: [],
    alternative_exercise_ids: [],
    supports_pose_analysis: false,
    pose_model_key: null,
    is_active: true,
  }

  let session = {
    id: 'session-1',
    user_id: 'user-1',
    template_id: null,
    name: 'Muscle Gain Workout',
    status: 'in_progress',
    started_at: new Date().toISOString(),
    completed_at: null,
    duration_seconds: null,
    total_volume_kg: 0,
    total_calories: 0,
    notes: null,
    fatigue_level: 'NORMAL',
    points_earned: 0,
    exercises: [{
      id: 'session-exercise-1',
      exercise_id: 'exercise-1',
      order_index: 0,
      planned_sets: 1,
      planned_reps: 10,
      planned_duration_seconds: null,
      rest_seconds: 60,
      is_substituted: false,
      exercise,
      performances: [],
    }],
  }
  let startedPlan: Record<string, unknown> | undefined

  await page.route('**/api/**', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({}),
  }))
  await page.route('**/api/auth/login', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      access_token: 'test-access-token',
      refresh_token: 'test-refresh-token',
      token_type: 'bearer',
      user: {
        id: 'user-1',
        email: 'journey@example.com',
        display_name: 'Journey Tester',
        role: 'user',
        is_active: true,
        is_verified: false,
        created_at: new Date().toISOString(),
        onboarding_completed: false,
      },
    }),
  }))
  await page.route('**/api/recommendations/generate', route => route.fulfill({
    status: 201,
    contentType: 'application/json',
    body: JSON.stringify(plan),
  }))
  await page.route('**/api/recommendations/feedback', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(plan),
  }))
  await page.route('**/api/workouts/sessions/start', async route => {
    startedPlan = route.request().postDataJSON()
    await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(session) })
  })
  await page.route('**/api/workouts/sessions/session-1', route => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(session),
  }))
  await page.route('**/api/workouts/sessions/session-1/exercises/session-exercise-1/log', async route => {
    session = {
      ...session,
      total_volume_kg: 200,
      exercises: session.exercises.map(item => ({
        ...item,
        performances: [{
          id: 'performance-1',
          set_number: 1,
          reps_completed: 10,
          duration_seconds: null,
          weight_kg: 20,
          rpe: 8,
          pose_score: null,
          notes: null,
        }],
      })),
    }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(session) })
  })
  await page.route('**/api/workouts/sessions/session-1/complete', async route => {
    session = { ...session, status: 'completed', points_earned: 50, duration_seconds: 60 }
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(session) })
  })

  await page.goto('/login')
  await page.getByLabel(/email/i).fill('journey@example.com')
  await page.getByLabel('Password', { exact: true }).fill('JourneyPass1')
  await page.getByRole('button', { name: /sign in/i }).click()
  await expect(page).toHaveURL(/\/onboarding$/)

  await page.goto('/workout/recommend')
  await expect(page.getByText('Push-Up')).toBeVisible()
  await page.getByRole('button', { name: /start workout/i }).click()
  await expect(page).toHaveURL(/\/workout\/session\/session-1$/)
  expect(startedPlan?.exercises).toEqual([{
    exercise_id: 'exercise-1',
    sets: 1,
    reps: 10,
    rest_seconds: 60,
  }])

  await expect(page.getByRole('heading', { name: 'Push-Up' })).toBeVisible()
  await page.getByPlaceholder('10').fill('10')
  await page.getByPlaceholder('kg').fill('20')
  await page.getByRole('button', { name: 'Log', exact: true }).click()
  await expect(page.getByText('1 / 1 Sets')).toBeVisible()
  await page.getByRole('button', { name: /complete workout protocol/i }).click()
  await expect(page.getByRole('heading', { name: 'Workout Completed!' })).toBeVisible()
  await expect(page.getByText('1 sets completed')).toBeVisible()
})
