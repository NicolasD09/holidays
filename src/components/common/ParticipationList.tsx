import { useId } from 'react'
import { ParticipantAvatar } from '@/components/common/ParticipantAvatar'
import { labels } from '@/lib/labels'
import type { Participant } from '@/types/domain'

/**
 * Qui s'est prononcé, qui pas encore. Un constat, jamais un reproche : ni
 * délai, ni couleur d'alerte (RM-15).
 */
export function ParticipationList({
  answered,
  missing,
}: {
  answered: Participant[]
  missing: Participant[]
}) {
  if (answered.length === 0 && missing.length === 0) return null

  return (
    <section className="flex flex-col gap-3">
      <Group title={labels.participation.answered} people={answered} />
      <Group title={labels.participation.missing} people={missing} />
    </section>
  )
}

function Group({ title, people }: { title: string; people: Participant[] }) {
  const id = useId()
  if (people.length === 0) return null

  return (
    <div className="flex flex-col gap-1">
      <h2 id={id} className="text-sm font-medium text-text-muted">
        {title}
      </h2>
      <ul aria-labelledby={id} className="flex flex-wrap gap-x-4 gap-y-2">
        {people.map((person) => (
          <li key={person.id} className="flex items-center gap-1.5 text-sm text-text">
            {/* Décoratif ici : le prénom est écrit juste à côté. */}
            <span aria-hidden="true" className="flex">
              <ParticipantAvatar participant={person} size="sm" />
            </span>
            {person.display_name}
          </li>
        ))}
      </ul>
    </div>
  )
}
