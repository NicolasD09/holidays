import { expect, test, type Page } from '@playwright/test'
import { labels } from '../src/lib/labels'

/**
 * Vote à l'aveugle de bout en bout (tâche 7.1) : l'organisatrice l'active,
 * un second appareil ne voit aucun score avant d'avoir voté.
 */

const configured = Boolean(process.env.VITE_SUPABASE_URL)

test.describe('vote à l’aveugle', () => {
  test.skip(
    !configured,
    'Sans VITE_SUPABASE_URL ni clé publiable, la suite ne peut pas parler à holidays-dev.',
  )

  test('les scores n’apparaissent qu’après avoir voté', async ({ browser }) => {
    const marie = await browser.newContext()
    const thomas = await browser.newContext()
    const pageMarie = await marie.newPage()
    const pageThomas = await thomas.newPage()

    await pageMarie.goto('/new')
    await pageMarie.getByLabel(labels.create.titleLabel).fill('Aveugle E2E')
    await pageMarie.getByLabel(labels.create.nameLabel).fill('Marie')
    await pageMarie.getByRole('button', { name: labels.create.submit }).click()
    const url = await pageMarie.getByLabel(labels.share.linkLabel).inputValue()
    await pageMarie.getByRole('button', { name: labels.share.continue }).click()

    await pageMarie.getByRole('button', { name: labels.addOption.open }).click()
    await pageMarie.getByLabel(labels.addOption.titleLabel).fill('Lisbonne')
    await pageMarie.getByRole('button', { name: labels.addOption.submit }).click()
    await oui(pageMarie).click()
    await expect(score(pageMarie, 1)).toBeVisible()

    await pageMarie.getByRole('link', { name: labels.hub.settings }).click()
    await pageMarie.getByRole('checkbox', { name: labels.tripSettings.blindMode }).check()
    await pageMarie.getByRole('button', { name: labels.tripSettings.save }).first().click()
    await expect(pageMarie.getByText(labels.tripSettings.saved)).toBeVisible()

    await pageThomas.goto(url)
    await pageThomas.getByLabel(labels.join.nameLabel).fill('Thomas')
    await pageThomas.getByRole('button', { name: labels.join.submit }).click()
    await expect(pageThomas.getByText(labels.voting.blindNotice)).toBeVisible()
    await expect(score(pageThomas, 1)).toHaveCount(0)

    await oui(pageThomas).click()
    await expect(score(pageThomas, 2)).toBeVisible()

    await marie.close()
    await thomas.close()
  })
})

function carte(page: Page) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'Lisbonne' }) })
}

function oui(page: Page) {
  return carte(page).getByRole('radio', { name: labels.voting.yes })
}

function score(page: Page, yes: number) {
  return carte(page).getByText(labels.voting.tally(yes, 0, 0))
}
