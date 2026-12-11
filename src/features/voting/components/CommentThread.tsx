import { useState } from 'react'
import { ParticipantAvatar } from '@/components/common/ParticipantAvatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { labels } from '@/lib/labels'
import type { Comment, Participant } from '@/types/domain'

/** Les commentaires d'une proposition, repliés par défaut. Texte brut. */
export function CommentThread({
  optionTitle,
  comments,
  participants,
  meId,
  isOrganizer,
  onSend,
  onDelete,
}: {
  optionTitle: string
  comments: Comment[]
  participants: Participant[]
  meId: string
  isOrganizer: boolean
  /** Rejette si l'envoi échoue : le texte reste alors dans le champ. */
  onSend: (body: string) => Promise<unknown>
  onDelete: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const body = draft.trim()

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!body || sending) return
    setSending(true)
    try {
      await onSend(body)
      setDraft('')
    } catch {
      // L'erreur est affichée par l'écran ; on garde le texte.
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-2">
      <Button
        variant="ghost"
        className="self-start"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        {labels.comments.toggle(comments.length)}
      </Button>

      {open ? (
        <>
          <ul className="flex flex-col gap-3">
            {comments.map((comment) => {
              const author = participants.find((item) => item.id === comment.participant_id)
              return (
                <li key={comment.id} className="flex items-start gap-2 text-sm">
                  {author ? (
                    <span aria-hidden="true" className="flex">
                      <ParticipantAvatar participant={author} size="sm" />
                    </span>
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-text">
                      {author?.display_name ?? labels.comments.formerParticipant}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-text">{comment.body}</p>
                  </div>
                  {isOrganizer || comment.participant_id === meId ? (
                    <Button variant="link" onClick={() => onDelete(comment.id)}>
                      {labels.comments.delete}
                    </Button>
                  ) : null}
                </li>
              )
            })}
          </ul>

          <form onSubmit={(event) => void submit(event)} className="flex gap-2">
            <Input
              aria-label={labels.comments.inputLabel(optionTitle)}
              placeholder={labels.comments.placeholder}
              maxLength={1000}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
            <Button type="submit" disabled={!body || sending}>
              {labels.comments.send}
            </Button>
          </form>
        </>
      ) : null}
    </div>
  )
}
