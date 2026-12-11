import { expect, test, type Page } from '@playwright/test'
import { labels } from '../src/lib/labels'

/**
 * Sprint 8 : ce que l'un fait apparaît chez l'autre **sans rechargement**.
 * Aucun `reload()` ni attente fixe ici : c'est tout l'objet du test.
 */

const configured = Boolean(process.env.VITE_SUPABASE_URL)
const LIVE = { timeout: 10_000 }

test.describe('temps réel', () => {
  test.skip(
    !configured,
    'Sans VITE_SUPABASE_URL ni clé publiable, la suite ne peut pas parler à holidays-dev.',
  )

  test('un vote, puis son retrait, bougent le score chez l’autre', async ({ browser }) => {
    const marie = await browser.newContext()
    const thomas = await browser.newContext()
    const pageMarie = await marie.newPage()
    const pageThomas = await thomas.newPage()

    await pageMarie.goto('/new')
    await pageMarie.getByLabel(labels.create.titleLabel).fill('Temps réel E2E')
    await pageMarie.getByLabel(labels.create.nameLabel).fill('Marie')
    await pageMarie.getByRole('button', { name: labels.create.submit }).click()
    const url = await pageMarie.getByLabel(labels.share.linkLabel).inputValue()
    await pageMarie.getByRole('button', { name: labels.share.continue }).click()

    await pageMarie.getByRole('button', { name: labels.addOption.open }).click()
    await pageMarie.getByLabel(labels.addOption.titleLabel).fill('Lisbonne')
    await pageMarie.getByRole('button', { name: labels.addOption.submit }).click()
    await expect(carte(pageMarie, 'Lisbonne')).toBeVisible()

    await pageThomas.goto(url)
    await pageThomas.getByLabel(labels.join.nameLabel).fill('Thomas')
    await pageThomas.getByRole('button', { name: labels.join.submit }).click()
    await expect(carte(pageThomas, 'Lisbonne')).toBeVisible()

    const oui = carte(pageMarie, 'Lisbonne').getByRole('radio', { name: labels.voting.yes })
    const score = carte(pageThomas, 'Lisbonne').getByText(labels.voting.tally(1, 0, 0))

    await oui.click()
    await expect.poll(() => score.count(), LIVE).toBeGreaterThan(0)

    // Un commentaire de Marie apparaît chez Thomas.
    const filMarie = carte(pageMarie, 'Lisbonne')
    await filMarie.getByRole('button', { name: labels.comments.toggle(0) }).click()
    await filMarie.getByRole('textbox').fill('On y va !')
    await filMarie.getByRole('button', { name: labels.comments.send }).click()
    const compteur = carte(pageThomas, 'Lisbonne').getByRole('button', {
      name: labels.comments.toggle(1),
    })
    await expect.poll(() => compteur.count(), LIVE).toBe(1)

    // Retaper le bouton retire le vote : un DELETE, que Supabase ne filtre pas.
    await oui.click()
    await expect.poll(() => score.count(), LIVE).toBe(0)

    await marie.close()
    await thomas.close()
  })
})

function carte(page: Page, titre: string) {
  return page.getByRole('article').filter({ has: page.getByRole('heading', { name: titre }) })
}
