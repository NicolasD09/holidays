import type { QueryKey } from '@tanstack/react-query'
import { qk } from '@/lib/queryKeys'

/**
 * Quelles requêtes un événement temps réel périme (doc 04 §4.5). Pur : le
 * branchement à Supabase vit dans `lib/realtime.ts`.
 *
 * `budget_answers`, `trips` et `categories` sont absents exprès : ils ne sont
 * pas publiés.
 */
export type RealtimeTable =
  | 'votes'
  | 'options'
  | 'availabilities'
  | 'participants'
  | 'decisions'
  | 'comments'

export type RealtimeChange = {
  table: RealtimeTable
  event: 'INSERT' | 'UPDATE' | 'DELETE'
  /** Vide sur un DELETE : Supabase n'y met que la clé primaire. */
  row: { category_id?: string; participant_id?: string }
}

export function keysFor(
  { table, row }: RealtimeChange,
  { tripId, slug, meId }: { tripId: string; slug: string; meId: string },
): QueryKey[] {
  const category = row.category_id
  // Sans catégorie (DELETE), on ne sait pas laquelle : tout le préfixe.
  const perCategory = (...keys: ((id: string) => QueryKey)[]): QueryKey[] =>
    category ? keys.map((key) => key(category)) : [['category']]

  switch (table) {
    case 'votes':
    case 'availabilities':
      // Mon propre geste est déjà à l'écran (état optimiste).
      if (row.participant_id === meId) return []
      return [
        ...perCategory(table === 'votes' ? qk.results : qk.availabilities),
        qk.progress(tripId),
      ]
    case 'options':
      return [...perCategory(qk.options, qk.results), qk.progress(tripId)]
    case 'participants':
      return [qk.participants(tripId), qk.me(tripId), qk.progress(tripId), qk.tripPreview(slug)]
    case 'decisions':
      return [
        qk.decisions(tripId),
        qk.categories(tripId),
        qk.tripPreview(slug),
        qk.progress(tripId),
        ...perCategory((id) => ['category', id]),
      ]
    case 'comments':
      return [['trip', tripId, 'comments']]
  }
}
