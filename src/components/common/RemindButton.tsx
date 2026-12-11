import { useState } from 'react'
import { ShareSheet } from '@/components/common/ShareSheet'
import { Button } from '@/components/ui/button'
import { labels } from '@/lib/labels'
import { reminderMessage, tripUrl } from '@/lib/share'

/**
 * « Relancer » : l'organisateur obtient un message à coller dans le groupe.
 * L'application n'envoie rien elle-même.
 */
export function RemindButton({
  isOrganizer,
  title,
  slug,
  missing,
}: {
  isOrganizer: boolean
  title: string
  slug: string
  missing: string[]
}) {
  const [open, setOpen] = useState(false)
  if (!isOrganizer || missing.length === 0) return null

  const url = tripUrl(slug)

  return (
    <>
      <Button variant="outline" className="self-start" onClick={() => setOpen(true)}>
        {labels.remind.cta}
      </Button>
      {open ? (
        <ShareSheet
          open
          title={title}
          url={url}
          message={reminderMessage(title, missing, url)}
          onContinue={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}
