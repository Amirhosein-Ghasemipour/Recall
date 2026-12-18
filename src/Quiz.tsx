import { useState } from 'react'
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'
import type { Card, Deck } from './domain/model'
import { gradeAnswer, type QuizAnswer } from './domain/quiz'
import { DeckIcon } from './Editors'
import study from './StudyView.module.css'
import styles from './Quiz.module.css'

interface QuizProps {
  deck: Deck
  cards: readonly Card[]
  onDone: () => void
}

function Answers({ result }: { result: QuizAnswer }) {
  return <dl className={styles.answers}>
    <div><dt>Your answer</dt><dd dir="auto">{result.submitted.trim() || 'No answer'}</dd></div>
    <div><dt>Correct answer</dt><dd dir="auto">{result.answer}</dd></div>
  </dl>
}

export function Quiz({ deck, cards, onDone }: QuizProps) {
  const [index, setIndex] = useState(0)
  const [draft, setDraft] = useState('')
  const [answers, setAnswers] = useState<QuizAnswer[]>([])
  const card = cards[index]
  const result = answers[index]

  if (!card) {
    const missed = answers.filter(answer => !answer.correct)
    return <section className={study.study}>
      <header>
        <h1>Quiz results</h1>
        <button className="secondary" onClick={onDone}><ArrowLeft />Back to deck</button>
      </header>
      <p className={styles.name}>{deck.name}</p>
      {answers.length === 0 ? <p>Add cards to this deck to start a quiz.</p> :
        <div className={styles.totals}>
          <span className={study.correct}><Check />{answers.length - missed.length} correct</span>
          <span className={study.incorrect}><X />{missed.length} incorrect</span>
        </div>}
      {missed.length > 0 && <>
        <h2>Missed questions</h2>
        <ul className={styles.misses}>
          {missed.map(answer => <li key={answer.id}>
            <h3 dir="auto">{answer.question}</h3>
            <Answers result={answer} />
          </li>)}
        </ul>
      </>}
    </section>
  }

  return <section className={study.study}>
    <header>
      <h1><DeckIcon deck={deck} /><span title={deck.name}>{deck.name}</span></h1>
      <button className="secondary" onClick={onDone}><X />Exit</button>
    </header>
    <div className={study.review} key={card.id}>
      <div className={study.status}>Written quiz · Card {index + 1} of {cards.length}</div>
      <progress aria-label="Questions answered" value={answers.length} max={cards.length} />
      <div className={styles.question}>
        <h2 id="question" dir="auto">{card.question}</h2>
        {result ? <div role="status">
          {result.correct
            ? <strong className={study.correct}><Check />Correct</strong>
            : <strong className={study.incorrect}><X />Incorrect</strong>}
          <Answers result={result} />
        </div> : <label>Your answer
          <textarea dir="auto" autoFocus aria-describedby="question" value={draft}
            autoCapitalize="off" spellCheck={false} onChange={event => setDraft(event.target.value)} />
        </label>}
      </div>
      <div className={styles.action} onClickCapture={event => {
        if (event.detail > 1) event.stopPropagation()
      }}>
        {result ? <button className="primary" key="next" onClick={() => {
          setDraft('')
          setIndex(index + 1)
        }}>{index + 1 === cards.length ? 'See results' : 'Next card'}<ArrowRight /></button>
          : <button className="primary" key="check" onClick={() => setAnswers([...answers, gradeAnswer(card, draft)])}>
            Check answer
          </button>}
      </div>
    </div>
  </section>
}
