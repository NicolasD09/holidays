import { expect, test } from '@playwright/test'

/** L'application s'ajoute à l'écran d'accueil (tâche 7.4). */
test('le manifeste est servi, et chacune de ses icônes existe', async ({ page, request }) => {
  await page.goto('/')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')

  const response = await request.get(href!)
  expect(response.status()).toBe(200)
  const manifest = (await response.json()) as { name: string; icons: { src: string }[] }
  expect(manifest.name).toBe('Vacances')
  expect(manifest.icons.length).toBeGreaterThan(0)

  const touchIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  for (const src of [...manifest.icons.map((icon) => icon.src), touchIcon!]) {
    const icon = await request.get(src)
    expect(icon.status(), src).toBe(200)
    // Un chemin faux renverrait `index.html` en 200 : on vérifie le type.
    expect(icon.headers()['content-type'], src).toContain('image/png')
  }
})
