import { supabase } from '@/lib/supabase'

/** Trois RPC réservées à l'organisateur (migration 12). */

export async function renameParticipant(participantId: string, name: string): Promise<void> {
  const { error } = await supabase.rpc('app_rename_participant', {
    p_participant: participantId,
    p_name: name,
  })
  if (error) throw error
}

export async function removeParticipant(participantId: string): Promise<void> {
  const { error } = await supabase.rpc('app_remove_participant', {
    p_participant: participantId,
  })
  if (error) throw error
}

/** `sourceId` est le doublon, supprimé ; `targetId` est la fiche gardée. */
export async function mergeParticipants(sourceId: string, targetId: string): Promise<void> {
  const { error } = await supabase.rpc('app_merge_participants', {
    p_source: sourceId,
    p_target: targetId,
  })
  if (error) throw error
}
