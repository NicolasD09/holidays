import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { labels } from '../src/lib/labels'

/**
 * Audit axe (tâche 7.2) : chaque écran, en clair et en sombre. Seules les
 * violations `serious` et `critical` font échouer le test.
 */

const configured = Boolean(process.env.VITE_SUPABASE_URL)

test.describe('accessibilité', () => {
  test('les écrans publics', async ({ page }) => {
    await page.goto('/')
    await auditer(page, 'accueil')
    await page.goto('/new')
    await auditer(page, 'création')
    // Toutes les catégories cochées : leurs champs de réglage apparaissent.
    await cocherTout(page)
    await auditer(page, 'création, toutes catégories')
    await page.goto('/mine')
    await auditer(page, 'mes sondages, vide')
    await page.goto('/nimporte/quoi')
    await auditer(page, 'page inconnue')
  })

  test('les écrans d’un sondage, avant et après l’adhésion', async ({ browser }) => {
    test.skip(
      !configured,
      'Sans VITE_SUPABASE_URL ni clé publiable, la suite ne peut pas parler à holidays-dev.',
    )
    test.setTimeout(180_000)

    const marie = await (await browser.newContext()).newPage()
    await marie.goto('/new')
    await marie.getByLabel(labels.create.titleLabel).fill('Accessibilité E2E')
    await marie.getByLabel(labels.create.nameLabel).fill('Marie')
    await cocherTout(marie)
    await marie.getByLabel(labels.create.datesFrom).fill('2027-07-01')
    await marie.getByLabel(labels.create.datesTo).fill('2027-07-20')
    await marie.getByLabel(labels.create.datesNights).fill('2')
    await marie.getByRole('button', { name: labels.create.submit }).click()

    const lien = marie.getByLabel(labels.share.linkLabel)
    await expect(lien).toBeVisible()
    const url = await lien.inputValue()
    await auditer(marie, 'modale de partage')
    await marie.getByRole('button', { name: labels.share.continue }).click()

    const titre = marie.getByRole('heading', { name: 'Accessibilité E2E', level: 1 })
    await expect(titre).toBeVisible()
    await auditer(marie, 'hub')

    // ── Catégorie à propositions : vide, formulaire, votée ───────────────
    await ouvrir(marie, labels.categories.destination)
    await auditer(marie, 'destination, vide')
    await marie.getByRole('button', { name: labels.addOption.open }).click()
    await auditer(marie, 'ajout d’une proposition')
    await marie.getByLabel(labels.addOption.titleLabel).fill('Lisbonne')
    await marie.getByRole('button', { name: labels.addOption.submit }).click()
    await expect(marie.getByRole('heading', { name: 'Lisbonne' })).toBeVisible()
    const oui = marie.getByRole('radio', { name: labels.voting.yes })
    await oui.click()
    await expect(oui).toHaveAttribute('aria-checked', 'true')
    await expect(marie.getByText(labels.voting.tally(1, 0, 0))).toBeVisible()
    await auditer(marie, 'destination, votée')
    await retour(marie)

    for (const categorie of [
      labels.categories.dates,
      labels.categories.budget,
      labels.categories.lodging,
      labels.categories.activity,
      'Repas',
    ]) {
      await ouvrir(marie, categorie)
      await auditer(marie, categorie)
      await retour(marie)
    }

    await marie.getByRole('link', { name: labels.hub.settings }).click()
    await expect(
      marie.getByRole('checkbox', { name: labels.tripSettings.blindMode }),
    ).toBeVisible()
    await auditer(marie, 'réglages')

    await marie.goto(`${url}/results`)
    await expect(marie.getByText(labels.recap.title, { exact: true })).toBeVisible()
    await auditer(marie, 'récap')

    await marie.goto('/mine')
    await expect(marie.getByText('Accessibilité E2E')).toBeVisible()
    await auditer(marie, 'mes sondages')

    // ── Un invité : écran d'adhésion, puis derrière ──────────────────────
    const thomas = await (await browser.newContext()).newPage()
    await thomas.goto(url)
    await expect(thomas.getByLabel(labels.join.nameLabel)).toBeVisible()
    await auditer(thomas, 'adhésion')
    await thomas.getByLabel(labels.join.nameLabel).fill('Thomas')
    await thomas.getByRole('button', { name: labels.join.submit }).click()
    await expect(
      thomas.getByRole('heading', { name: 'Accessibilité E2E', level: 1 }),
    ).toBeVisible()
    await auditer(thomas, 'hub de l’invité')

    await marie.context().close()
    await thomas.context().close()
  })
})

async function cocherTout(page: Page) {
  for (const categorie of Object.values(labels.categories)) {
    await page.getByRole('checkbox', { name: categorie }).check()
  }
  await page.getByLabel(labels.create.customLabelField).fill('Repas')
}

async function ouvrir(page: Page, categorie: string) {
  await page
    .getByRole('link', { name: new RegExp(categorie) })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: categorie, level: 1 })).toBeVisible()
}

async function retour(page: Page) {
  await page.getByRole('link', { name: labels.categoryNav.backToHub }).click()
}

async function auditer(page: Page, ecran: string) {
  // Les écrans sont chargés à la demande : on attend le titre, puis la fin des
  // animations, sinon axe mesure un contraste à mi-fondu.
  await expect(page.getByRole('heading').first()).toBeVisible()
  await page.waitForLoadState('networkidle')

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    // En texte : la configuration TypeScript des e2e ne connaît pas le DOM.
    await page.evaluate(
      `Promise.allSettled(document.getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished))`,
    )
    const { violations } = await new AxeBuilder({ page }).analyze()
    const graves = violations
      .filter((v) => v.impact === 'serious' || v.impact === 'critical')
      .map((v) => `${v.id} : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
    // `soft` : un seul passage doit lister tout ce qui est à corriger.
    expect.soft(graves, `${ecran} (${colorScheme})`).toEqual([])
  }
  await page.emulateMedia({ colorScheme: 'light' })
}
