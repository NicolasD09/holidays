import { expect, test, type Browser, type Page } from '@playwright/test'
import { labels } from '../src/lib/labels'

/**
 * Recette du sprint 9 : vote à l'aveugle vérifié à l'API (étape 1 et 2), et
 * suppression manuelle du sondage — la seule qui reste depuis le retrait de la
 * purge automatique.
 */

const configured = Boolean(process.env.VITE_SUPABASE_URL)

test.describe('recette sprint 9', () => {
  test.skip(
    !configured,
    'Sans VITE_SUPABASE_URL ni clé publiable, la suite ne peut pas parler à holidays-dev.',
  )

  test('à l’aveugle, l’API ne rend aucun vote d’autrui avant d’avoir voté', async ({
    browser,
  }) => {
    const marie = await ouvrir(browser)
    const url = await creer(marie, 'Aveugle API E2E')
    await proposer(marie, 'Lisbonne')
    await voterOui(marie, 'Lisbonne')

    await marie.getByRole('link', { name: labels.hub.settings }).click()
    await marie.getByRole('checkbox', { name: labels.tripSettings.blindMode }).check()
    await marie.getByRole('button', { name: labels.tripSettings.save }).first().click()
    await expect(marie.getByText(labels.tripSettings.saved)).toBeVisible()

    const thomas = await ouvrir(browser)
    // On reprend les en-têtes de Thomas pour interroger l'API sans l'écran.
    let entetes: Record<string, string> | undefined
    let optionsUrl = ''
    thomas.on('request', (requete) => {
      if (requete.method() !== 'GET' || !requete.url().includes('/rest/v1/options')) return
      optionsUrl = requete.url()
      const { apikey, authorization } = requete.headers()
      entetes = { apikey: apikey!, authorization: authorization! }
    })
    await rejoindre(thomas, url, 'Thomas')
    await expect.poll(() => entetes).toBeTruthy()

    const votes = async () => {
      const reponse = await thomas.request.get(
        `${new URL(optionsUrl).origin}/rest/v1/votes?select=*`,
        { headers: entetes },
      )
      expect(reponse.status()).toBe(200)
      return (await reponse.json()) as unknown[]
    }

    expect(await votes()).toEqual([])
    await voterOui(thomas, 'Lisbonne')
    expect(await votes()).toHaveLength(2)
  })

  test('l’organisatrice supprime le sondage depuis les réglages', async ({ browser }) => {
    const titre = 'Suppression E2E'
    const marie = await ouvrir(browser)
    const url = await creer(marie, titre)
    await proposer(marie, 'Lisbonne')
    await voterOui(marie, 'Lisbonne')

    const thomas = await ouvrir(browser)
    await rejoindre(thomas, url, 'Thomas')
    await voterOui(thomas, 'Lisbonne')
    // Un participant ordinaire n'a pas la zone sensible.
    await thomas.goto(`${url}/settings`)
    await expect(thomas.getByText(labels.categorySettings.subtitle)).toBeVisible()
    await expect(thomas.getByRole('button', { name: labels.danger.deleteCta })).toHaveCount(0)

    await marie.getByRole('link', { name: labels.hub.settings }).click()
    await marie.getByRole('button', { name: labels.danger.deleteCta }).click()
    const confirmer = marie.getByRole('button', { name: labels.danger.confirm })
    await expect(confirmer).toBeDisabled()
    await marie.getByLabel(labels.danger.confirmLabel).fill(titre)
    await confirmer.click()
    await expect(marie).toHaveURL(/\/$/)

    // Le lien est mort pour les deux, et le sondage a quitté « Mes sondages ».
    for (const page of [marie, thomas]) {
      await page.goto(url)
      await expect(page.getByText(labels.notFound.title)).toBeVisible()
    }
    await marie.goto('/mine')
    await expect(marie.getByRole('heading', { name: labels.myTrips.empty })).toBeVisible()
    await expect(marie.getByText(titre)).toHaveCount(0)
  })

  test('un lien inconnu affiche la page « lien invalide »', async ({ page }) => {
    await page.goto('/t/AAAAAAAAAAAAAAAA')
    await expect(page.getByText(labels.notFound.title)).toBeVisible()
  })
})

async function ouvrir(browser: Browser) {
  return (await browser.newContext()).newPage()
}

async function creer(page: Page, titre: string) {
  await page.goto('/new')
  await page.getByLabel(labels.create.titleLabel).fill(titre)
  await page.getByLabel(labels.create.nameLabel).fill('Marie')
  await page.getByRole('button', { name: labels.create.submit }).click()
  const url = await page.getByLabel(labels.share.linkLabel).inputValue()
  await page.getByRole('button', { name: labels.share.continue }).click()
  return url
}

async function proposer(page: Page, titre: string) {
  await page.getByRole('button', { name: labels.addOption.open }).click()
  await page.getByLabel(labels.addOption.titleLabel).fill(titre)
  await page.getByRole('button', { name: labels.addOption.submit }).click()
}

async function rejoindre(page: Page, url: string, prenom: string) {
  await page.goto(url)
  await page.getByLabel(labels.join.nameLabel).fill(prenom)
  await page.getByRole('button', { name: labels.join.submit }).click()
  await expect(page.getByRole('heading', { name: 'Lisbonne' })).toBeVisible()
}

async function voterOui(page: Page, titre: string) {
  const ecriture = page.waitForResponse((r) => r.url().includes('app_cast_vote'))
  await page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: titre }) })
    .getByRole('radio', { name: labels.voting.yes })
    .click()
  expect((await ecriture).ok()).toBe(true)
}
