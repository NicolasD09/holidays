import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CommentThread } from '@/features/voting/components/CommentThread'
import { labels } from '@/lib/labels'
import type { Comment, Participant } from '@/types/domain'

const comment = (id: string, participantId: string | null, body: string): Comment => ({
  id,
  trip_id: 'trip',
  option_id: 'opt',
  participant_id: participantId,
  body,
  created_at: '2026-01-01T00:00:00Z',
})

const marie: Participant = {
  id: 'marie',
  trip_id: 'trip',
  display_name: 'Marie',
  avatar_emoji: null,
  avatar_color: null,
  auth_uid: null,
  is_organizer: false,
  created_at: '2026-01-01T00:00:00Z',
  last_seen_at: '2026-01-01T00:00:00Z',
}

function setup(comments: Comment[], meId = 'marie', isOrganizer = false) {
  const onSend = vi.fn().mockResolvedValue(undefined)
  const onDelete = vi.fn()
  render(
    <CommentThread
      optionTitle="Lisbonne"
      comments={comments}
      participants={[marie]}
      meId={meId}
      isOrganizer={isOrganizer}
      onSend={onSend}
      onDelete={onDelete}
    />,
  )
  return { onSend, onDelete }
}

const open = (count: number) =>
  userEvent.click(screen.getByRole('button', { name: labels.comments.toggle(count) }))

describe('CommentThread', () => {
  it('annonce le nombre, replié', () => {
    setup([comment('1', 'marie', 'a'), comment('2', null, 'b'), comment('3', 'marie', 'c')])
    expect(screen.getByRole('button', { name: '💬 3 commentaires' })).toBeInTheDocument()
    expect(screen.queryByText('a')).not.toBeInTheDocument()
  })

  it('nomme l’auteur, ou « Ancien participant »', async () => {
    setup([comment('1', 'marie', 'a'), comment('2', null, 'b')])
    await open(2)
    expect(screen.getByText('Marie')).toBeInTheDocument()
    expect(screen.getByText(labels.comments.formerParticipant)).toBeInTheDocument()
  })

  it('n’envoie pas un commentaire vide', async () => {
    setup([])
    await open(0)
    await userEvent.type(screen.getByRole('textbox'), '   ')
    expect(screen.getByRole('button', { name: labels.comments.send })).toBeDisabled()
  })

  it('envoie le texte sans ses espaces et vide le champ', async () => {
    const { onSend } = setup([])
    await open(0)
    await userEvent.type(screen.getByRole('textbox'), ' Top ! ')
    await userEvent.click(screen.getByRole('button', { name: labels.comments.send }))
    expect(onSend).toHaveBeenCalledWith('Top !')
    expect(screen.getByRole('textbox')).toHaveValue('')
  })

  it('ne propose de supprimer que son commentaire, sauf à l’organisateur', async () => {
    setup([comment('1', 'autre', 'a')])
    await open(1)
    expect(
      screen.queryByRole('button', { name: labels.comments.delete }),
    ).not.toBeInTheDocument()
  })

  it('laisse l’organisateur supprimer', async () => {
    const { onDelete } = setup([comment('1', 'autre', 'a')], 'marie', true)
    await open(1)
    await userEvent.click(screen.getByRole('button', { name: labels.comments.delete }))
    expect(onDelete).toHaveBeenCalledWith('1')
  })
})
