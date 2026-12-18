import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Link, NavLink, Route, Routes, useLocation, useParams } from 'react-router'
import { Check, Copy, Layers, Monitor, Moon, Plus, Search, Settings, Sun, HardDrive } from 'lucide-react'
import '@fontsource-variable/geist'
import type { AppState, Deck, Theme } from './domain/model'
import { isDue } from './domain/leitner'
import { loadState, readRaw, saveState } from './storage'
import { DeckEditor, DeckIcon } from './Editors'
import { Cards } from './Cards'
import { Study, StudyButton } from './Study'
import './app.css'

type LibraryProps = { state: AppState; commit: (next: AppState) => void; now: number }

function Library({ state, now, commit, create }: LibraryProps & { create: () => void }) {
  const [query, setQuery] = useState('')
  const decks = state.decks.filter(d => d.name.toLowerCase().includes(query.trim().toLowerCase()))
  const counts = new Map(state.decks.map(d => [d.id, { total: 0, due: 0, next: Infinity }]))
  let due = 0
  for (const card of state.cards) {
    const count = counts.get(card.deckId)
    if (!count) continue
    count.total++
    count.next = Math.min(count.next, card.nextReviewAt)
    if (isDue(card, now)) {
      count.due++
      due++
    }
  }

  return <>
    <div className="heading">
      <h1>Deck library</h1>
      {state.decks.length > 0 && <button className="primary" onClick={create}><Plus />Create deck</button>}
    </div>
    <dl className="stats">
      <div><dt><Layers />Decks</dt><dd>{state.decks.length}</dd></div>
      <div><dt><Copy />Cards</dt><dd>{state.cards.length}</dd></div>
      <div><dt><Check />Due now</dt><dd>{due}</dd></div>
    </dl>
    {state.decks.length === 0 ?
      <section className="empty">
        <img src="/first-deck.svg" width="216" height="138" alt="" />
        <h2>Create your first deck</h2>
        <p>Pick a subject and add a few flashcards to start learning.</p>
        <button className="primary" onClick={create}><Plus />Create deck</button>
      </section> :
      <>
        <div className="toolbar">
          <h2>Your decks</h2>
          <label className="search"><Search />
            <input type="search" aria-label="Search decks" placeholder="Search decks" value={query} onChange={e => setQuery(e.target.value)} />
          </label>
        </div>
        <div className="grid">
          {decks.map(deck => {
            const count = counts.get(deck.id)
            if (!count) return null
            return <article className="deckTile" key={deck.id}>
              <Link to={deckPath(deck)} className="deck">
                <DeckIcon deck={deck} />
                <h3>{deck.name}</h3>
                <span>{count.total} {count.total === 1 ? 'card' : 'cards'}</span>
                <span className="due">{count.due} due</span>
              </Link>
              {count.due || state.session?.deckId === deck.id ?
                <StudyButton state={state} deck={deck} commit={commit} /> :
                <Link className="nextReview" to={deckPath(deck)}>{count.total ?
                  'Next review · ' + new Date(count.next).toLocaleString() : 'Add your first card'}</Link>}
            </article>
          })}
        </div>
        {!decks.length && <p className="notice">No decks match this search.</p>}
      </>}
  </>
}

function deckPath(deck: Deck) {
  return '/deck/' + encodeURIComponent(deck.id)
}

function DeckPage(props: LibraryProps) {
  const { id } = useParams()
  const deck = props.state.decks.find(d => d.id === id)
  return deck ? <Cards key={id} {...props} deck={deck} /> : <MissingDeck />
}

function MissingDeck() {
  return <section className="empty"><h1>Page unavailable</h1><Link to="/">Return to library</Link></section>
}

function Preferences({ state, commit }: Pick<LibraryProps, 'state' | 'commit'>) {
  const { settings } = state
  const themes = { system: Monitor, light: Sun, dark: Moon }
  const [error, setError] = useState('')
  function change(update: { theme: Theme } | { testMode: boolean }) {
    try {
      commit({ ...state, settings: { ...settings, ...update } })
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Settings could not be saved.')
    }
  }
  return <>
    <h1>Settings</h1>
    <section className="panel">
      <h2>Appearance</h2>
      <div className="choices">
        {(['system', 'light', 'dark'] as const).map(theme => {
          const Icon = themes[theme]
          return <button key={theme} aria-pressed={settings.theme === theme} onClick={() => change({ theme })}>
            <Icon />{theme}
          </button>
        })}
      </div>
      <label className="toggle">
        <input type="checkbox" checked={settings.testMode} onChange={e =>
          change({ testMode: e.target.checked })} />
        Test Mode
      </label>
      <p>Schedule new reviews in minutes instead of days. Existing review times stay the same.</p>
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  </>
}

function downloadOriginal() {
  const original = readRaw()
  if (original === null) return
  const url = URL.createObjectURL(new Blob([original], { type: 'text/plain' }))
  const link = document.createElement('a')
  link.download = 'recall-recovery.txt'
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function App() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  const [{ state, issue }, setLibrary] = useState(loadState)
  const [creating, setCreating] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const refresh = () => setNow(Date.now())
    const next = state.cards.reduce((time, card) =>
      card.nextReviewAt > now ? Math.min(time, card.nextReviewAt) : time, Infinity)
    const timer = Number.isFinite(next) ?
      setTimeout(refresh, Math.min(2_147_483_647, Math.max(0, next - Date.now()))) : undefined
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [now, state.cards])

  function commit(next: AppState) {
    if (issue === 'corrupt' && !window.confirm('Replace unreadable data with this new library? The original cannot be recovered afterwards.')) {
      throw new Error('Canceled. Your original data is untouched.')
    }
    if (issue !== 'unavailable') {
      try {
        saveState(next)
      } catch {
        setSaveError(true)
        throw new Error('Could not save. Check browser storage and try again.')
      }
    }
    setSaveError(false)
    setNow(Date.now())
    setLibrary({ state: next, issue: issue === 'unavailable' ? issue : null })
  }

  const props = { state, commit, now }
  if (pathname === '/study') return <div className="app studying" data-theme={state.settings.theme}>
    <Study {...props} />
  </div>
  return <div className="app" data-theme={state.settings.theme}>
    <aside>
      <Link to="/" className="brand"><img src="/recall.svg" width="34" height="34" alt="" />Recall</Link>
      <nav aria-label="Main">
        <NavLink to="/"><Layers />Deck library</NavLink>
        <NavLink to="/cards"><Copy />All cards</NavLink>
        <NavLink to="/settings"><Settings />Settings</NavLink>
      </nav>
      <div className="shortcuts">
        <div>Your decks<button aria-label="New deck" onClick={() => setCreating(true)}><Plus /></button></div>
        {state.decks.map(deck => <NavLink key={deck.id} to={deckPath(deck)}>
          <DeckIcon deck={deck} /><span>{deck.name}</span>
        </NavLink>)}
        {!state.decks.length && <p>No decks yet</p>}
      </div>
      {!issue && !saveError && <small><HardDrive />Saved on this device</small>}
    </aside>
    <main>
      {state.session && <Link className="back" to="/study">Resume unfinished session →</Link>}
      {issue === 'corrupt' && <div role="alert" className="warning">
        Recall couldn’t read your library. The original is safe until you confirm a replacement.
        <button onClick={downloadOriginal}>Download original</button>
      </div>}
      {issue === 'unavailable' && <p className="warning" role="alert">Storage unavailable. Changes will be lost on reload.</p>}
      {saveError && <p className="warning" role="alert">Saving failed. Check your browser’s storage.</p>}
      <Routes>
        <Route path="/" element={<Library {...props} create={() => setCreating(true)} />} />
        <Route path="/deck/:id" element={<DeckPage {...props} />} />
        <Route path="/cards" element={<Cards {...props} />} />
        <Route path="/settings" element={<Preferences {...props} />} />
        <Route path="*" element={<MissingDeck />} />
      </Routes>
    </main>
    {creating && <DeckEditor {...props} close={() => setCreating(false)} />}
  </div>
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing app root')
createRoot(root).render(<StrictMode><HashRouter><App /></HashRouter></StrictMode>)
