import { expect, test, type Browser, type Page } from '@playwright/test'
import { labels } from '../src/lib/labels'

/**
 * Recette du sprint 8 (doc 08), étapes 2, 4 et 5. Les étapes 1 et 3 sont dans
 * `temps-reel.spec.ts`.
 */

const configured = Boolean(process.env.VITE_SUPABASE_URL)
const LIVE = { timeout: 10_000 }
const TITRE = 'Recette 8 E2E'

test.describe('recette sprint 8', () => {
  test.skip(
    !configured,
    'Sans VITE_SUPABASE_URL ni clé publiable, la suite ne peut pas parler à holidays-dev.',
  )

  test('budget muet, relance factuelle, fusion d’un doublon, suppression', async ({
    browser,
  }) => {
    test.setTimeout(90_000)

    const marie = await ouvrir(browser)
    const trames: string[] = []
    marie.on('websocket', (ws) =>
      ws.on('framereceived', ({ payload }) => trames.push(String(payload))),
    )

    await marie.goto('/new')
    await marie.getByLabel(labels.create.titleLabel).fill(TITRE)
    await marie.getByLabel(labels.create.nameLabel).fill('Marie')
    await marie.getByRole('checkbox', { name: labels.categories.budget }).check()
    await marie.getByRole('button', { name: labels.create.submit }).click()
    const url = await marie.getByLabel(labels.share.linkLabel).inputValue()
    await marie.getByRole('button', { name: labels.share.continue }).click()

    await ouvrirCategorie(marie, labels.categories.destination)
    await marie.getByRole('button', { name: labels.addOption.open }).click()
    await marie.getByLabel(labels.addOption.titleLabel).fill('Lisbonne')
    await marie.getByRole('button', { name: labels.addOption.submit }).click()
    await expect(carte(marie, 'Lisbonne')).toBeVisible()

    const thomas = await ouvrir(browser)
    await rejoindre(thomas, url, 'Thomas')
    const doublon = await ouvrir(browser)
    await rejoindre(doublon, url, 'Tom')
    const julie = await ouvrir(browser)
    await rejoindre(julie, url, 'Julie')

    // Seul le doublon vote : la fusion devra reprendre ce vote.
    await ouvrirCategorie(doublon, labels.categories.destination)
    await voterOui(doublon, 'Lisbonne')
    await expect(carte(marie, 'Lisbonne').getByText(labels.voting.tally(1, 0, 0))).toBeVisible(
      LIVE,
    )

    // ── Étape 2 : un budget n'émet aucun événement ───────────────────────
    await ouvrirCategorie(thomas, labels.categories.budget)
    const avant = trames.length
    const ecriture = thomas.waitForResponse((r) => r.url().includes('app_set_budget'))
    await thomas.getByLabel(labels.budget.question).fill('900')
    await thomas.getByRole('button', { name: labels.budget.save }).click()
    expect((await ecriture).ok()).toBe(true)

    // Témoin : un commentaire écrit *après* le budget arrive bien chez Marie,
    // donc un événement budget aurait eu le temps d'arriver aussi.
    await thomas.getByRole('link', { name: labels.categoryNav.backToHub }).click()
    await ouvrirCategorie(thomas, labels.categories.destination)
    const fil = carte(thomas, 'Lisbonne')
    await fil.getByRole('button', { name: labels.comments.toggle(0) }).click()
    await fil.getByRole('textbox').fill('témoin')
    await fil.getByRole('button', { name: labels.comments.send }).click()
    await expect
      .poll(() => trames.slice(avant).some((t) => t.includes('témoin')), LIVE)
      .toBe(true)
    expect(trames.filter((t) => /budget_answers|"table":"(trips|categories)"/.test(t))).toEqual(
      [],
    )

    // ── Étape 4 : la relance nomme les manquants, sans pression ──────────
    await marie.getByRole('link', { name: labels.categoryNav.backToHub }).click()
    await marie.reload()
    await marie.getByRole('button', { name: labels.remind.cta }).click()
    const message = await marie
      .getByRole('dialog')
      .locator('p.whitespace-pre-wrap')
      .innerText()
    expect(message).toContain('Julie')
    expect(message).toContain('Thomas')
    // Ni l'organisatrice elle-même, ni le doublon qui a voté.
    expect(message).not.toMatch(/Marie|Tom\b/)
    expect(message).toContain(url)
    expect(message.replace(url, '')).not.toMatch(
      /urgent|retard|délai|avant le|dernier|vite|jours?\b|heures?\b/i,
    )
    await marie.getByRole('button', { name: labels.remind.close }).click()
    // Réservé à l'organisatrice.
    await julie.reload()
    await expect(julie.getByRole('heading', { name: TITRE })).toBeVisible()
    await expect(julie.getByRole('button', { name: labels.remind.cta })).toHaveCount(0)

    // ── Étape 5 : fusion du doublon ──────────────────────────────────────
    await marie.goto(`${url}/settings`)
    await marie.getByRole('button', { name: labels.participants.mergeOf('Tom') }).click()
    const dialogue = marie.getByRole('dialog')
    await dialogue.getByRole('combobox').selectOption({ label: 'Thomas' })
    await dialogue.getByRole('button', { name: labels.participants.mergeConfirm }).click()
    await expect(
      marie.getByRole('button', { name: labels.participants.renameOf('Tom') }),
    ).toHaveCount(0)

    // L'appareil du doublon retombe sur l'adhésion, sans rechargement.
    await expect(doublon.getByLabel(labels.join.nameLabel)).toBeVisible(LIVE)

    // Thomas a récupéré le vote.
    await thomas.reload()
    await expect(
      carte(thomas, 'Lisbonne').getByRole('radio', { name: labels.voting.yes }),
    ).toHaveAttribute('aria-checked', 'true')
    await expect(carte(thomas, 'Lisbonne').getByText(labels.voting.tally(1, 0, 0))).toBeVisible()

    // Et l'appareil écarté peut rejoindre à nouveau.
    await doublon.getByLabel(labels.join.nameLabel).fill('Tom bis')
    await doublon.getByRole('button', { name: labels.join.submit }).click()
    await expect(doublon.getByLabel(labels.join.nameLabel)).toHaveCount(0)

    // ── Renommer, puis supprimer ─────────────────────────────────────────
    await marie.getByRole('button', { name: labels.participants.renameOf('Julie') }).click()
    await marie
      .getByRole('textbox', { name: labels.participants.renameOf('Julie') })
      .fill('Juliette')
    await marie.getByRole('button', { name: labels.participants.save, exact: true }).last().click()
    await marie
      .getByRole('button', { name: labels.participants.removeOf('Juliette') })
      .click()
    await marie
      .getByRole('dialog')
      .getByRole('button', { name: labels.participants.removeConfirm })
      .click()
    await expect(
      marie.getByRole('button', { name: labels.participants.renameOf('Juliette') }),
    ).toHaveCount(0)
    await expect(julie.getByLabel(labels.join.nameLabel)).toBeVisible(LIVE)
  })
})

async function ouvrir(browser: Browser) {
  return (await browser.newContext()).newPage()
}

async function rejoindre(page: Page, url: string, prenom: string) {
  await page.goto(url)
  await page.getByLabel(labels.join.nameLabel).fill(prenom)
  await page.getByRole('button', { name: labels.join.submit }).click()
  await expect(page.getByText(labels.hub.progress(0, 2))).toBeVisible()
}

async function ouvrirCategorie(page: Page, nom: string) {
  await page
    .getByRole('link', { name: new RegExp(nom) })
    .first()
    .click()
  await expect(page.getByRole('heading', { name: nom, level: 1 })).toBeVisible()
}

async function voterOui(page: Page, titre: string) {
  const oui = carte(page, titre).getByRole('radio', { name: labels.voting.yes })
  const ecriture = page.waitForResponse((r) => r.url().includes('app_cast_vote'))
  await oui.click()
  expect((await ecriture).ok()).toBe(true)
}

function carte(page: Page, titre: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name: titre }) })
}
