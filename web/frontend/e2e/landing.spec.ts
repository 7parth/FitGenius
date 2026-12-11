import { test, expect } from './fixtures'

for (const width of [390, 820, 1440]) {
  test('interactive public story at ' + width, async ({page}) => {
    await page.setViewportSize({width, height: 900})
    await page.emulateMedia({reducedMotion: 'reduce'})
    const errors: string[] = []
    page.on('pageerror', e => errors.push(e.message))
    await page.goto('/')
    await expect(page.locator('main section')).toHaveCount(7)
    await page.keyboard.press('Tab')
    await expect(page.getByText('Skip to main content')).toBeFocused()
    await page.getByRole('link',{name:'Discover FitGenius'}).click()
    await page.reload()
    await expect(page.locator('#atlas')).toBeInViewport()
    await page.getByRole('button',{name:'Push-up'}).click()
    await expect(page.getByText(/Elbow angle/)).toBeVisible()
    await page.getByLabel(/Protein target/).press('ArrowRight')
    await expect(page.getByText(/Protein target · 111 g/)).toBeVisible()
    await page.locator('#coach').getByRole('button',{name:'Recovery'}).click()
    await expect(page.getByText('How can I track my recovery?')).toBeVisible()
    await page.locator('#systems').getByRole('button',{name:'Nutrition'}).click()
    await expect(page.locator('output')).toContainText('2 meals')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
    await page.getByRole('link',{name:'Create Your FitGenius Account'}).click()
    await expect(page).toHaveURL(/register$/)
    await page.goBack()
    await page.getByRole('link',{name:'Explore Dashboard'}).click()
    await expect(page).toHaveURL(/login$/)
    expect(errors).toEqual([])
  })
}
test('authenticated navigation', async ({page})=>{
  await page.addInitScript(() => {
    localStorage.setItem(
      'fitgenius-auth',
      JSON.stringify({
        state: {
          user: {
            id: 'landing-user',
            email: 'athlete@example.com',
            display_name: 'Athlete',
            role: 'user',
            is_active: true,
            is_verified: true,
            created_at: '2026-11-01T00:00:00Z',
            onboarding_completed: true,
          },
          accessToken: 'test-token',
          refreshToken: 'test-refresh',
          isAuthenticated: true,
        },
        version: 0,
      }),
    )
  })
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Open dashboard' }).first()).toBeVisible()
})

test('atlas loads on request under delayed transfer and offers static view on failure', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  let requested = false
  await page.route('**/atlas.glb', async route => {
    requested = true
    await new Promise(resolve => setTimeout(resolve, 600))
    await route.continue()
  })
  await page.goto('/')
  expect(requested).toBe(false)
  await page.getByRole('button',{name:'Explore 3D anatomy'}).click()
  const muscles = page.getByLabel('Inspect a muscle')
  await expect.poll(()=>muscles.locator('option').count(),{timeout:20000}).toBeGreaterThan(1)
  await muscles.selectOption({index:1})
  await expect(page.getByLabel('Muscle information', {exact:true})).toBeVisible()
  expect(requested).toBe(true)
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(type:string,...args:unknown[]){
      return type.includes('webgl') ? null : Reflect.apply(original,this,[type,...args])
    }})
  })
  await page.reload()
  await page.getByRole('button',{name:'Explore 3D anatomy'}).click()
  await expect(page.getByText(/3D anatomy unavailable/)).toBeVisible()
  await page.getByRole('button',{name:'Show static view'}).click()
  await expect(page.locator('#atlas .scan-body')).toBeVisible()
})

test('scroll alone advances and reverses the shared 3D stage', async ({ page }) => {
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto('/')
  const stage=page.locator('.story-stage')
  const canvas=stage.locator('canvas')
  await expect(canvas).toHaveCSS('opacity','1',{timeout:20000})
  const first=await canvas.screenshot()
  for(const [id,label] of [['fuel','Energy distribution'],['join','Whole body'],['atlas','Muscle atlas']]){
    await page.locator('#'+id).evaluate(el=>window.scrollTo(0,el.getBoundingClientRect().top+scrollY-innerHeight*.2))
    await expect(stage).toContainText(label)
    await expect(canvas).toBeInViewport()
  }
  expect(first.equals(await canvas.screenshot())).toBe(false)
})

test('contour terrain covers the landing page and keeps registration accessible', async ({page}, testInfo) => {
  await page.goto('/')
  const terrain = page.locator('.bio > .terrain-backdrop canvas.topography-canvas')
  await expect(terrain).toBeVisible()
  await expect.poll(() => terrain.evaluate((node: HTMLCanvasElement) => {
    const gl = node.getContext('webgl2')
    return !!gl && !!gl.getParameter(gl.CURRENT_PROGRAM) && node.width > 1 && node.height > 1
  })).toBe(true)
  const checkCoverage = () => terrain.evaluate((node: HTMLCanvasElement) => {
    const rect = node.getBoundingClientRect()
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      vw: window.innerWidth,
      vh: window.innerHeight,
      overflow: document.documentElement.scrollWidth <= window.innerWidth,
    }
  })
  const topLayout = await checkCoverage()
  expect(topLayout.left).toBeLessThanOrEqual(2)
  expect(topLayout.top).toBeLessThanOrEqual(2)
  expect(topLayout.right).toBeGreaterThanOrEqual(topLayout.vw - 2)
  expect(topLayout.bottom).toBeGreaterThanOrEqual(topLayout.vh - 2)
  expect(topLayout.overflow).toBeTruthy()
  await page.screenshot({ path: testInfo.outputPath('hero-terrain.png') })

  await page.locator('#join').scrollIntoViewIfNeeded()
  await expect(terrain).toBeVisible()
  const joinLayout = await checkCoverage()
  expect(joinLayout.left).toBeLessThanOrEqual(2)
  expect(joinLayout.top).toBeLessThanOrEqual(2)
  expect(joinLayout.right).toBeGreaterThanOrEqual(joinLayout.vw - 2)
  expect(joinLayout.bottom).toBeGreaterThanOrEqual(joinLayout.vh - 2)
  expect(joinLayout.overflow).toBeTruthy()
  await page.screenshot({ path: testInfo.outputPath('join-terrain.png') })

  await page.getByRole('link', {name:'Create Your FitGenius Account'}).click()
  await expect(page).toHaveURL(/register$/)
})
