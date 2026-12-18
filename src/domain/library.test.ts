import { expect, test } from 'vitest'
import { deleteBasicCard, deleteDeck, saveBasicCard, saveDeck } from './library'
import type { AppState, BasicCard, ClozeCard } from './model'

const math = { id: 'math', name: 'Math', icon: 'calculator', color: 'blue' }
const history = { ...math, id: 'history', name: 'History' }
const basic: BasicCard = {
  id: 'sum', deckId: math.id, type: 'basic', question: '1 + 1?', answer: '2',
  box: 4, nextReviewAt: 500,
}
const cloze: ClozeCard = {
  ...basic, id: 'blank', type: 'cloze', question: '1 + 1 = [...]', sourceId: 'source', blankIndex: 0,
}
const other: BasicCard = { ...basic, id: 'year', deckId: history.id }

function library(): AppState {
  return {
    decks: [math, history],
    cards: [basic, cloze, other],
    clozeSources: [{ id: 'source', deckId: math.id, text: '1 + 1 = [[2]]' }],
    session: { deckId: math.id, cardIds: [basic.id], reviews: [], mode: 'normal', startedAt: 500 },
    settings: { theme: 'system', testMode: false },
  }
}

test('creating and renaming a deck trims the name and keeps the same deck ID', () => {
  const science = { ...math, id: 'science', name: ' Science ' }
  const created = saveDeck(library(), science)
  const edited = saveDeck(created, { ...science, name: ' SCIENCE ', color: 'red' })
  expect(created.decks).toEqual([math, history, { ...science, name: 'Science' }])
  expect(edited.decks).toEqual([math, history, { ...science, name: 'SCIENCE', color: 'red' }])
})

test('blank and duplicate names are rejected on creation and rename', () => {
  for (const id of ['new', history.id]) {
    expect(() => saveDeck(library(), { ...history, id, name: '  ' })).toThrow(/name/i)
    expect(() => saveDeck(library(), { ...history, id, name: ' MATH ' })).toThrow(/already/i)
  }
})

test('deleting a deck removes its cards, Cloze sources and only its own session', () => {
  const state = library()
  expect(deleteDeck(state, math.id)).toEqual({
    ...state, decks: [history], cards: [other], clozeSources: [], session: null,
  })
  expect(deleteDeck(state, history.id)).toEqual({ ...state, decks: [math], cards: [basic, cloze] })
})

test('new Basic cards are immediately due and edits preserve review progress', () => {
  const input = { id: 'product', deckId: math.id, question: ' 2 × 3? ', answer: ' 6 ' }
  const created = saveBasicCard(library(), input, 700)
  expect(created.cards.at(-1)).toEqual({
    ...input, type: 'basic', question: '2 × 3?', answer: '6', box: 1, nextReviewAt: 700,
  })
  const edited = saveBasicCard(created, { ...input, id: basic.id }, 900)
  expect(edited.cards[0]).toEqual({ ...basic, question: '2 × 3?', answer: '6' })
  expect(created.cards[0]?.answer).toBe('2')
  expect(deleteBasicCard(created, input.id)).toEqual(library())
})

test('Basic cards require a deck, a question and an answer', () => {
  expect(() => saveBasicCard(library(), { ...basic, deckId: 'missing' }, 0)).toThrow(/deck/i)
  expect(() => saveBasicCard(library(), { ...basic, deckId: history.id }, 0)).toThrow(/another deck/i)
  expect(() => saveBasicCard(library(), { ...basic, question: ' ' }, 0)).toThrow(/question/i)
  expect(() => saveBasicCard(library(), { ...basic, answer: '\n' }, 0)).toThrow(/answer/i)
})

test('Basic card operations cannot overwrite or delete a Cloze blank', () => {
  expect(() => saveBasicCard(library(), cloze, 0)).toThrow(/cloze/i)
  expect(() => deleteBasicCard(library(), cloze.id)).toThrow(/cloze/i)
})

test('a card in the unfinished session can be deleted after ending it', () => {
  const state = library()
  expect(() => deleteBasicCard(state, basic.id)).toThrow(/end.*session/i)
  expect(deleteBasicCard({ ...state, session: null }, basic.id).cards).toEqual([cloze, other])
})
