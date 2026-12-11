import { describe, expect, it } from 'vitest'
import { reminderMessage, shareMessage, tripUrl } from '@/lib/share'

describe('partage du lien', () => {
  it('construit une URL absolue à partir de l’origine réelle', () => {
    expect(tripUrl('abc123', 'https://holidays.pages.dev')).toBe(
      'https://holidays.pages.dev/t/abc123',
    )
  })

  it('fonctionne sur une prévisualisation, sans variable d’environnement', () => {
    expect(tripUrl('xyz789', 'https://sprint-02.holidays.pages.dev')).toBe(
      'https://sprint-02.holidays.pages.dev/t/xyz789',
    )
  })

  it('met le lien en fin de message, pour qu’il reste cliquable', () => {
    const message = shareMessage('Vacances test', 'https://exemple.test/t/abc123')

    expect(message).toContain('Vacances test')
    expect(message.endsWith('https://exemple.test/t/abc123')).toBe(true)
  })
})

describe('message de relance', () => {
  const message = reminderMessage(
    'Vacances',
    ['Ana', 'Bilal', 'Chloé', 'Dina', 'Elio'],
    'https://exemple.test/t/abc123',
  )

  it('nomme tous les manquants et finit par le lien', () => {
    expect(message).toContain('Ana, Bilal, Chloé, Dina et Elio')
    expect(message.endsWith('https://exemple.test/t/abc123')).toBe(true)
  })

  it('reste factuel : ni urgence, ni délai (RM-15)', () => {
    expect(message).not.toMatch(/urgent|retard|délai|avant le|dernier|vite/i)
  })
})
