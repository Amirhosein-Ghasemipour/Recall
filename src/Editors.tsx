import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Atom, BookOpen, Brackets, Calculator, Check, Code, Globe, Languages, Music, X } from 'lucide-react'
import type { AppState, Card, Deck } from './domain/model'
import { saveBasicCard, saveDeck } from './domain/library'
import { parseCloze, saveCloze } from './domain/cloze'

type Props = { state: AppState; commit: (next: AppState) => void; close: () => void }

const icons = { Book: BookOpen, Globe, Code, Calculator, Languages, Science: Atom, Music }
const colors = { Indigo: '#6366f1', Sky: '#0284c7', Teal: '#0d9488', Orange: '#ea750d', Pink: '#db4785', Violet: '#8b5cf6' }
const newId = () => crypto.randomUUID()

export function DeckIcon({ deck }: { deck: Pick<Deck, 'color' | 'icon'> }) {
  const Icon = Object.entries(icons).find(([name]) => name === deck.icon)?.[1] ?? BookOpen
  const color = Object.entries(colors).find(([name]) => name === deck.color)?.[1] ?? colors.Indigo
  return <span className="symbol" style={{ color }}><Icon /></span>
}

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    dialog?.querySelector<HTMLElement>('input, textarea')?.focus()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={close}>
    <header><h2 id="dialog-title">{title}</h2><button aria-label="Close" onClick={close}><X /></button></header>
    {children}
  </dialog>
}

function Editor({ title, submit, close, save, another, children, danger }: {
  title: string; submit: string; close: () => void; save: () => void
  another?: () => void; children: ReactNode; danger?: boolean
}) {
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  function apply(again: boolean) {
    try {
      save()
      if (again && another) {
        another()
        setSaved(true)
        setError('')
      } else close()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save your changes.')
    }
  }
  return <Dialog title={title} close={close}>
    <form onSubmit={e => { e.preventDefault(); apply(false) }} onInput={() => { setError(''); setSaved(false) }}>
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      {saved && !error && <p role="status">Saved. Ready for another card.</p>}
      <footer>
        {another ? <button type="button" className="secondary" onClick={() => apply(true)}>Save &amp; add another</button>
          : <button type="button" className="secondary" onClick={close}>Cancel</button>}
        <button className={danger ? 'danger' : 'primary'}>{submit}</button>
      </footer>
    </form>
  </Dialog>
}

export function ConfirmDelete({ title, close, remove, children }: {
  title: string; close: () => void; remove: () => void; children: ReactNode
}) {
  return <Editor title={title} submit="Delete" close={close} save={remove} danger><p>{children}</p></Editor>
}

export function DeckEditor({ state, commit, close, deck }: Props & { deck?: Deck }) {
  const [name, setName] = useState(deck?.name ?? '')
  const [icon, setIcon] = useState(deck?.icon ?? 'Book')
  const [color, setColor] = useState(deck?.color ?? 'Indigo')
  function save() {
    commit(saveDeck(state, { id: deck?.id ?? newId(), name, icon, color }))
  }
  return <Editor title={deck ? 'Edit deck' : 'Create deck'} submit={deck ? 'Save changes' : 'Create deck'} close={close} save={save}>
    <label>Deck name<input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. World geography" /></label>
    <fieldset><legend>Icon</legend>
      {Object.keys(icons).map(key => <button type="button" key={key} aria-label={key}
        aria-pressed={key === icon} onClick={() => setIcon(key)}><DeckIcon deck={{ icon: key, color }} /></button>)}
    </fieldset>
    <fieldset className="swatches"><legend>Color</legend>
      {Object.entries(colors).map(([key, shade]) => <button type="button" key={key} aria-label={key}
        aria-pressed={color === key} style={{ backgroundColor: shade }} onClick={() => setColor(key)}>
        {color === key && <Check />}</button>)}
    </fieldset>
  </Editor>
}

function ClozePreview({ text }: { text: string }) {
  if (!text) return <p>Wrap each answer in [[double brackets]] to create a blank.</p>
  let blanks
  try {
    blanks = parseCloze(text)
  } catch (e) {
    return <p>{e instanceof Error && e.message}</p>
  }
  return <ol className="blanks">{blanks.map((blank, i) =>
    <li key={i}>{blank.question} <strong>{blank.answer}</strong></li>)}</ol>
}

export function CardEditor({ state, commit, close, deckId, card }: Props & { deckId: string; card?: Card }) {
  const source = card?.type === 'cloze' ? state.clozeSources.find(s => s.id === card.sourceId) : undefined
  const [cloze, setCloze] = useState(Boolean(source))
  const [question, setQuestion] = useState(card?.question ?? '')
  const [answer, setAnswer] = useState(card?.answer ?? '')
  const [text, setText] = useState(source?.text ?? '')
  const first = useRef<HTMLTextAreaElement>(null)

  function markBlank() {
    const field = first.current
    if (!field) return
    const { selectionStart: start, selectionEnd: end } = field
    setText(text.slice(0, start) + '[[' + text.slice(start, end) + ']]' + text.slice(end))
    field.focus()
    requestAnimationFrame(() => field.setSelectionRange(start + 2, end + 2))
  }

  function save() {
    const now = Date.now()
    const next = cloze
      ? saveCloze(state, { id: source?.id ?? newId(), text, deckId }, now, newId)
      : saveBasicCard(state, { id: card?.id ?? newId(), deckId, question, answer }, now)
    commit(next)
  }
  function another() {
    setText('')
    setQuestion('')
    setAnswer('')
    first.current?.focus()
  }

  return <Editor key={String(cloze)} title={card ? 'Edit card' : 'Add card'} submit="Save" close={close}
    save={save} another={card ? undefined : another}>
    {!card && <div className="choices">
      <button type="button" aria-pressed={!cloze} onClick={() => setCloze(false)}>Basic</button>
      <button type="button" aria-pressed={cloze} onClick={() => setCloze(true)}>Cloze</button>
    </div>}
    {cloze ? <>
      <label>Cloze text<textarea ref={first} value={text} onChange={e => setText(e.target.value)}
        placeholder="The capital of [[France]] is [[Paris]]." /></label>
      <button className="secondary" type="button" onClick={markBlank}><Brackets />Mark blank</button>
      <ClozePreview text={text} />
    </> : <>
      <label>Question<textarea ref={first} value={question} onChange={e => setQuestion(e.target.value)} /></label>
      <label>Answer<textarea value={answer} onChange={e => setAnswer(e.target.value)} /></label>
    </>}
  </Editor>
}
