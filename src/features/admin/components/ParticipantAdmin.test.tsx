import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ParticipantAdmin } from '@/features/admin/components/ParticipantAdmin'
import { labels } from '@/lib/labels'
import type { Participant } from '@/types/domain'

const person = (id: string, name: string, organizer = false): Participant => ({
  id,
  trip_id: 'trip',
  display_name: name,
  avatar_emoji: null,
  avatar_color: null,
  auth_uid: null,
  is_organizer: organizer,
  created_at: '2026-01-01T00:00:00Z',
  last_seen_at: '2026-01-01T00:00:00Z',
})

function setup() {
  const props = { onRename: vi.fn(), onRemove: vi.fn(), onMerge: vi.fn() }
  render(
    <ParticipantAdmin
      participants={[person('m', 'Marie', true), person('t', 'Thomas'), person('d', 'Tom')]}
      pending={false}
      {...props}
    />,
  )
  return props
}

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))

describe('ParticipantAdmin', () => {
  it('ne propose ni suppression ni fusion sur la ligne de l’organisateur', () => {
    setup()
    const row = within(screen.getAllByRole('listitem')[0]!)
    expect(row.getByRole('button', { name: labels.participants.renameOf('Marie') })).toBeVisible()
    expect(
      row.queryByRole('button', { name: labels.participants.removeOf('Marie') }),
    ).not.toBeInTheDocument()
    expect(
      row.queryByRole('button', { name: labels.participants.mergeOf('Marie') }),
    ).not.toBeInTheDocument()
  })

  it('ne fusionne qu’après confirmation', async () => {
    const { onMerge } = setup()
    await click(labels.participants.mergeOf('Tom'))
    expect(onMerge).not.toHaveBeenCalled()

    const confirm = screen.getByRole('button', { name: labels.participants.mergeConfirm })
    expect(confirm).toBeDisabled()
    await userEvent.selectOptions(screen.getByLabelText(labels.participants.mergeInto), 't')
    expect(onMerge).not.toHaveBeenCalled()

    await userEvent.click(confirm)
    expect(onMerge).toHaveBeenCalledWith('d', 't')
  })

  it('ne supprime qu’après confirmation', async () => {
    const { onRemove } = setup()
    await click(labels.participants.removeOf('Tom'))
    expect(onRemove).not.toHaveBeenCalled()
    await click(labels.participants.removeConfirm)
    expect(onRemove).toHaveBeenCalledWith('d')
  })

  it('renomme en ligne', async () => {
    const { onRename } = setup()
    await click(labels.participants.renameOf('Tom'))
    const field = screen.getByRole('textbox')
    await userEvent.clear(field)
    await userEvent.type(field, ' Tomas ')
    await click(labels.participants.save)
    expect(onRename).toHaveBeenCalledWith('d', 'Tomas')
  })
})
