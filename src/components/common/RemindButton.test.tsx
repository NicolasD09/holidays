import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { RemindButton } from '@/components/common/RemindButton'
import { labels } from '@/lib/labels'

const button = () => screen.queryByRole('button', { name: labels.remind.cta })

describe('RemindButton', () => {
  it('n’existe pas pour un participant', () => {
    render(<RemindButton isOrganizer={false} title="V" slug="abc" missing={['Thomas']} />)
    expect(button()).not.toBeInTheDocument()
  })

  it('n’existe pas quand personne ne manque', () => {
    render(<RemindButton isOrganizer title="V" slug="abc" missing={[]} />)
    expect(button()).not.toBeInTheDocument()
  })

  it('montre à l’organisateur le message qui nomme les manquants', async () => {
    render(<RemindButton isOrganizer title="V" slug="abc" missing={['Thomas']} />)
    await userEvent.click(button()!)
    expect(screen.getByText(/il manque encore l’avis de Thomas/)).toBeInTheDocument()
  })
})
