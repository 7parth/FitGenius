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
  await page.getByRole('button', { name: 'Manual entry' }).click()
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

test('catalog meal previews a weighed portion and saves only the selected quantity', async ({ page }) => {
  await signIn(page)
  await mockEmptyBackend(page)
  const food = { id: 'food-1', name: 'Oats, raw', source: 'usda', category: 'Grain', state: 'raw', is_recipe: false }
  await page.route('**/api/nutrition/foods/search', route => route.fulfill({ json: { items: [food], has_more: false } }))
  await page.route('**/api/nutrition/foods/food-1', route => route.fulfill({ json: {
    ...food, attribution: 'USDA FoodData Central', units: { g: '1', cup: '62.5' },
    per_100g: { kcal: '120.5', protein_g: '8.4', carbs_g: '16', fat_g: '2' }, micronutrients: {},
  } }))
  await page.route('**/api/nutrition/log', route => route.fulfill({ status: 201, json: {} }))
  await page.goto('/nutrition')
  await page.getByRole('button', { name: '+ Log meal' }).click()
  await page.getByRole('searchbox', { name: 'Search foods' }).fill('oats')
  await page.getByRole('button', { name: /Oats, raw/ }).click()
  await page.getByLabel('Amount', { exact: true }).fill('1')
  await page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('cup')
  await expect(page.getByText('62.5 g portion')).toBeVisible()
  await expect(page.getByText('5.25 g protein', { exact: true })).toBeVisible()
  const posted = page.waitForRequest(req => req.url().endsWith('/api/nutrition/log') && req.method() === 'POST')
  await page.getByRole('button', { name: 'Save meal' }).click()
  expect((await posted).postDataJSON()).toEqual({
    food_id: 'food-1', amount: '1', unit: 'cup', meal_type: 'breakfast', log_date: expect.any(String),
  })
  await expect(page.getByRole('dialog', { name: 'Log a meal' })).toBeHidden()
  await page.getByRole('link', { name: 'Food data sources' }).click()
  await expect(page.getByRole('heading', { name: 'USDA FoodData Central' })).toBeVisible()
})

test('create a private recipe from a weighed ingredient and choose its serving', async ({ page }) => {
  await signIn(page)
  await mockEmptyBackend(page)
  const ingredient = { id: 'ingredient', name: 'Rolled oats', source: 'usda', state: 'raw', is_recipe: false }
  const recipe = { id: 'recipe', name: 'Breakfast oats', source: 'custom', state: 'cooked', is_recipe: true,
    units: { g: '1', serving: '125' }, per_100g: { kcal: '80', protein_g: '2' },
    micronutrients: {}, attribution: 'Private user entry' }
  await page.route('**/api/nutrition/foods/search', route => route.fulfill({ json: { items: [ingredient], has_more: false } }))
  await page.route('**/api/nutrition/foods/recipes', route => route.fulfill({ status: 201, json: recipe }))
  await page.route('**/api/nutrition/foods/recipe', route => route.fulfill({ json: recipe }))
  await page.goto('/nutrition')
  await page.getByRole('button', { name: '+ Log meal' }).click()
  await page.getByRole('button', { name: 'Create recipe' }).click()
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(recipe.name)
  await page.getByRole('button', { name: /Rolled oats/ }).click()
  await page.getByRole('spinbutton', { name: 'Rolled oats (g)' }).fill('50')
  await page.getByRole('spinbutton', { name: 'Finished weight (g)' }).fill('250')
  await page.getByRole('spinbutton', { name: 'Servings' }).fill('2')
  const posted = page.waitForRequest(req => req.url().endsWith('/api/nutrition/foods/recipes'))
  await page.getByRole('button', { name: 'Save recipe' }).click()
  expect((await posted).postDataJSON()).toEqual({ name: recipe.name, state: 'cooked', yield_g: '250',
    servings: '2', ingredients: [{ food_id: 'ingredient', grams: '50' }] })
  await expect(page.getByRole('heading', { name: recipe.name })).toBeVisible()
  await page.getByRole('combobox', { name: 'Unit', exact: true }).selectOption('serving')
  await page.getByRole('spinbutton', { name: 'Amount' }).fill('1')
  await expect(page.getByText('125 g portion')).toBeVisible()
})

test('nutrition bento cards support trend filters, meal editing, water intake, and goal updates', async ({ page }) => {
  await signIn(page)
  await mockEmptyBackend(page)

  let goal = {
    id: 'goal-1',
    user_id: 'user-1',
    target_calories: 2400,
    target_protein_g: 160,
    target_carbs_g: 240,
    target_fat_g: 70,
    target_water_ml: 3500,
    goal_type: 'lean_bulk',
    dietary_preference: 'high_protein',
  }
  let summary = {
    log_date: '2026-11-07',
    total_calories: 620,
    total_protein_g: 50,
    total_carbs_g: 62,
    total_fat_g: 16,
    total_water_ml: 2000,
    goal,
    logs: [
      {
        id: 'meal-1',
        user_id: 'user-1',
        log_date: '2026-11-07',
        meal_type: 'lunch',
        name: 'Chicken, Rice, Broccoli',
        calories: 620,
        protein_g: 50,
        carbs_g: 62,
        fat_g: 16,
        created_at: '2026-11-07T13:20:00+00:00',
      },
    ],
    water_logs: [],
  }

  await page.route('**/api/nutrition/today**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(summary) }),
  )
  await page.route('**/api/nutrition/history**', (route) => {
    const url = new URL(route.request().url())
    const days = Number(url.searchParams.get('days') || '7')
    const points = Array.from({ length: days }, (_, idx) => ({
      date: `2026-11-${String((idx % 28) + 1).padStart(2, '0')}`,
      calories: 1850 + ((idx * 120) % 600),
      protein_g: 145,
      carbs_g: 180,
      fat_g: 60,
      water_ml: 2500,
      meal_count: 3,
    }))
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ days, end_date: '2026-11-07', target_calories: goal.target_calories, points }),
    })
  })
  await page.route('**/api/nutrition/log/*', (route) => {
    if (route.request().method() === 'PATCH') {
      const body = route.request().postDataJSON()
      const updated = { ...summary.logs[0], ...body }
      summary = {
        ...summary,
        total_calories: updated.calories,
        total_protein_g: updated.protein_g,
        total_carbs_g: updated.carbs_g,
        total_fat_g: updated.fat_g,
        logs: [updated],
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(updated) })
    }
    return route.fulfill({ status: 204, body: '' })
  })
  await page.route('**/api/nutrition/water', (route) => {
    const body = route.request().postDataJSON()
    const nextWater = route.request().method() === 'POST'
      ? summary.total_water_ml + (body.amount_ml || 0)
      : body.total_water_ml ?? summary.total_water_ml
    summary = { ...summary, total_water_ml: nextWater }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        log_date: summary.log_date,
        total_water_ml: nextWater,
        target_water_ml: goal.target_water_ml,
        logs: [],
      }),
    })
  })
  await page.route('**/api/nutrition/goals', (route) => {
    const body = route.request().postDataJSON()
    goal = { ...goal, ...body }
    summary = { ...summary, goal }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(goal) })
  })

  await page.goto('/nutrition')

  // Core bento cards visible with live values
  await expect(page.getByRole('article', { name: "Today's Calories" })).toContainText('620')
  await expect(page.getByRole('article', { name: 'Macros Breakdown' })).toContainText('Protein')
  await expect(page.getByRole('article', { name: 'Nutrition Goal' })).toContainText('Lean Bulk')

  // Switch Calorie Trend timeframe filters 7D -> 30D -> 90D
  await page.getByRole('button', { name: '30D' }).click()
  await expect(page.getByRole('button', { name: '30D' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: '90D' }).click()
  await expect(page.getByRole('button', { name: '90D' })).toHaveAttribute('aria-pressed', 'true')

  // Log water intake and verify updated L display
  await page.getByRole('button', { name: 'Add 500ml water' }).click()
  await expect(page.getByRole('article', { name: 'Daily Nutrient Intake' })).toContainText('2.5 / 3.5 L')

  // Edit existing meal in place
  await page.getByRole('button', { name: 'Edit Chicken, Rice, Broccoli' }).click()
  await expect(page.getByRole('dialog', { name: 'Edit meal' })).toBeVisible()
  await page.getByLabel('Calories (kcal)').fill('740')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await expect(page.getByRole('dialog', { name: 'Edit meal' })).toBeHidden()
  await expect(page.getByRole('article', { name: "Today's Calories" })).toContainText('740')

  // Update Nutrition Goal via Edit Goal button
  await page.getByRole('button', { name: 'Edit Goal' }).click()
  await expect(page.getByRole('dialog', { name: 'Edit daily nutrition goals' })).toBeVisible()
  await page.getByLabel('Nutrition goal focus').selectOption('fat_loss')
  await page.getByLabel('Calories (kcal)').fill('1950')
  await page.getByRole('button', { name: 'Save targets' }).click()
  await expect(page.getByRole('dialog', { name: 'Edit daily nutrition goals' })).toBeHidden()
  await expect(page.getByRole('article', { name: 'Nutrition Goal' })).toContainText('Fat Loss')
  await expect(page.getByRole('article', { name: 'Nutrition Goal' })).toContainText('1,950 Cal/day')

  // Open View All meal timeline & Nutrition Insights details modals
  await page.getByRole('button', { name: 'View All' }).click()
  await expect(page.getByRole('dialog', { name: 'Daily meal timeline' })).toBeVisible()
  await page.getByRole('button', { name: 'Close meal timeline' }).click()

  await page.getByRole('button', { name: 'View Details' }).click()
  await expect(page.getByRole('dialog', { name: 'Nutrition insights and AI recipe ideas' })).toBeVisible()
  await page.getByRole('button', { name: 'Close nutrition details' }).click()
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
  await expect(page.getByText('Ready to track your form?')).toBeVisible()
  await expect(page.getByText('Camera setup before starting')).toBeVisible()
  await expect(page.getByText('Side or 45° angle — head to ankles visible').first()).toBeVisible()
  await expect(page.getByText("CAN'T CHECK")).toBeVisible()
  await expect(page.getByText('Tracked Joint')).toBeVisible()
  await expect(page.getByText('Count / Good depth')).toBeVisible()
  await expect(page.getByText('Tracking status')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recent Pose Sets' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Tracking Tips' })).toBeVisible()

  await page.getByLabel('Select exercise').selectOption('push_up')
  await expect(page.getByText('Side view — head, hips, knees, and wrists visible').first()).toBeVisible()

  // Toggle collapsible developer telemetry panel
  await page.getByRole('button', { name: /Debug:/i }).click()
  await expect(page.getByRole('region', { name: 'Developer pose debug overlay' })).toBeVisible()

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
  await expect(page.getByRole('tab', { name: 'side' })).toHaveAttribute('aria-selected', 'true')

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

test('dashboard sends local target_date, renders live water & XP, and refetches on focus', async ({ page }) => {
  await signIn(page)
  await mockEmptyBackend(page)

  let nutritionCalls = 0
  let capturedTargetDate: string | null = null
  let wearableCalls = 0

  await page.route('**/api/profile/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(profile) }),
  )
  await page.route('**/api/progress/summary', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        total_sessions: 3,
        total_duration_minutes: 120,
        total_volume_kg: 4500,
        total_calories: 900,
        avg_session_duration_minutes: 40,
        sessions_this_week: 2,
        sessions_this_month: 3,
        current_streak_days: 2,
      }),
    }),
  )
  await page.route('**/api/progress/history**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ metric: 'calories', period: '7d', data: [] }) }),
  )
  await page.route('**/api/workouts/history**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [] }) }),
  )
  await page.route('**/api/recommendations/latest', (route) =>
    route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ detail: 'Not found' }) }),
  )
  await page.route('**/api/pose/sessions/history**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) }),
  )
  await page.route('**/api/gamification/summary', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        total_points: 100,
        weekly_points: 100,
        points_to_next_level: 400,
        xp_toward_next_level: 100,
        level: 1,
        current_streak_days: 2,
        longest_streak_days: 2,
        last_workout_date: null,
        recent_achievements: [],
      }),
    }),
  )
  await page.route('**/api/nutrition/today**', (route) => {
    nutritionCalls += 1
    const reqUrl = new URL(route.request().url())
    capturedTargetDate = reqUrl.searchParams.get('target_date')
    const isUpdated = nutritionCalls > 1
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        log_date: capturedTargetDate ?? '2026-12-09',
        total_calories: isUpdated ? 1400 : 632,
        total_protein_g: isUpdated ? 110 : 45,
        total_carbs_g: isUpdated ? 140 : 62,
        total_fat_g: isUpdated ? 42 : 18,
        total_water_ml: isUpdated ? 2400 : 1500,
        goal: {
          target_calories: 2200,
          target_protein_g: 150,
          target_carbs_g: 220,
          target_fat_g: 70,
          target_water_ml: 3000,
          dietary_preference: 'anything',
        },
        logs: [],
        water_logs: [],
      }),
    })
  })
  await page.route('**/api/wearables/data**', (route) => {
    wearableCalls += 1
    const rows =
      wearableCalls > 1
        ? [{ id: 'w-live', resting_heart_rate: 58, avg_heart_rate: 66, max_heart_rate: 124, hrv_ms: 72, sleep_hours: 7.5, recovery_score: 88, fatigue_level: 'NORMAL' }]
        : []
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rows) })
  })
  await page.route('**/api/wearables/fatigue', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ fatigue_level: 'NORMAL', recommendation_note: 'Recovered.' }) }),
  )

  const expectedLocalDate = await page.evaluate(() => {
    const dt = new Date()
    const y = dt.getFullYear()
    const m = String(dt.getMonth() + 1).padStart(2, '0')
    const d = String(dt.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  })

  await page.route('**/api/nutrition/history**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        days: 7,
        end_date: expectedLocalDate,
        target_calories: 2200,
        points: [
          { date: '2026-12-08', calories: 1052, protein_g: 103, carbs_g: 70, fat_g: 38, water_ml: 0, meal_count: 3 },
          { date: expectedLocalDate, calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, water_ml: 0, meal_count: 0 },
        ],
      }),
    }),
  )

  await page.goto('/dashboard')
  await expect(page.getByText('632 kcal').first()).toBeVisible()
  await expect(page.getByText('1.5 / 3.0 L')).toBeVisible()
  await expect(page.getByText('100 XP · 400 XP to go')).toBeVisible()
  expect(capturedTargetDate).toBe(expectedLocalDate)

  // Focusing the window immediately refetches live metrics without 5-minute staleness
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await expect(page.getByText('1,400 kcal').first()).toBeVisible()
  await expect(page.getByText('2.4 / 3.0 L')).toBeVisible()
  await expect(page.getByText('88%').first()).toBeVisible()
  await expect(page.getByRole('button', { name: /Live\s*·|Syncing/i })).toBeVisible()
})

test('muscle atlas loads the bilateral anatomy and isolates a deep exercise target', async ({ page }, testInfo) => {
  await signIn(page)
  await mockEmptyBackend(page)
  await page.route('**/api/wearables/data**', route => route.fulfill({ json: [] }))
  await page.route('**/api/progress/records**', route => route.fulfill({ json: [] }))
  await page.goto('/dashboard')
  const picker = page.getByLabel('Inspect a muscle')
  await expect(picker.locator('option')).toHaveCount(219, { timeout: 15000 })
  const atlas = page.getByLabel('Interactive 3D muscle atlas')
  await atlas.scrollIntoViewIfNeeded()
  const card = page.getByRole('region', { name: 'Pose Tracker Studio' })
  await card.screenshot({ path: testInfo.outputPath('anterior.png') })
  const bounds = (await atlas.boundingBox())!
  await atlas.click({ position: { x: bounds.width * .46, y: bounds.height * .24 } })
  await expect(page.getByRole('complementary', { name: 'Muscle information' })).toBeVisible()
  await page.getByLabel('Close muscle information').click()
  const front = await atlas.screenshot()
  await page.getByRole('tab', { name: 'side' }).click()
  await expect.poll(async () => (await atlas.screenshot()).equals(front)).toBe(false)
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width * .72, bounds.y + bounds.height / 2, {steps: 8})
  await page.mouse.up()
  await page.mouse.wheel(0, -180)
  if (testInfo.project.name === 'Mobile Chrome') {
    const session = await page.context().newCDPSession(page)
    const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2
    for (const [type, spread] of [['touchStart', 12], ['touchMove', 30], ['touchMove', 40]] as const) {
      await session.send('Input.dispatchTouchEvent', {
        type, touchPoints: [{x:x-spread,y,id:1}, {x:x+spread,y,id:2}],
      })
    }
    await session.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]})
    await session.detach()
  }
  await page.getByRole('button', {name: 'Reset camera'}).click()
  await page.getByRole('tab', { name: 'back' }).click()
  await page.getByLabel('Exercise targets').selectOption('Squat')
  await picker.selectOption('vastus_intermedius_left')
  await expect(page.getByRole('complementary', { name:'Muscle information', exact:true })).toContainText('Primary target')
  await expect(page.getByLabel('Isolate muscle')).toBeChecked()
  await page.getByLabel('Close muscle information').click()
  await page.getByRole('button', {name:'Live Camera', exact:true}).click()
  await expect(page.getByLabel('Choose exercise for quick pose check')).toBeVisible()
  await page.getByRole('tab', { name: 'front' }).click()
  await expect(picker.locator('option')).toHaveCount(219)
})

test('sidebar BranchedMenu navigates sections, updates aria-current, and preserves desktop collapse', async ({ page }, testInfo) => {
  await signIn(page)
  await mockEmptyBackend(page)
  await page.route('**/api/wearables/data**', (route) => route.fulfill({ status: 200, json: [] }))
  await page.route('**/api/progress/records**', (route) => route.fulfill({ status: 200, json: [] }))
  await page.route('**/api/nutrition/logs**', (route) => route.fulfill({ status: 200, json: [] }))
  await page.route('**/api/nutrition/history**', (route) =>
    route.fulfill({ status: 200, json: { days: 7, end_date: '2026-12-09', target_calories: 2200, points: [] } }),
  )
  await page.route('**/api/nutrition/water**', (route) => route.fulfill({ status: 200, json: [] }))

  await page.goto('/dashboard')

  const isMobile = testInfo.project.name === 'Mobile Chrome'
  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click()
  }

  const branchedNav = page.getByRole('navigation', { name: 'Workspace navigation' })
  await expect(branchedNav).toBeVisible()
  await expect(branchedNav.getByRole('button', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'true')

  const trainingSection = branchedNav.getByRole('button', { name: 'Training & community' })
  await expect(trainingSection).toHaveAttribute('aria-expanded', 'true')
  await trainingSection.click()
  await expect(trainingSection).toHaveAttribute('aria-expanded', 'false')
  await trainingSection.click()
  await expect(trainingSection).toHaveAttribute('aria-expanded', 'true')

  await branchedNav.getByRole('button', { name: 'Nutrition' }).click()
  await expect(page).toHaveURL(/\/nutrition$/)

  if (isMobile) {
    await page.getByRole('button', { name: 'Open menu' }).click()
  }
  await expect(branchedNav.getByRole('button', { name: 'Nutrition' })).toHaveAttribute('aria-current', 'true')
  await expect(branchedNav.getByRole('button', { name: 'Dashboard' })).not.toHaveAttribute('aria-current', 'true')

  if (!isMobile) {
    await page.getByRole('button', { name: 'Collapse sidebar' }).click()
    await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
    await page.getByRole('button', { name: 'Expand sidebar' }).click()
    await expect(branchedNav).toBeVisible()
  }
})

test('coach VoicePill dictates speech, stops on tap, and aborts cleanly on slide-to-cancel', async ({ page }) => {
  await page.addInitScript(() => {
    const state = {
      startedCount: 0,
      stoppedCount: 0,
      abortedCount: 0,
      instance: null as {
        onstart?: () => void
        onend?: () => void
        onerror?: (e: { error: string }) => void
        onresult?: (e: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] }) => void
      } | null,
      emitFinal(text: string) {
        this.instance?.onresult?.({
          resultIndex: 0,
          results: [{ isFinal: true, 0: { transcript: text } }],
        })
      },
    }

    class MockSpeechRecognition {
      lang = 'en-US'
      continuous = false
      interimResults = true
      maxAlternatives = 1
      onstart: (() => void) | null = null
      onend: (() => void) | null = null
      onerror: ((e: { error: string }) => void) | null = null
      onresult: ((e: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] }) => void) | null = null

      start() {
        state.startedCount += 1
        state.instance = this
        this.onstart?.()
      }

      stop() {
        state.stoppedCount += 1
        this.onend?.()
      }

      abort() {
        state.abortedCount += 1
        this.onerror?.({ error: 'aborted' })
        this.onend?.()
      }
    }

    ;(window as unknown as Record<string, unknown>).__mockSpeech = state
    ;(window as unknown as Record<string, unknown>).SpeechRecognition = MockSpeechRecognition
  })

  await signIn(page)
  await mockEmptyBackend(page)
  await page.route('**/api/progress/records', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/nutrition/logs/recent', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/nutrition/today**', (route) =>
    route.fulfill({ json: { total_calories: 900, total_water_ml: 700, goal: { target_calories: 1800, target_water_ml: 2000 } } }),
  )
  await page.route('**/api/profile/me', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(profile) }),
  )
  await page.route('**/api/coach/engine', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ framework: 'LangChain', provider: 'groq', model: 'openai/gpt-oss-120b', active: true, status: 'healthy', description: 'Groq' }),
    }),
  )
  await page.route('**/api/coach/conversations', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) }),
  )
  await page.route('**/api/wearables/data**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) }),
  )
  await page.route('**/api/workouts/history**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: [], total: 0, page: 1, page_size: 3, pages: 0 }) }),
  )

  await page.goto('/coach')

  const dictateBtn = page.getByRole('button', { name: 'Dictate' })
  await expect(dictateBtn).toBeVisible()
  await expect(dictateBtn).toHaveAttribute('aria-pressed', 'false')
  await expect(dictateBtn).toHaveAttribute('data-state', 'idle')

  await dictateBtn.click()
  await expect(dictateBtn).toHaveAttribute('aria-pressed', 'true')
  await expect(dictateBtn).toHaveAttribute('data-state', 'listening')
  await expect(page.locator('.coach-promptbar textarea.prompt-bar__input')).toHaveAttribute('placeholder', 'Listening…')

  await page.evaluate(() => {
    ;(window as unknown as { __mockSpeech: { emitFinal: (t: string) => void } }).__mockSpeech.emitFinal(
      'Plan a 20 minute core workout',
    )
  })
  await expect(page.locator('.coach-promptbar textarea.prompt-bar__input')).toHaveValue('Plan a 20 minute core workout')

  await dictateBtn.click()
  await expect(dictateBtn).toHaveAttribute('aria-pressed', 'false')
  await expect(dictateBtn).toHaveAttribute('data-state', 'idle')

  // Slide left >= cancelDistance (64px) cancels and aborts without error toast
  const box = (await dictateBtn.boundingBox())!
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx - 80, cy, { steps: 6 })
  await page.mouse.up()

  await expect(dictateBtn).toHaveAttribute('aria-pressed', 'false')
  await expect(dictateBtn).toHaveAttribute('data-state', 'idle')
  await expect(page.getByText('Recognition was aborted.')).toHaveCount(0)

  const counts = await page.evaluate(
    () => (window as unknown as { __mockSpeech: { startedCount: number; stoppedCount: number; abortedCount: number } }).__mockSpeech,
  )
  expect(counts.startedCount).toBe(2)
  expect(counts.stoppedCount).toBe(1)
  expect(counts.abortedCount).toBe(1)
})
