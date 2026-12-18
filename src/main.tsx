import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Eye, Globe, RotateCcw } from 'lucide-react'
import '@fontsource-variable/geist'
import { Flashcard } from './Flashcard'
import styles from './App.module.css'

function App() {
  const [revealed, setRevealed] = useState(false)

  return (
    <main className={styles.preview}>
      <h1><img src="/recall.svg" width="38" height="38" alt="" />Recall</h1>
      <section aria-label="Flashcard preview">
        <header>
          <Globe size={17} aria-hidden="true" />
          Geography
          <span>Sample card</span>
        </header>
        <Flashcard
          question="What is the highest mountain in the Alps?"
          answer="Mont Blanc"
          revealed={revealed}
        />
      </section>
      <button type="button" onClick={() => setRevealed(!revealed)}>
        {revealed ? <RotateCcw size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        {revealed ? 'Back to question' : 'Show answer'}
      </button>
    </main>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing app root')

createRoot(root).render(<StrictMode><App /></StrictMode>)
