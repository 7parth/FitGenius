import { test, expect } from './fixtures'

test.describe('Authentication', () => {
  test('shows login page at /login', async ({ page }) => {
    await page.goto('/login')
    await expect(page).toHaveTitle(/FitGenius/)
    await expect(page.getByRole('heading', { name: /authenticate operator/i })).toBeVisible()
    await expect(page.getByLabel(/email/i)).toBeVisible()
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible()
  })

  test('redirects unauthenticated users to login', async ({ page }) => {
    await page.goto('/dashboard')
    await expect(page).toHaveURL(/login/)
  })

  test('shows validation errors for empty submit', async ({ page }) => {
    await page.goto('/login')
    await page.getByRole('button', { name: /sign in|log in/i }).click()
    // Form should show validation or not submit
    await expect(page).toHaveURL(/login/)
  })

  test('shows error for wrong credentials', async ({ page }) => {
    await page.route('**/api/auth/login', route => route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ detail: 'Invalid email or password' }),
    }))
    await page.goto('/login')
    await page.getByLabel(/email/i).fill('nobody@example.com')
    await page.getByLabel(/password/i).fill('WrongPass1')
    await page.getByRole('button', { name: /sign in|log in/i }).click()
    await expect(page.getByRole('alert').or(page.getByText(/invalid|incorrect|wrong/i)).first()).toBeVisible({ timeout: 5000 })
  })

  test('routes a new account to onboarding after login', async ({ page }) => {
    await page.route('**/api/auth/login', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        access_token: 'test-access-token',
        refresh_token: 'test-refresh-token',
        token_type: 'bearer',
        user: {
          id: 'test-user-id',
          email: 'new-user@example.com',
          display_name: 'New User',
          role: 'user',
          is_active: true,
          is_verified: false,
          created_at: new Date().toISOString(),
          onboarding_completed: false,
        },
      }),
    }))
    await page.goto('/login')
    await page.getByLabel(/email/i).fill('new-user@example.com')
    await page.getByLabel('Password', { exact: true }).fill('StrongPass1')
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/onboarding$/)
  })

  test('register page is accessible', async ({ page }) => {
    await page.goto('/register')
    await expect(page.getByLabel(/email/i)).toBeVisible()
    await expect(page.getByLabel(/password/i).first()).toBeVisible()
    await expect(page.getByLabel(/name/i)).toBeVisible()
  })

  test('register page has skip-link for keyboard navigation', async ({ page }) => {
    await page.goto('/register')
    await page.keyboard.press('Tab')
    const skipLink = page.getByText(/skip to main/i)
    await expect(skipLink).toBeFocused()
  })
})
