import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { BookOpen, Play, Timer } from 'lucide-react'
import type { AppState, Card, Deck, Grade, StudyMode, StudySession } from './domain/model'
import { gradeCard, restoreGrade, startSession } from './domain/study'
import type { useStudyMemory } from './useStudyMemory'
import { Dialog } from './Editors'
import { StudyView } from './StudyView'

export type StudyProps = {
  state: AppState
  commit: (next: AppState) => void
  finish: (session: StudySession, endedAt: number) => void
}

export function StudyButton({ state, commit, deck, finish }: StudyProps & { deck: Deck }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const current = state.session
  if (current?.deckId === deck.id) return <Link className="primary" to="/study"><Play />Resume</Link>

  function choose(mode: StudyMode | 'end') {
    try {
      if (mode === 'end') {
        if (!current) return
        commit({ ...state, session: null })
        finish(current, Date.now())
        return
      }
      commit(startSession(state, deck.id, mode, Date.now()))
      navigate('/study')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start studying.')
    }
  }

  return <>
    <button className="primary" onClick={() => { setOpen(true); setError('') }}><Play />Study</button>
    {open && <Dialog title={current ? 'Session in progress' : 'Study ' + deck.name} close={() => setOpen(false)}>
      {current ? <>
        <p>Resume your current session or end it now. Unanswered cards will stay unchanged.</p>
        <footer>
          <button className="secondary" onClick={() => choose('end')}>End session</button>
          <Link className="primary" to="/study">Resume session</Link>
        </footer>
      </> : <>
        <p>Study the cards due now. Choose your own pace or take 15 seconds per card.</p>
        <footer>
          <button className="secondary" onClick={() => choose('timed')}><Timer />Timed</button>
          <button className="primary" onClick={() => choose('normal')}><BookOpen />Normal</button>
        </footer>
      </>}
      {error && <p className="error" role="alert">{error}</p>}
    </Dialog>}
  </>
}

export function Study({ state, commit, finish, memory }: StudyProps & { memory: ReturnType<typeof useStudyMemory> }) {
  const { history, setHistory, cursor, getDeadline } = memory
  const [error, setError] = useState('')
  const { session } = state
  const deck = state.decks.find(d => d.id === session?.deckId)
  const card = session && state.cards.find(c => c.id === session.cardIds[session.reviews.length])
  if (!deck || !card || !session) return <Navigate to="/" replace />

  function save(next: AppState) {
    try {
      commit(next)
      setError('')
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to save progress.')
      return false
    }
  }

  function grade(outcome: Grade, at: number) {
    if (!card || !session) return false
    const next = gradeCard(state, card.id, outcome, at)
    if (!save(next.state)) return false
    if (next.finished) {
      finish(next.finished, at)
    } else if (session.mode === 'normal') {
      const review = next.state.session?.reviews.at(-1)
      const updated = next.state.cards.find(c => c.id === card.id)
      if (review && updated) {
        setHistory([...history.slice(0, cursor), { review, before: card.nextReviewAt, after: updated.nextReviewAt }])
      }
    }
    return true
  }

  function restore(direction: 'undo' | 'redo') {
    const step = history[direction === 'undo' ? cursor - 1 : cursor]
    if (step) save(restoreGrade(state, step, direction))
  }

  return <>
    {error && <p className="warning" role="alert">{error}</p>}
    <Turn key={card.id} card={card} session={session} deck={deck} testMode={state.settings.testMode}
      grade={grade} getDeadline={getDeadline}
      onUndo={cursor > 0 ? () => restore('undo') : undefined}
      onRedo={cursor < history.length ? () => restore('redo') : undefined}
      end={() => {
        if (save({ ...state, session: null })) finish(session, Date.now())
      }} />
  </>
}

function Turn({ card, deck, session, testMode, grade, getDeadline, onUndo, onRedo, end }: {
  card: Card; deck: Deck; session: StudySession; testMode: boolean
  grade: (outcome: Grade, at: number) => boolean
  getDeadline: () => number
  onUndo?: () => void; onRedo?: () => void; end: () => void
}) {
  const timed = session.mode === 'timed'
  const [seconds, setSeconds] = useState(15)
  const [revealed, setRevealed] = useState(false)
  const [exiting, setExiting] = useState(false)
  const submitted = useRef(false)

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [revealed])

  function submit(outcome: Grade) {
    if (submitted.current) return
    const deadline = getDeadline()
    const now = Date.now()
    const expired = now >= deadline
    if (!expired && (!revealed || outcome === 'timeout')) return
    submitted.current = true
    if (!grade(expired ? 'timeout' : outcome, expired ? deadline : now)) submitted.current = false
  }

  const expire = useEffectEvent(() => submit('timeout'))
  useLayoutEffect(() => {
    if (!timed) return
    const deadline = getDeadline()
    let timer: ReturnType<typeof setTimeout>
    function tick() {
      clearTimeout(timer)
      const left = deadline - Date.now()
      setSeconds(Math.max(0, Math.ceil(left / 1000)))
      if (left <= 0) expire()
      else timer = setTimeout(tick, left % 1000 || 1000)
    }
    tick()
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [timed, getDeadline])

  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (exiting || event.repeat || event.altKey || event.isComposing) return
    if (event.ctrlKey || event.metaKey) {
      const key = event.key.toLowerCase()
      if (timed || (key !== 'z' && key !== 'y')) return
      event.preventDefault()
      if (key === 'z') onUndo?.()
      else onRedo?.()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setExiting(true)
    } else if (event.key === ' ' && !revealed && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault()
      setRevealed(true)
    } else if (event.key === '1' || event.key === '2') {
      submit(event.key === '1' ? 'incorrect' : 'correct')
    }
  })
  useEffect(() => {
    const handle = (event: KeyboardEvent) => shortcut(event)
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [])

  return <>
    <StudyView {...{ card, session, deck, testMode, seconds, revealed, onUndo, onRedo }}
      onReveal={() => setRevealed(true)} onGrade={submit} onExit={() => setExiting(true)} />
    {exiting && <Dialog title="End session?" close={() => setExiting(false)}>
      <p>Keep the grades you’ve recorded and leave unanswered cards unchanged.{timed && ' The timer is still running.'}</p>
      <footer>
        <button className="secondary" onClick={() => setExiting(false)}>Keep studying</button>
        <button className="primary" onClick={end}>End session</button>
      </footer>
    </Dialog>}
  </>
}
