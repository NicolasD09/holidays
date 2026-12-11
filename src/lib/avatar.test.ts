import { describe, expect, it } from 'vitest'
import { avatarFor } from '@/lib/avatar'

const bare = { id: '3f2b8c1e-0000-4000-8000-000000000001', avatar_emoji: null, avatar_color: null }

describe('avatarFor', () => {
  it('donne toujours le même avatar au même identifiant', () => {
    expect(avatarFor(bare)).toEqual(avatarFor({ ...bare }))
    expect(avatarFor(bare).emoji).toBeTruthy()
    expect(avatarFor(bare).color).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('préfère les valeurs enregistrées', () => {
    expect(avatarFor({ ...bare, avatar_emoji: '🐙', avatar_color: '#123456' })).toEqual({
      emoji: '🐙',
      color: '#123456',
    })
  })
})
