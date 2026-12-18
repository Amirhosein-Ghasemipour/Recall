import { parseCloze } from './domain/cloze'
import { scheduleReview } from './domain/leitner'
import type { AppState, Box, Card, Review, StudySession } from './domain/model'

export const STORAGE_KEY = 'recall:v1'

export function emptyState(): AppState {
  return {
    decks: [], cards: [], clozeSources: [], session: null,
    settings: { theme: 'system', testMode: false },
  }
}

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function list(value: unknown, name: string): unknown[] {
  check(Array.isArray(value), `Expected a list of ${name}.`)
  return value
}

function text(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function identifier(value: unknown): value is string {
  return text(value) && value === value.trim()
}

function timestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && Number.isFinite(new Date(value).getTime())
}

function isBox(value: unknown): value is Box {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 5
}

function parseSession(value: unknown, cards: Map<string, Card>): StudySession | null {
  if (value === null) return null
  check(isRecord(value), 'Invalid study session.')
  const { deckId, mode, startedAt } = value
  check(text(deckId) && (mode === 'normal' || mode === 'timed') && timestamp(startedAt),
    'Invalid session deck, mode or start time.')

  const cardIds = list(value.cardIds, 'session cards').map(id => {
    check(text(id) && cards.get(id)?.deckId === deckId, 'Session card missing from its deck.')
    return id
  })
  check(new Set(cardIds).size === cardIds.length, 'Duplicate session card.')
  const reviews = list(value.reviews, 'reviews').map((item, index): Review => {
    check(isRecord(item), 'Invalid review.')
    const { cardId, grade, previousBox, newBox } = item
    check(text(cardId) && cardId === cardIds[index], 'Reviews must follow session order.')
    check(grade === 'correct' || grade === 'incorrect' || (mode === 'timed' && grade === 'timeout'),
      'Invalid review grade.')
    // The destination box is independent of grading time and Test Mode.
    check(isBox(previousBox) && isBox(newBox) && newBox === cards.get(cardId)?.box &&
      newBox === scheduleReview(previousBox, grade, startedAt, false).box, 'Invalid review boxes.')
    return { cardId, grade, previousBox, newBox }
  })
  check(reviews.length < cardIds.length, 'Session has no unanswered cards.')
  return { deckId, mode, startedAt, cardIds, reviews }
}

export function parseState(value: unknown): AppState {
  check(isRecord(value) && isRecord(value.settings), 'Missing library or settings.')
  const { theme, testMode } = value.settings
  check(theme === 'light' || theme === 'dark' || theme === 'system', 'Invalid theme.')
  check(typeof testMode === 'boolean', 'Invalid Test Mode setting.')

  const deckIds = new Set<string>()
  const names = new Set<string>()
  const decks = list(value.decks, 'decks').map(item => {
    check(isRecord(item), 'Invalid deck.')
    const { id, name, color, icon } = item
    check(identifier(id) && !deckIds.has(id), 'Invalid or duplicate deck ID.')
    check(id !== '.' && id !== '..' && !/[\\/:?#[\]@!$&'()*+,;=%\uD800-\uDFFF]/u.test(id),
      'A deck ID contains characters that cannot be used in a deck link.')
    check(text(name) && text(color) && text(icon), 'Missing deck name, color or icon.')
    const key = name.trim().toLowerCase()
    check(!names.has(key), 'Duplicate deck name.')
    deckIds.add(id)
    names.add(key)
    return { id, name: name.trim(), color, icon }
  })

  const sources = new Map<string, { deckId: string; blanks: Map<number, Pick<Card, 'question' | 'answer'>> }>()
  const clozeSources = list(value.clozeSources, 'Cloze sources').map(item => {
    check(isRecord(item), 'Invalid Cloze source.')
    const { id, deckId, text: sourceText } = item
    check(identifier(id) && !sources.has(id), 'Invalid or duplicate Cloze source ID.')
    check(text(deckId) && deckIds.has(deckId) && text(sourceText), 'Invalid Cloze deck or source text.')
    const blanks = new Map(parseCloze(sourceText).map((blank, index) => [index, blank]))
    sources.set(id, { deckId, blanks })
    return { id, deckId, text: sourceText }
  })

  const cards = new Map<string, Card>()
  for (const item of list(value.cards, 'cards')) {
    check(isRecord(item), 'Invalid card.')
    const { id, deckId, question, answer, box, nextReviewAt, type } = item
    check(identifier(id) && !cards.has(id), 'Invalid or duplicate card ID.')
    check(text(deckId) && deckIds.has(deckId), 'Card refers to a missing deck.')
    check(text(question) && text(answer), 'Missing card question or answer.')
    check(isBox(box) && timestamp(nextReviewAt), 'Invalid card schedule.')
    const base = { id, deckId, question, answer, box, nextReviewAt }
    if (type === 'basic') {
      cards.set(id, { ...base, type })
    } else {
      const { sourceId, blankIndex } = item
      check(type === 'cloze' && text(sourceId) && typeof blankIndex === 'number', 'Invalid card type or blank.')
      const source = sources.get(sourceId)
      check(source?.deckId === deckId, 'Cloze source missing from its deck.')
      const blank = source.blanks.get(blankIndex)
      check(blank?.question === question && blank.answer === answer, 'Unexpected or duplicate Cloze blank.')
      source.blanks.delete(blankIndex)
      cards.set(id, { ...base, type, sourceId, blankIndex })
    }
  }
  for (const source of sources.values()) check(source.blanks.size === 0, 'Missing Cloze card.')
  const session = parseSession(value.session, cards)
  return { decks, cards: [...cards.values()], clozeSources, session, settings: { theme, testMode } }
}

export function readRaw(): string | null {
  return localStorage.getItem(STORAGE_KEY)
}

export function loadState(): { state: AppState; raw: string | null; issue: 'corrupt' | 'unavailable' | null } {
  let raw: string | null
  try {
    raw = readRaw()
  } catch {
    return { state: emptyState(), raw: null, issue: 'unavailable' }
  }
  try {
    return { state: raw === null ? emptyState() : parseState(JSON.parse(raw)), raw, issue: null }
  } catch {
    return { state: emptyState(), raw, issue: 'corrupt' }
  }
}

export class LibraryConflict extends Error {}

export function saveState(state: AppState, previous: string | null): string {
  const raw = JSON.stringify(state)
  if (readRaw() !== previous) throw new LibraryConflict('Library changed in another tab.')
  localStorage.setItem(STORAGE_KEY, raw)
  return raw
}
