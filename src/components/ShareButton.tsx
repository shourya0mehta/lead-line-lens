import { useState } from 'react'

// Copies the result link. On phones it opens the share sheet instead, so the link can go straight to a landlord.
export default function ShareButton({ title }: { title: string }) {
  const [note, setNote] = useState('')

  async function share() {
    const url = window.location.href
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title, url })
        return
      } catch {
        /* closed the sheet; fall through to copying */
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setNote('Link copied')
    } catch {
      setNote('Copy the link from the address bar')
    }
    window.setTimeout(() => setNote(''), 2400)
  }

  return (
    <button type="button" className="btn btn-quiet" onClick={share}>
      {note || 'Share this result'}
    </button>
  )
}
