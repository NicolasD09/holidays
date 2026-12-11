import { describe, expect, it } from 'vitest'
import { qk } from '@/lib/queryKeys'
import { keysFor, type RealtimeChange } from '@/lib/realtimeKeys'

const ctx = { tripId: 't1', slug: 's1', meId: 'moi' }
const change = (
  table: RealtimeChange['table'],
  row: RealtimeChange['row'] = { category_id: 'c1', participant_id: 'autre' },
  event: RealtimeChange['event'] = 'INSERT',
) => keysFor({ table, event, row }, ctx)

describe('keysFor', () => {
  it('votes → résultats de la catégorie et progression', () => {
    expect(change('votes')).toEqual([qk.results('c1'), qk.progress('t1')])
  })

  it('availabilities → disponibilités et progression', () => {
    expect(change('availabilities')).toEqual([qk.availabilities('c1'), qk.progress('t1')])
  })

  it('mon propre vote ou ma propre disponibilité → rien', () => {
    const mine = { category_id: 'c1', participant_id: 'moi' }
    expect(change('votes', mine)).toEqual([])
    expect(change('availabilities', mine)).toEqual([])
  })

  it('options → propositions, résultats et progression', () => {
    expect(change('options', { category_id: 'c1' })).toEqual([
      qk.options('c1'),
      qk.results('c1'),
      qk.progress('t1'),
    ])
  })

  it('participants → liste, ma fiche, progression et aperçu', () => {
    expect(change('participants', {})).toEqual([
      qk.participants('t1'),
      qk.me('t1'),
      qk.progress('t1'),
      qk.tripPreview('s1'),
    ])
  })

  it('decisions → décisions, catégories, aperçu, progression et la catégorie', () => {
    expect(change('decisions', { category_id: 'c1' })).toEqual([
      qk.decisions('t1'),
      qk.categories('t1'),
      qk.tripPreview('s1'),
      qk.progress('t1'),
      ['category', 'c1'],
    ])
  })

  it('comments → les commentaires du sondage', () => {
    expect(change('comments', {})).toEqual([['trip', 't1', 'comments']])
  })

  it('un DELETE ne dit pas la catégorie : on invalide le préfixe', () => {
    expect(change('votes', {}, 'DELETE')).toEqual([['category'], qk.progress('t1')])
    expect(change('options', {}, 'DELETE')).toEqual([['category'], qk.progress('t1')])
  })
})
