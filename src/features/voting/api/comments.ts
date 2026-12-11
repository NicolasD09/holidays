import { supabase } from '@/lib/supabase'
import type { Comment } from '@/types/domain'

/** Tous les commentaires du sondage, du plus ancien au plus récent. */
export async function listComments(tripId: string): Promise<Comment[]> {
  const { data, error } = await supabase
    .from('comments')
    .select('*')
    .eq('trip_id', tripId)
    .order('created_at', { ascending: true })

  if (error) throw error
  return data
}

/** La policy `comments_insert` interdit de signer pour un autre. */
export async function addComment({
  tripId,
  optionId,
  participantId,
  body,
}: {
  tripId: string
  optionId: string
  participantId: string
  body: string
}): Promise<void> {
  const { error } = await supabase
    .from('comments')
    .insert({ trip_id: tripId, option_id: optionId, participant_id: participantId, body })

  if (error) throw error
}

export async function deleteComment(id: string): Promise<void> {
  const { error } = await supabase.from('comments').delete().eq('id', id)
  if (error) throw error
}
