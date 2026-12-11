import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ParticipationList } from '@/components/common/ParticipationList'
import { labels } from '@/lib/labels'
import type { Participant } from '@/types/domain'

const person = (id: string, name: string): Participant => ({
  id,
  trip_id: 'trip',
  display_name: name,
  avatar_emoji: null,
  avatar_color: null,
  auth_uid: null,
  is_organizer: false,
  created_at: '2026-01-01T00:00:00Z',
  last_seen_at: '2026-01-01T00:00:00Z',
})

describe('ParticipationList', () => {
  it('range chaque prénom sous son groupe', () => {
    render(<ParticipationList answered={[person('1', 'Marie')]} missing={[person('2', 'Thomas')]} />)

    const answered = screen.getByRole('list', { name: labels.participation.answered })
    const missing = screen.getByRole('list', { name: labels.participation.missing })
    expect(within(answered).getByText('Marie')).toBeInTheDocument()
    expect(within(missing).getByText('Thomas')).toBeInTheDocument()
  })

  it('n’affiche rien quand il n’y a personne à nommer', () => {
    const { container } = render(<ParticipationList answered={[]} missing={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
