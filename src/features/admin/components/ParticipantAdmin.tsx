import { useState } from 'react'
import { ParticipantAvatar } from '@/components/common/ParticipantAvatar'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { labels } from '@/lib/labels'
import type { Participant } from '@/types/domain'

type Action = { kind: 'rename' | 'remove' | 'merge'; person: Participant }

/**
 * Les participants, vus par l'organisateur : renommer, supprimer, fusionner un
 * doublon. Supprimer et fusionner sont définitifs, donc toujours confirmés.
 */
export function ParticipantAdmin({
  participants,
  pending,
  onRename,
  onRemove,
  onMerge,
}: {
  participants: Participant[]
  pending: boolean
  onRename: (id: string, name: string) => void
  onRemove: (id: string) => void
  onMerge: (sourceId: string, targetId: string) => void
}) {
  const [action, setAction] = useState<Action | null>(null)
  const [name, setName] = useState('')
  const [targetId, setTargetId] = useState('')
  const close = () => setAction(null)
  const confirming = action && action.kind !== 'rename' ? action : null

  function start(kind: Action['kind'], person: Participant) {
    setName(person.display_name)
    setTargetId('')
    setAction({ kind, person })
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-semibold">{labels.participants.title}</h2>

      <ul className="flex flex-col gap-2">
        {participants.map((person) => (
          <li
            key={person.id}
            className="flex flex-col gap-2 rounded-[var(--radius-card)] border border-border bg-surface-2 p-3"
          >
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="flex">
                <ParticipantAvatar participant={person} />
              </span>
              <span className="min-w-0 break-words font-medium text-text">
                {person.display_name}
              </span>
              {person.is_organizer ? (
                <span className="text-sm text-text-muted">{labels.participants.organizer}</span>
              ) : null}
            </div>

            {action?.kind === 'rename' && action.person.id === person.id ? (
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  if (!name.trim()) return
                  onRename(person.id, name.trim())
                  close()
                }}
              >
                <Input
                  className="flex-1"
                  aria-label={labels.participants.renameOf(person.display_name)}
                  maxLength={40}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
                <Button type="submit" disabled={pending || !name.trim()}>
                  {labels.participants.save}
                </Button>
                <Button type="button" variant="ghost" onClick={close}>
                  {labels.participants.cancel}
                </Button>
              </form>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={pending}
                  aria-label={labels.participants.renameOf(person.display_name)}
                  onClick={() => start('rename', person)}
                >
                  {labels.participants.rename}
                </Button>
                {person.is_organizer ? null : (
                  <>
                    <Button
                      variant="outline"
                      disabled={pending}
                      aria-label={labels.participants.mergeOf(person.display_name)}
                      onClick={() => start('merge', person)}
                    >
                      {labels.participants.merge}
                    </Button>
                    <Button
                      variant="outline"
                      className="border-no text-no"
                      disabled={pending}
                      aria-label={labels.participants.removeOf(person.display_name)}
                      onClick={() => start('remove', person)}
                    >
                      {labels.participants.remove}
                    </Button>
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>

      {confirming ? (
        <Dialog open onOpenChange={(open) => (open ? null : close())}>
          <DialogContent>
            <DialogTitle className="text-xl font-semibold">
              {confirming.kind === 'merge'
                ? labels.participants.mergeOf(confirming.person.display_name)
                : labels.participants.removeOf(confirming.person.display_name)}
            </DialogTitle>
            <DialogDescription className="text-text-muted">
              {confirming.kind === 'merge'
                ? labels.participants.mergeWarning(confirming.person.display_name)
                : labels.participants.removeWarning}
            </DialogDescription>

            {confirming.kind === 'merge' ? (
              <label className="flex flex-col gap-1 text-sm font-medium">
                {labels.participants.mergeInto}
                <select
                  value={targetId}
                  onChange={(event) => setTargetId(event.target.value)}
                  className="h-11 rounded-[var(--radius-control)] border border-border-strong bg-surface px-3 text-base text-text"
                >
                  <option value="">{labels.participants.mergeChoose}</option>
                  {participants
                    .filter((person) => person.id !== confirming.person.id)
                    .map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.display_name}
                      </option>
                    ))}
                </select>
              </label>
            ) : null}

            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" onClick={close}>
                {labels.participants.cancel}
              </Button>
              <Button
                className="bg-no text-vote-fg hover:bg-no"
                disabled={pending || (confirming.kind === 'merge' && !targetId)}
                onClick={() => {
                  if (confirming.kind === 'merge') onMerge(confirming.person.id, targetId)
                  else onRemove(confirming.person.id)
                  close()
                }}
              >
                {confirming.kind === 'merge'
                  ? labels.participants.mergeConfirm
                  : labels.participants.removeConfirm}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      ) : null}
    </section>
  )
}
