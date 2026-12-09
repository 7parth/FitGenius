import { test, expect } from './fixtures'

test('completes, retries and resumes a story journey', async ({ page }) => {
  const keys = [
    'discover',
    'mission',
    'training',
    'environment',
    'fuel',
    'review',
  ]
  const rewards = [100, 150, 150, 150, 100]
  const answers: Record<string, unknown> = {}
  let started = false,
    completed = false,
    fail = true
  const user = {
    id: 'story',
    display_name: 'Avery',
    onboarding_completed: false,
  }
  await page.addInitScript((user) => {
    if (!localStorage.getItem('fitgenius-auth'))
      localStorage.setItem(
        'fitgenius-auth',
        JSON.stringify({
          state: {
            user,
            accessToken: 'test',
            refreshToken: 'test',
            isAuthenticated: true,
          },
          version: 0,
        }),
      )
  }, user)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/api/**', (r) => r.fulfill({ json: {} }))
  await page.route('**/api/onboarding/**', async (r) => {
    const end = new URL(r.request().url()).pathname.split('/').pop()!
    if (end === 'start') started = true
    if (r.request().method() === 'PUT') {
      if (fail) {
        fail = false
        return r.fulfill({ status: 503, json: { detail: 'Please try again.' } })
      }
      answers[end] = r.request().postDataJSON()
    }
    if (end === 'complete') completed = true
    await r.fulfill({
      json: {
        started,
        completed,
        answers,
        current: keys.find((k) => !(k in answers)),
        badges: Object.keys(answers),
        identity: 'The Strength Seeker',
        xp: completed
          ? 850
          : rewards
              .slice(0, Object.keys(answers).length)
              .reduce((a, b) => a + b, 0),
      },
    })
  })
  await page.goto('/onboarding')
  await page.getByRole('button', { name: 'BEGIN YOUR JOURNEY' }).click()
  await page.getByLabel('Age (years)').fill('32')
  await page.getByLabel('Height (cm)').fill('175')
  await page.getByLabel('Weight (kg)').fill('71')
  const save = page.getByRole('button', { name: 'Save and continue' })
  await save.click()
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.getByLabel('Age (years)')).toHaveValue('32')
  await save.click()
  await page.reload()
  await page.getByRole('button', { name: 'Build Strength' }).click()
  await save.click()
  await page.getByRole('button', { name: 'Mon', exact: true }).click()
  await save.click()
  await save.click()
  await save.click()
  await page.getByRole('button', { name: 'Edit Discover yourself' }).click()
  await expect(page.getByLabel('Age (years)')).toHaveValue('32')
  await page.getByRole('button', { name: 'Save changes' }).click()
  await page.getByRole('button', { name: 'Complete my profile' }).click()
  await expect(
    page.getByRole('heading', { name: 'YOUR FOUNDATION IS BUILT.' }),
  ).toBeVisible()
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy()
  await page.getByRole('button', { name: 'ENTER FITGENIUS' }).click()
  await expect(page).toHaveURL(/dashboard/)
  await page.goto('/onboarding')
  await expect(page).toHaveURL(/dashboard/)
})
