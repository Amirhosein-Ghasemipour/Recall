import { afterEach, expect, test, vi } from 'vitest'
import type { AppState, StudySession } from './domain/model'
import { emptyState, loadState, parseState, readRaw, saveState, STORAGE_KEY } from './storage'

const deck = { id: 'fr', name: 'France', color: '#6366F1', icon: 'book' }
const basic = {
  id: 'a', type: 'basic', deckId: deck.id, question: 'Capital?', answer: 'Paris',
  box: 2, nextReviewAt: 121_000,
} as const
const cloze = {
  id: 'b', type: 'cloze', deckId: deck.id, sourceId: 's', blankIndex: 0,
  question: '[...] is in France.', answer: 'Paris', box: 1, nextReviewAt: 500,
} as const
const session: StudySession = {
  deckId: deck.id, mode: 'normal', startedAt: 500, cardIds: ['a', 'b'],
  reviews: [{ cardId: 'a', grade: 'correct', previousBox: 1, newBox: 2 }],
}
const state: AppState = {
  decks: [deck], cards: [basic, cloze], session,
  clozeSources: [{ id: 's', deckId: deck.id, text: '[[Paris]] is in France.' }],
  settings: { theme: 'dark', testMode: true },
}

afterEach(() => vi.unstubAllGlobals())

test('a stale tab cannot replace a newer grade before its storage event arrives', () => {
  const saved = JSON.stringify(state)
  const setItem = vi.fn()
  vi.stubGlobal('localStorage', { getItem: () => saved, setItem })
  expect(() => saveState(emptyState(), null)).toThrow(/another tab/)
  expect(setItem).not.toHaveBeenCalled()
})

test('first run starts empty, then reload restores the library, settings and progress', () => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  })
  expect(loadState()).toEqual({ state: emptyState(), raw: null, issue: null })
  expect(data.size).toBe(0)
  const raw = saveState(state, null)
  expect(data.get(STORAGE_KEY)).toBe(JSON.stringify(state))
  expect(loadState()).toEqual({ state, raw, issue: null })
})

test.each(['', '{', 'null', '{"decks":[]}', JSON.stringify({
  ...emptyState(), decks: [{ ...deck, id: '\uD800' }],
})])('preserves invalid data for recovery (%j)', raw => {
  const setItem = vi.fn()
  vi.stubGlobal('localStorage', { getItem: () => raw, setItem })
  expect(loadState()).toEqual({ state: emptyState(), raw, issue: 'corrupt' })
  expect(setItem).not.toHaveBeenCalled()
  expect(readRaw()).toBe(raw)
})

test('reports browser access failures and propagates save errors', () => {
  vi.stubGlobal('localStorage', {
    getItem() { throw new Error('Denied') },
    setItem() { throw new Error('Quota exceeded') },
  })
  expect(loadState()).toEqual({ state: emptyState(), raw: null, issue: 'unavailable' })
  vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem() { throw new Error('Quota exceeded') },
  })
  expect(() => saveState(state, null)).toThrow('Quota exceeded')
})

test.each([
  ['duplicate deck name', { decks: [deck, { ...deck, id: 'other', name: ' FRANCE ' }] }],
  ['invalid theme', { settings: { theme: 'blue', testMode: false } }],
  ['missing deck', { cards: [{ ...basic, deckId: 'unknown' }, cloze] }],
  ['duplicate card ID', { cards: [basic, cloze, basic] }],
  ['whitespace-padded card ID', { cards: [basic, cloze, { ...basic, id: ' a ' }] }],
  ['whitespace-padded deck ID', { decks: [deck, { ...deck, id: ' fr ', name: 'French' }] }],
  ['blank answer', { cards: [{ ...basic, answer: ' ' }, cloze] }],
  ['invalid box', { cards: [{ ...basic, box: 0 }, cloze] }],
  ['invalid date', { cards: [{ ...basic, nextReviewAt: 1e30 }, cloze] }],
  ['missing Cloze card', { cards: [basic] }],
  ['duplicate blank', { cards: [basic, cloze, { ...cloze, id: 'c' }] }],
  ['stale Cloze content', { cards: [basic, { ...cloze, answer: 'Lyon' }] }],
  ['unknown blank', { cards: [basic, { ...cloze, blankIndex: 1 }] }],
  ['missing source', { clozeSources: [] }],
  ['different source deck', {
    decks: [deck, { ...deck, id: 'uk', name: 'UK' }], cards: [basic, { ...cloze, deckId: 'uk' }],
  }],
  ['malformed source', { clozeSources: [{ id: 's', deckId: deck.id, text: '[[Paris' }] }],
])('rejects a library with a %s', (_, changes) => {
  expect(() => parseState({ ...state, session: null, ...changes })).toThrow()
})

test.each([
  ['missing card', { cardIds: ['a', 'missing'] }],
  ['duplicate card', { cardIds: ['a', 'a'] }],
  ['no unanswered cards', { cardIds: ['a'] }],
  ['out-of-order reviews', { cardIds: ['b', 'a'] }],
  ['wrong deck', { deckId: 'other' }],
  ['invalid mode', { mode: 'other' }],
  ['wrong destination box', { reviews: [{ cardId: 'a', grade: 'incorrect', previousBox: 1, newBox: 2 }] }],
])('rejects an unfinished session with %s', (_, changes) => {
  expect(() => parseState({ ...state, session: { ...session, ...changes } })).toThrow()
})

test('only timed study allows timeout grades', () => {
  const progress = {
    ...session, cardIds: ['b', 'a'],
    reviews: [{ cardId: 'b', grade: 'timeout', previousBox: 4, newBox: 1 }],
  }
  expect(() => parseState({ ...state, session: progress })).toThrow()
  const timed = { ...progress, mode: 'timed' }
  expect(parseState({ ...state, session: timed }).session).toEqual(timed)
})
