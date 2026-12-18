import { ArrowLeft, Check, Clock3, Redo2, Timer, Undo2, X } from 'lucide-react'
import { reviewPlan } from './domain/leitner'
import type { Box, Card, Deck, StudySession } from './domain/model'
import { summarize } from './domain/study'
import { DeckIcon } from './Editors'
import { Flashcard } from './Flashcard'
import styles from './StudyView.module.css'

type Choice = 'correct' | 'incorrect'

interface StudyViewProps {
  session: StudySession
  deck: Deck
  card: Card
  testMode: boolean
  revealed: boolean
  seconds: number
  onReveal: () => void
  onGrade: (grade: Choice) => void
  onExit: () => void
  onUndo?: () => void
  onRedo?: () => void
}

function preview(current: Box, grade: Choice, testMode: boolean) {
  const { box, interval } = reviewPlan(current, grade)
  const unit = testMode ? 'minute' : 'day'
  return `Box ${box} · Review in ${interval} ${unit}${interval === 1 ? '' : 's'}`
}

export function StudyView({
  session, deck, card, testMode, revealed, seconds, onReveal, onGrade, onExit, onUndo, onRedo,
}: StudyViewProps) {
  const { correct, incorrect } = summarize(session)
  const timed = session.mode === 'timed'
  const completed = session.reviews.length
  const total = session.cardIds.length

  return <section className={styles.study}>
    <header>
      <h1><DeckIcon deck={deck} /><span title={deck.name}>{deck.name}</span></h1>
      {timed && <span className={styles.timer} role="timer" data-warning={seconds <= 5}>
        <Timer />{seconds}s
      </span>}
      <button className="secondary" onClick={onExit}>
        <X />Exit<kbd aria-hidden="true">Esc</kbd>
      </button>
    </header>
    <div className={styles.review}>
      <div className={styles.status}>
        <span>Card {completed + 1} of {total} · Box {card.box}</span>
        <span className={styles.correct}><Check />{correct} correct</span>
        <span className={styles.incorrect}><X />{incorrect} incorrect</span>
      </div>
      <progress aria-label="Cards reviewed" value={completed} max={total} />
      <Flashcard question={card.question} answer={card.answer} revealed={revealed} />
      <div className={styles.controls} onClickCapture={e => {
        if (e.detail > 1) e.stopPropagation()
      }}>
        {revealed ? <>
          <button key="incorrect" className={styles.incorrect} aria-label="Missed it"
            aria-describedby="miss-preview" onClick={() => onGrade('incorrect')}>
            <span><X />Missed it<kbd aria-hidden="true">1</kbd></span>
            <small id="miss-preview">{preview(card.box, 'incorrect', testMode)}</small>
          </button>
          <button key="correct" className={styles.correct} aria-label="Got it"
            aria-describedby="hit-preview" onClick={() => onGrade('correct')}>
            <span><Check />Got it<kbd aria-hidden="true">2</kbd></span>
            <small id="hit-preview">{preview(card.box, 'correct', testMode)}</small>
          </button>
        </> : <button key="reveal" className="primary" onClick={onReveal}>
          Show answer<kbd aria-hidden="true">Space</kbd>
        </button>}
      </div>
      {!timed && <div className={styles.history}>
        <button disabled={!onUndo} onClick={onUndo}><Undo2 />Undo<kbd aria-hidden="true">Ctrl+Z</kbd></button>
        <button disabled={!onRedo} onClick={onRedo}><Redo2 />Redo<kbd aria-hidden="true">Ctrl+Y</kbd></button>
      </div>}
    </div>
  </section>
}

interface StudyResultsProps {
  session: StudySession
  deck: Deck
  endedAt: number
  onDone: () => void
}

export function StudyResults({ session, deck, endedAt, onDone }: StudyResultsProps) {
  const { correct, incorrect, accuracy, changed, timeouts } = summarize(session)
  const seconds = Math.max(0, Math.floor((endedAt - session.startedAt) / 1000))
  const complete = session.reviews.length === session.cardIds.length
  return <section className={styles.results}>
    <h1>{complete ? 'Session complete' : 'Session ended'}</h1>
    <p>{deck.name} · {session.reviews.length} of {session.cardIds.length} reviewed</p>
    <div className={styles.ring}>
      <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
        <circle cx="50" cy="50" r="46" stroke="var(--line)" />
        <circle cx="50" cy="50" r="46" stroke="var(--accent)" pathLength="100"
          strokeDasharray={`${accuracy} 100`} transform="rotate(-90 50 50)" />
      </svg>
      <strong>{accuracy}%</strong>
      Accuracy
    </div>
    <dl>
      <div><dt><Check className={styles.correct} />Correct</dt><dd>{correct}</dd></div>
      <div><dt><X className={styles.incorrect} />Incorrect</dt><dd>{incorrect}</dd></div>
      {session.mode === 'timed' && <div><dt><Timer />Timeouts</dt><dd>{timeouts}</dd></div>}
      <div><dt><Clock3 />Duration</dt><dd>{Math.floor(seconds / 60)}m {seconds % 60}s</dd></div>
      <div><dt>Cards that changed boxes</dt><dd>{changed}</dd></div>
    </dl>
    <button className="primary" onClick={onDone}><ArrowLeft />Back to library</button>
  </section>
}
