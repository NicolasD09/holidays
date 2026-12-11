import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useEffect } from 'react'
import { qk } from '@/lib/queryKeys'
import { keysFor, type RealtimeChange, type RealtimeTable } from '@/lib/realtimeKeys'
import { supabase } from '@/lib/supabase'

/** Les tables publiées (migrations 10 et suivantes). */
const TABLES: RealtimeTable[] = [
  'votes',
  'options',
  'availabilities',
  'participants',
  'decisions',
  'comments',
]

/** Peindre un calendrier émet un événement par jour : on les regroupe. */
const COALESCE_MS = 250

let channelCount = 0

/**
 * Abonne l'écran aux changements du sondage. Un événement ne fait
 * qu'**invalider** des requêtes : le cache n'est jamais patché, la RLS reste
 * seule juge de ce qu'on relit.
 */
export function useTripRealtime(
  ctx: { tripId: string; slug: string; meId: string } | null,
): void {
  const queryClient = useQueryClient()
  const tripId = ctx?.tripId
  const slug = ctx?.slug
  const meId = ctx?.meId

  useEffect(() => {
    if (!tripId || !slug || !meId) return

    const pending = new Map<string, QueryKey>()
    let timer: ReturnType<typeof setTimeout> | undefined

    function invalidate(key: QueryKey) {
      const allCategories = key.length === 1 && key[0] === 'category'
      void queryClient.invalidateQueries({
        queryKey: key,
        // Un DELETE d'autrui ne doit pas écraser mes votes optimistes.
        predicate: allCategories ? (query) => query.queryKey[2] !== 'my-votes' : undefined,
      })
    }

    function flush() {
      timer = undefined
      pending.forEach(invalidate)
      pending.clear()
    }

    function receive(change: RealtimeChange) {
      for (const key of keysFor(change, { tripId: tripId!, slug: slug!, meId: meId! })) {
        pending.set(JSON.stringify(key), key)
      }
      if (pending.size > 0) timer ??= setTimeout(flush, COALESCE_MS)
    }

    // Le suffixe évite de récupérer le canal précédent, encore en train de se
    // fermer (double montage en mode strict) : on ne peut plus s'y abonner.
    const channel = supabase.channel(`trip:${tripId}:${++channelCount}`)

    for (const table of TABLES) {
      for (const event of ['INSERT', 'UPDATE'] as const) {
        channel.on(
          'postgres_changes',
          { event, schema: 'public', table, filter: `trip_id=eq.${tripId}` },
          (payload) => receive({ table, event, row: payload.new }),
        )
      }
      // Supabase ne sait pas filtrer les DELETE ; la charge utile ne porte que
      // la clé primaire, donc rien ne fuit d'un sondage à l'autre.
      channel.on('postgres_changes', { event: 'DELETE', schema: 'public', table }, () =>
        receive({ table, event: 'DELETE', row: {} }),
      )
    }

    let subscribed = false
    channel.subscribe((status) => {
      if (status !== 'SUBSCRIBED') return
      // Reconnexion (téléphone sorti de veille) : des événements ont été
      // perdus, on relit tout.
      if (subscribed) {
        for (const key of [['trip', tripId], ['category'], qk.tripPreview(slug)]) invalidate(key)
      }
      subscribed = true
    })

    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [queryClient, tripId, slug, meId])
}
