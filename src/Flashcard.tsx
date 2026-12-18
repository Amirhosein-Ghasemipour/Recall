import styles from './App.module.css'

interface FlashcardProps {
  question: string
  answer: string
  revealed: boolean
}

export function Flashcard({ question, answer, revealed }: FlashcardProps) {
  return (
    <article className={styles.card} aria-live="polite" aria-atomic="true">
      <h2>{revealed ? 'Answer' : 'Question'}</h2>
      <p dir="auto">{revealed ? answer : question}</p>
    </article>
  )
}
