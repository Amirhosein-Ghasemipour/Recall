import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { exportBackup, parseBackup } from './backup'
import type { AppState } from './domain/model'
import { Dialog } from './Editors'
import { readRaw } from './storage'

type Props = { state: AppState; commit: (next: AppState) => void }
type Pending = { name: string; next: AppState; original: AppState; stored: string | null | undefined }

function downloadText(text: string, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.download = name
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function RecoveryNotice() {
  const [failed, setFailed] = useState(false)
  function recover() {
    try {
      const original = readRaw()
      if (original === null) throw new Error('Missing original')
      downloadText(original, 'recall-recovery.txt', 'text/plain')
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }
  return <div role="alert" className="warning">
    Recall couldn’t read your library. The original is safe until you confirm a replacement.
    <button onClick={recover}>Download original</button>
    {failed && <p>Could not download the original. Check browser storage and try again.</p>}
  </div>
}

function snapshot() {
  try {
    return readRaw()
  } catch {
    return undefined
  }
}

export function Backups({ state, commit }: Props) {
  const input = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Pending | null>(null)
  const [reading, setReading] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')

  function download() {
    setError('')
    setStatus('')
    try {
      downloadText(exportBackup(state), 'recall-backup.json', 'application/json')
      setStatus('Download started for recall-backup.json.')
    } catch {
      setError('Could not download the backup. Try again.')
    }
  }

  async function preview(file: File) {
    setError('')
    setStatus('')
    setPending(null)
    setReading(true)
    const stored = snapshot()
    try {
      const next = parseBackup(await file.text(), state.settings)
      setPending({ name: file.name, next, original: state, stored })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not read the backup.')
    } finally {
      setReading(false)
    }
  }

  function replace() {
    if (!pending) return
    setPending(null)
    if (pending.original !== state || pending.stored !== snapshot()) {
      setError('Your library changed. Review the latest changes and select the file again.')
      return
    }
    try {
      commit(pending.next)
      setStatus('Library imported. Your settings are unchanged.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not import the backup.')
    }
  }

  return <section className="panel">
    <h2>Backups</h2>
    <p>Save your decks, cards and review schedules. Backups exclude settings and unfinished sessions.</p>
    <div className="choices">
      <button className="secondary" onClick={download} disabled={reading}><Download />Export JSON</button>
      <button className="secondary" onClick={() => input.current?.click()} disabled={reading}><Upload />Import JSON</button>
      <input hidden ref={input} type="file" accept=".json,application/json" aria-label="Choose a JSON backup"
        disabled={reading} onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void preview(file)
        }} />
    </div>
    {error && <p role="alert" className="warning">{error}</p>}
    {(reading || status) && <p role="status">{reading ? 'Checking backup…' : status}</p>}
    {pending && <Dialog title="Replace library" close={() => setPending(null)}>
      <p>
        <strong>{pending.name}</strong> contains {pending.next.decks.length} {pending.next.decks.length === 1 ? 'deck' : 'decks'}
        {' '}and {pending.next.cards.length} {pending.next.cards.length === 1 ? 'card' : 'cards'}.
      </p>
      <p className="warning">
        This replaces all current decks, cards and review schedules. Any unfinished session will end.
        You can’t undo this.
      </p>
      <footer>
        <button className="secondary" onClick={() => setPending(null)}>Cancel</button>
        <button className="danger" onClick={replace}>Replace library</button>
      </footer>
    </Dialog>}
  </section>
}
