import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowLeft, PenLine, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import type { Card, Deck } from './domain/model'
import { isDue } from './domain/leitner'
import { deleteBasicCard, deleteDeck } from './domain/library'
import { removeClozeCard } from './domain/cloze'
import { CardEditor, ConfirmDelete, DeckEditor, DeckIcon, Dialog } from './Editors'
import { Flashcard } from './Flashcard'
import { StudyButton, type StudyProps } from './Study'

type Action = { type: 'add' | 'editDeck' | 'deleteDeck' }
  | { type: 'edit' | 'preview' | 'delete'; card: Card }

function Preview({ card, close }: { card: Card; close: () => void }) {
  const [revealed, setRevealed] = useState(false)
  return <Dialog title="Card preview" close={close}>
    <Flashcard {...card} revealed={revealed} />
    <footer><button className="primary" onClick={() => setRevealed(!revealed)}>
      {revealed ? 'Back to question' : 'Show answer'}
    </button></footer>
  </Dialog>
}

export function Cards({ state, now, deck, commit, finish }: StudyProps & { now: number; deck?: Deck }) {
  const navigate = useNavigate()
  const [action, setAction] = useState<Action | null>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const close = () => setAction(null)
  const props = { state, commit, close }
  const cards = deck ? state.cards.filter(c => c.deckId === deck.id) : state.cards
  const next = cards.reduce((time, card) => Math.min(time, card.nextReviewAt), Infinity)
  const names = new Map(state.decks.map(d => [d.id, d.name]))
  const search = query.trim().toLowerCase()
  const results = cards.filter(card =>
    (filter === 'all' || (filter === 'due') === isDue(card, now)) &&
    (card.question.toLowerCase().includes(search) || card.answer.toLowerCase().includes(search)))
  const removing = action?.type === 'delete' ? action.card : undefined

  return <>
    {deck ? <>
      <Link to="/" className="back"><ArrowLeft />Deck library</Link>
      <div className="heading">
        <h1><DeckIcon deck={deck} />{deck.name}</h1>
        <div className="actions">
          <button aria-label="Edit deck" title="Edit deck" onClick={() => setAction({ type: 'editDeck' })}><Pencil /></button>
          <button aria-label="Delete deck" title="Delete deck" onClick={() => setAction({ type: 'deleteDeck' })}><Trash2 /></button>
          {cards.length > 0 && <button className="secondary" onClick={() => setAction({ type: 'add' })}><Plus />Add card</button>}
          {cards.length > 0 && <button className="secondary" onClick={() => navigate('quiz')}><PenLine />Written quiz</button>}
          {(next <= now || deck.id === state.session?.deckId) && <StudyButton state={state} deck={deck} commit={commit} finish={finish} />}
        </div>
      </div>
    </> : <h1>All cards</h1>}
    {deck && cards.length > 0 && next > now && <p className="nextReview">
      No cards due. Next review · {new Date(next).toLocaleString()}
    </p>}
    {cards.length === 0 ?
      <section className="empty">
        <img src="/first-deck.svg" width="216" height="138" alt="" />
        <h2>{deck ? 'Add your first card' : 'No cards yet'}</h2>
        <p>{deck ? 'Start with a question and answer, or mark blanks in a sentence.' : 'Add cards to a deck and they’ll appear here.'}</p>
        {deck ? <button className="primary" onClick={() => setAction({ type: 'add' })}><Plus />Add card</button>
          : <Link className="primary" to="/">Go to library</Link>}
      </section> :
      <>
        <div className="toolbar">
          <label className="search"><Search />
            <input type="search" aria-label="Search cards" placeholder="Search questions or answers" value={query} onChange={e => setQuery(e.target.value)} />
          </label>
          <select aria-label="Review status" value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="all">All statuses</option><option value="due">Due</option><option value="later">Not due</option>
          </select>
        </div>
        {results.length === 0 ? <div className="notice">No matching cards.
          <button onClick={() => { setQuery(''); setFilter('all') }}>Clear filters</button>
        </div> : <ul className="cards">
          {results.map(card => <li key={card.id}>
            <button className="face" onClick={() => setAction({ type: 'preview', card })}>
              <strong>{card.question}</strong>
              <span>{card.answer}</span>
              <small>{!deck && names.get(card.deckId) + ' · '}{card.type === 'cloze' && 'Cloze · '}Box {card.box}</small>
            </button>
            <span className="due">{isDue(card, now) ? 'Due now' : new Date(card.nextReviewAt).toLocaleString()}</span>
            <div className="actions">
              <button aria-label="Edit card" title="Edit card" onClick={() => setAction({ type: 'edit', card })}><Pencil /></button>
              <button aria-label="Delete card" title="Delete card" onClick={() => setAction({ type: 'delete', card })}><Trash2 /></button>
            </div>
          </li>)}
        </ul>}
      </>}
    {deck && action?.type === 'editDeck' && <DeckEditor {...props} deck={deck} />}
    {deck && action?.type === 'deleteDeck' && <ConfirmDelete title="Delete deck?" close={close}
      remove={() => { commit(deleteDeck(state, deck.id)); navigate('/', { replace: true }) }}>
      This permanently deletes “{deck.name}”, all its cards and any unfinished session for this deck.
    </ConfirmDelete>}
    {deck && action?.type === 'add' && <CardEditor {...props} deckId={deck.id} />}
    {action?.type === 'edit' && <CardEditor {...props} deckId={action.card.deckId} card={action.card} />}
    {action?.type === 'preview' && <Preview card={action.card} close={close} />}
    {removing && <ConfirmDelete close={close} title="Delete card?"
      remove={() => commit(removing.type === 'basic' ? deleteBasicCard(state, removing.id) : removeClozeCard(state, removing.id))}>
      {removing.type === 'basic' ? 'This permanently deletes the card and its review progress.' :
        'This removes the selected blank and its review progress. Other blanks keep their schedules.'}
    </ConfirmDelete>}
  </>
}
