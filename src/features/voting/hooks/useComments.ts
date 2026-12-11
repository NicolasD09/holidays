import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { addComment, deleteComment, listComments } from '@/features/voting/api/comments'
import { qk } from '@/lib/queryKeys'
import type { Comment } from '@/types/domain'

/**
 * Une seule requête pour tout le sondage, regroupée ici par proposition :
 * une requête par carte en ferait dix pour dix propositions.
 */
export function useComments(tripId: string, participantId: string, enabled: boolean) {
  const queryClient = useQueryClient()
  const key = qk.comments(tripId)
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })

  const query = useQuery({ queryKey: key, queryFn: () => listComments(tripId), enabled })

  const byOption = useMemo(() => {
    const map = new Map<string, Comment[]>()
    for (const comment of query.data ?? []) {
      map.set(comment.option_id, [...(map.get(comment.option_id) ?? []), comment])
    }
    return map
  }, [query.data])

  const add = useMutation({
    mutationFn: (input: { optionId: string; body: string }) =>
      addComment({ tripId, participantId, ...input }),
    onSuccess: refresh,
  })

  const remove = useMutation({ mutationFn: deleteComment, onSuccess: refresh })

  return { byOption, add, remove }
}
