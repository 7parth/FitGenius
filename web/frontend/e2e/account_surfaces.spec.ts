import { test, expect } from './fixtures'

const user = {
  id: 'user-1',
  email: 'surfaces@example.com',
  display_name: 'Surfaces Tester',
  role: 'user',
  is_active: true,
  is_verified: false,
  created_at: '2026-11-01T09:00:00+00:00',
  onboarding_completed: true,
}

const profile = {
  user_id: 'user-1',
  age: 30,
  gender: 'female',
  height_cm: 170,
  weight_kg: 68,
  fitness_level: 'beginner',
  primary_goal: 'general',
  workout_frequency_per_week: 3,
  preferred_duration_minutes: 40,
  preferred_exercise_types: [],
  available_equipment: ['bodyweight'],
  training_location: 'home',
  onboarding_completed: true,
  onboarding_last_step: 5,
}

/** Seed the persisted auth store so protected routes render without a login round-trip. */
async function signIn(page: import('@playwright/test').Page) {
  await page.addInitScript(
    (state) => {
      window.localStorage.setItem('fitgenius-auth', JSON.stringify({ state, version: 0 }))
    },
    { user, accessToken: 'test-access-token', refreshToken: 'test-refresh-token', isAuthenticated: true },
  )
}

async function mockEmptyBackend(page: import('@playwright/test').Page) {
  await page.route('**/api/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
  )
}

test('nutrition page logs and deletes a meal and refreshes the macro totals', async ({ page }) => {
  await signIn(page)
  await mockEmptyBackend(page)

  const goal = {
    id: 'goal-1',
    user_id: 'user-1',
    target_calories: 2200,
    target_protein_g: 140,
    target_carbs_g: 220,
    target_fat_g: 65,
    dietary_preference: 'anything',
  }
  let summary = {
    log_date: '2026-11-07',
    total_calories: 0,
    total_protein_g: 0,
    total_carbs_g: 0,
    total_fat_g: 0,
    goal,
    logs: [] as Record<string, unknown>[],
  }

  await page.route('**/api/nutrition/today**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(summary) }),
  )
  await page.route('**/api/nutrition/log', (route) => {
    const body = route.request().postDataJSON()
    summary = {
      ...summary,
      total_calories: summary.total_calories + body.calories,
      total_protein_g: summary.total_protein_g + body.protein_g,
      total_carbs_g: summary.total_carbs_g + body.carbs_g,
      total_fat_g: summary.total_fat_g + body.fat_g,
      logs: [
        ...summary.logs,
        {
          id: 'meal-1',
          user_id: 'user-1',
          log_date: summary.log_date,
          meal_type: body.meal_type,
          name: body.name,
          calories: body.calories,
          protein_g: body.protein_g,
          carbs_g: body.carbs_g,
          fat_g: body.fat_g,
          created_at: '2026-11-07T08:15:00+00:00',
        },
      ],
    }
    return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(summary.logs[0]) })
  })
  await page.route('**/api/nutrition/log/*', (route) => {
    summary = { ...summary, total_calories: 0, total_protein_g: 0, total_carbs_g: 0, total_fat_g: 0, logs: [] }
    return route.fulfill({ status: 204, body: '' })
  })

  await page.goto('/nutrition')
  await expect(page.getByRole('heading', { name: 'Nutrition & macros' })).toBeVisible()
  await expect(page.getByText('No meals logged for this day')).toBeVisible()

  await page.getByRole('button', { name: '+ Log meal' }).click()
  await expect(page.getByRole('dialog', { name: 'Log a meal' })).toBeVisible()
  await page.getByPlaceholder('e.g. Chicken and rice bowl').fill('Oatmeal and berries')
  await page.getByLabel('Calories (kcal)').fill('520')
  await page.getByLabel('Protein (g)').fill('40')
  await page.getByLabel('Carbohydrates (g)').fill('45')
  await page.getByLabel('Fat (g)').fill('18')
  await page.getByRole('button', { name: 'Save meal' }).click()

  await expect(page.getByRole('dialog', { name: 'Log a meal' })).toBeHidden()
  await expect(page.getByText('Oatmeal and berries')).toBeVisible()
  await expect(page.getByText('520 kcal · 40g protein · 45g carbs · 18g fat')).toBeVisible()

  await page.getByRole('button', { name: 'Delete Oatmeal and berries' }).click()
  await expect(page.getByText('No meals logged for this day')).toBeVisible()
})

test('notification bell shows unread items and clears them with mark all read', async ({ page }) => {
  await signIn(page)
  await mockEmptyBackend(page)

  let notifications = [
    {
      id: 'notification-1',
      user_id: 'user-1',
      notification_type: 'streak_milestone',
      title: 'Three day streak',
      body: 'Keep the cadence going.',
      is_read: false,
      created_at: '2026-11-07T07:00:00+00:00',
    },
    {
      id: 'notification-2',
      user_id: 'user-1',
      notification_type: 'achievement_unlocked',
      title: 'First workout badge',
      body: 'Bronze badge unlocked.',
      is_read: false,
      created_at: '2026-11-06T18:00:00+00:00',
    },
  ]

  await page.route('**/api/notifications/unread-count', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ unread_count: notifications.filter((item) => !item.is_read).length }),
    }),
  )
  await page.route('**/api/notifications?**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: notifications,
        total: notifications.length,
        page: 1,
        page_size: 20,
        unread_count: notifications.filter((item) => !item.is_read).length,
      }),
    }),
  )
  await page.route('**/api/notifications/read-all', (route) => {
    notifications = notifications.map((item) => ({ ...item, is_read: true }))
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ updated: 2 }) })
  })
  await page.route('**/api/nutrition/today**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        log_date: '2026-11-07',
        total_calories: 0,
        total_protein_g: 0,
        total_carbs_g: 0,
        total_fat_g: 0,
        goal: {
          id: 'goal-1',
          user_id: 'user-1',
          target_calories: 2200,
          target_protein_g: 140,
          target_carbs_g: 220,
          target_fat_g: 65,
          dietary_preference: 'anything',
        },
        logs: [],
      }),
    }),
  )

  await page.goto('/nutrition')
  const bell = page.getByRole('button', { name: 'Notifications (2 unread)' })
  await expect(bell).toBeVisible()

  await bell.click()
  await expect(page.getByText('Three day streak')).toBeVisible()
  await expect(page.getByText('2 new')).toBeVisible()

  await page.getByRole('button', { name: 'Mark all read' }).click()
  await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mark all read' })).toHaveCount(0)
})

test('coach studio sends a message, renders the reply, and lists the conversation', async ({ page }) => {
  await signIn(page)
  await mockEmptyBackend(page)

  let conversations: Record<string, unknown>[] = []
  const sent: { content: string; conversation_id: string | null }[] = []
  await page.route('**/api/progress/records', route => route.fulfill({ json: [] }))
  await page.route('**/api/nutrition/logs/recent', route => route.fulfill({ json: [] }))
  await page.route('**/api/nutrition/today**', route => route.fulfill({
    json: { total_calories: 900, total_water_ml: 700, goal: { target_calories: 1800, target_water_ml: 2000 } },
  }))

  await page.route('**/api/profile/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(profile) }),
  )
  await page.route('**/api/coach/engine', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        framework: 'LangChain',
        provider: 'groq',
        model: 'openai/gpt-oss-120b',
        active: true,
        status: 'healthy',
        description: 'Groq is configured on the server.',
      }),
    }),
  )
  await page.route('**/api/coach/conversations', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(conversations) }),
  )
  await page.route('**/api/coach/conversations/*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: 'conv-1',
        title: 'Knee-friendly squat',
        message_count: 2,
        created_at: '2026-11-07T08:00:00+00:00',
        last_message_at: '2026-11-07T08:01:00+00:00',
        messages: [
          { role: 'user', content: 'Help me squat with knee pain', ts: '2026-11-07T08:00:00+00:00' },
          { role: 'assistant', content: 'Start with a box squat.', ts: '2026-11-07T08:01:00+00:00' },
        ],
      }),
    }),
  )
  await page.route('**/api/coach/message', (route) => {
    sent.push(route.request().postDataJSON())
    conversations = [
      {
        id: 'conv-1',
        title: 'Knee-friendly squat',
        message_count: 2,
        last_message_at: '2026-11-07T08:01:00+00:00',
        created_at: '2026-11-07T08:00:00+00:00',
      },
    ]
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        conversation_id: 'conv-1',
        reply: '### Workout Overview\n- **Duration:** 30 min\n- **Frequency:** Twice weekly\n\n**Knee-friendly option**\n- 3 sets x 10 reps box squats with a controlled descent',
        conversation_title: 'Knee-friendly squat',
        engine: 'groq',
        model: 'openai/gpt-oss-120b',
      }),
    })
  })
  await page.route('**/api/wearables/data**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) }),
  )
  await page.route('**/api/workouts/history**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ items: [], total: 0, page: 1, page_size: 3, pages: 0 }),
    }),
  )

  await page.goto('/coach')
  await expect(page.getByRole('heading', { name: 'Your AI Coach' })).toBeVisible()
  await expect(page.getByLabel('50% of today’s calorie target logged')).toBeVisible()
  await page.getByRole('button', { name: 'Session telemetry log' }).click()
  await expect(page.getByRole('dialog').getByText(/groq · openai.*healthy/i)).toBeVisible()
  await page.getByRole('button', { name: 'Close modal' }).click()

  const draft = page.getByRole('textbox', { name: 'Message Coach FitGenius' })
  await draft.fill('Help me squat')
  await draft.press('Shift+Enter')
  await draft.pressSequentially('with knee discomfort')
  await expect(draft).toHaveValue('Help me squat\nwith knee discomfort')
  await draft.press('Enter')
  await expect(page.getByText('Knee-friendly option')).toBeVisible()
  await expect(page.locator('.coach-metrics dd')).toHaveText(['30 min', 'Twice weekly'])
  await expect(page.getByText('3 sets x 10 reps box squats with a controlled descent')).toHaveCount(1)
  await expect(page.getByRole('link', { name: 'Open workout planner' })).toHaveAttribute('href', '/workout/recommend')
  expect(sent[0]).toEqual({ content: 'Help me squat\nwith knee discomfort', conversation_id: null })

  await page.getByRole('button', { name: 'Conversation history' }).click()
  const dialog = page.getByRole('dialog', { name: 'Conversation history' })
  await expect(dialog.getByText('2 messages')).toBeVisible()
  await dialog.getByRole('button', { name: /Knee-friendly squat.*2 messages/ }).click()
  await expect(page.getByText('Start with a box squat.')).toBeVisible()
  await draft.fill('How many sets?')
  await draft.press('Enter')
  await expect(page.getByText('Knee-friendly option')).toBeVisible()
  expect(sent[1].conversation_id).toBe('conv-1')
  await page.getByRole('button', { name: 'New chat', exact: true }).click()
  await expect(page.getByLabel('Coach reply', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Build a warm-up' }).click()
  await expect(page.getByText('Knee-friendly option')).toBeVisible()
  expect(sent[2].conversation_id).toBeNull()
})

test('profile page saves basic info, exports data, and guards account deletion', async ({ page }) => {
  await signIn(page)
  await mockEmptyBackend(page)

  let basicPayload: Record<string, unknown> | undefined

  await page.route('**/api/profile/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(profile) }),
  )
  await page.route('**/api/profile/basic', (route) => {
    basicPayload = route.request().postDataJSON()
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ...profile, ...basicPayload }),
    })
  })
  await page.route('**/api/profile/export', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Content-Disposition': 'attachment; filename="fitgenius_user_data.json"' },
      body: JSON.stringify({ user_account: { email: 'surfaces@example.com' } }),
    }),
  )

  await page.goto('/settings/profile')
  await expect(page.getByRole('heading', { name: 'Profile', exact: true })).toBeVisible()
  await expect(page.getByText('surfaces@example.com')).toBeVisible()

  await page.getByLabel('Age').fill('34')
  await page.locator('form').first().getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Saved!')).toBeVisible()
  expect(basicPayload?.age).toBe(34)

  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export My Data (JSON)' }).click()
  expect((await download).suggestedFilename()).toBe('fitgenius_user_data.json')

  const deleteButton = page.getByRole('button', { name: 'Delete my account permanently' })
  await expect(deleteButton).toBeDisabled()
  await page.getByLabel('I understand this permanently deletes my account and all of my fitness data.').check()
  await page.getByLabel('Current password').fill('SurfacesPass1')
  await expect(deleteButton).toBeEnabled()
})

test('pose tracker displays camera angle, CANT CHECK before start, and zero-rep guard', async ({ page }) => {
  await signIn(page)
  await mockEmptyBackend(page)

  await page.route('**/api/exercises**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        items: [
          { id: 'ex-1', name: 'Bodyweight Squat', pose_model_key: 'squat', equipment_required: ['bodyweight'] },
          { id: 'ex-2', name: 'Push-Up', pose_model_key: 'push_up', equipment_required: ['bodyweight'] },
        ],
      }),
    }),
  )
  await page.route('**/api/pose/sessions/history', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }),
  )

  await page.goto('/workout/pose')
  await expect(page.getByRole('heading', { name: 'Pose Tracker' })).toBeVisible()
  await expect(page.getByText('Camera setup before starting')).toBeVisible()
  await expect(page.getByText('Side or 45° angle — head to ankles visible').first()).toBeVisible()
  await expect(page.getByText("CAN'T CHECK")).toBeVisible()

  await page.getByLabel('Select exercise').selectOption('push_up')
  await expect(page.getByText('Side view — head, hips, knees, and wrists visible').first()).toBeVisible()

  await page.getByRole('button', { name: 'Save Set 1' }).click()
  await expect(page.getByText(/No reps were counted in this set/i)).toBeVisible()
})

test('stitch screens render live dashboard, progress, and wearable recovery surfaces', async ({ page }) => {
  await signIn(page)
  await mockEmptyBackend(page)

  let wearables: Record<string, unknown>[] = []
  await page.route('**/api/progress/summary', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        total_sessions: 14,
        total_duration_minutes: 620,
        total_volume_kg: 18400,
        total_calories: 5200,
        avg_session_duration_minutes: 44,
        sessions_this_week: 3,
        sessions_this_month: 11,
        current_streak_days: 5,
      }),
    }),
  )
  await page.route('**/api/progress/history**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        metric: 'volume',
        period: '30d',
        data: [{ date: '2026-11-01', value: 2400 }],
      }),
    }),
  )
  await page.route('**/api/progress/records', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([
        {
          exercise_id: 'ex-1',
          exercise_name: 'Barbell Squat',
          record_weight_kg: 100,
          record_reps: 5,
          achieved_at: '2026-11-05T12:00:00Z',
        },
      ]),
    }),
  )
  await page.route('**/api/progress/activity-calendar**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ year: 2026, data: [] }),
    }),
  )
  await page.route('**/api/nutrition/today**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        log_date: '2026-11-07',
        total_calories: 1400,
        total_protein_g: 95,
        total_carbs_g: 140,
        total_fat_g: 42,
        goal: { target_calories: 2200, target_protein_g: 150, target_carbs_g: 220, target_fat_g: 70, dietary_preference: 'balanced' },
        logs: [],
      }),
    }),
  )
  await page.route('**/api/gamification/summary', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ total_points: 450, points_to_next_level: 150, level: 3, current_streak_days: 5 }),
    }),
  )
  await page.route('**/api/wearables/data**', async (route) => {
    if (route.request().method() === 'POST') {
      const body = route.request().postDataJSON()
      const created = { id: 'w-1', ...body, fatigue_level: 'NORMAL' }
      wearables = [created, ...wearables]
      return route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify(created) })
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(wearables) })
  })
  await page.route('**/api/wearables/fatigue', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        fatigue_level: wearables.length ? 'NORMAL' : null,
        recommendation_note: wearables.length ? 'Recovered and ready to train.' : 'No wearable readings yet.',
      }),
    }),
  )

  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: /Welcome back, Surfaces/i })).toBeVisible()
  await expect(page.getByText('Workouts This Week')).toBeVisible()
  await expect(page.getByText('Nutrition Today')).toBeVisible()
  await expect(page.getByText('Pose Tracker Studio')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Activity Tracking' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Training Progress' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Heart Rate' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Readiness' })).toBeVisible()
  await page.getByRole('tab', { name: 'side' }).click()
  await expect(page.getByText('Knee Depth')).toBeVisible()

  await page.goto('/progress')
  await expect(page.getByRole('heading', { name: /Progress & Telemetry/i })).toBeVisible()
  await expect(page.getByText('Barbell Squat')).toBeVisible()
  await expect(page.getByText('18,400 kg')).toBeVisible()

  await page.goto('/wearables')
  await expect(page.getByRole('heading', { name: /Wearables & Recovery/i })).toBeVisible()
  await page.getByLabel('Resting HR (bpm)').fill('55')
  await page.getByLabel('HRV (ms)').fill('74')
  await page.getByLabel('Recovery (0-100)').fill('91')
  await page.getByRole('button', { name: 'Save Wearable Reading' }).click()
  await expect(page.getByText('91%').first()).toBeVisible()
})
