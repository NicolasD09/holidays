import { avatarFor } from '@/lib/avatar'
import { cn } from '@/lib/utils'
import type { Participant } from '@/types/domain'

/** La pastille d'un participant. Son prénom en est le libellé accessible. */
export function ParticipantAvatar({
  participant,
  size = 'md',
}: {
  participant: Participant
  size?: 'sm' | 'md'
}) {
  const { emoji, color } = avatarFor(participant)

  return (
    <span
      role="img"
      aria-label={participant.display_name}
      title={participant.display_name}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full',
        size === 'sm' ? 'size-6 text-sm' : 'size-9 text-lg',
      )}
      style={{ backgroundColor: color }}
    >
      {emoji}
    </span>
  )
}
