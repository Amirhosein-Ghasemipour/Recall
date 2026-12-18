import { expect, test } from 'vitest'
import { parseCloze, removeCloze, removeClozeCard, saveCloze } from './cloze'
import type { AppState } from './model'

const empty: AppState = {
  decks: [{ id: 'deck', name: 'Places', color: 'indigo', icon: 'map' }],
  cards: [],
  clozeSources: [],
  session: null,
  settings: { theme: 'system', testMode: false },
}

function save(state: AppState, text: string, id = 'source') {
  let next = state.cards.length
  return saveCloze(state, { id, deckId: 'deck', text }, 100, () => String(++next))
}

function studied(text: string): AppState {
  const state = save(empty, text)
  return {
    ...state,
    cards: state.cards.map((card, i) => ({ ...card, box: i === 0 ? 5 : 2, nextReviewAt: 900 - i })),
  }
}

test('only the current answer is hidden, including when blanks touch', () => {
  expect(parseCloze('The capital of [[France]] is [[Paris]].')).toEqual([
    { question: 'The capital of [...] is Paris.', answer: 'France' },
    { question: 'The capital of France is [...].', answer: 'Paris' },
  ])
  expect(parseCloze('[[ A ]][[A]]')).toEqual([
    { question: '[...]A', answer: 'A' },
    { question: 'A[...]', answer: 'A' },
  ])
})

test.each(['', 'No blanks', '[[]]', '[[  ]]', '[[A]', '[[A]] [[B', ']] [[B]]', '[[A]] ]]', '[[A [[B]]]]'])(
  'rejects invalid source %j', text => {
    expect(() => parseCloze(text)).toThrow(Error)
  },
)

test('reordering, replacing and inserting blanks keeps progress only on unchanged answers', () => {
  const original = studied('[[A]] [[B]] [[C]]')
  const snapshot = structuredClone(original)
  const updated = save(original, '[[C]] [[D]] [[A]]')
  expect(updated.clozeSources).toEqual([{ id: 'source', deckId: 'deck', text: '[[C]] [[D]] [[A]]' }])
  expect(updated.cards).toMatchObject([
    { id: '3', blankIndex: 0, question: '[...] D A', answer: 'C', box: 2, nextReviewAt: 898 },
    { id: '4', blankIndex: 1, question: 'C [...] A', answer: 'D', box: 1, nextReviewAt: 100 },
    { id: '1', blankIndex: 2, question: 'C D [...]', answer: 'A', box: 5, nextReviewAt: 900 },
  ])
  expect(original).toEqual(snapshot)
})

test('a new duplicate cannot take progress from a better match later in the text', () => {
  const original = studied('Alice chose [[tea]] today. Bob chose [[tea]] today.')
  const updated = save(original, 'Carol chose [[tea]] today. Alice chose [[tea]] today. Bob chose [[tea]] today.')
  expect(updated.cards).toMatchObject([
    { id: '3', box: 1 }, { id: '1', box: 5 }, { id: '2', box: 2 },
  ])
})

test('deleting a duplicate preserves the card identified by its following words', () => {
  const updated = save(studied('[[X]] first. [[X]] second.'), '[[X]] second.')
  expect(updated.cards).toMatchObject([{ id: '2', box: 2, nextReviewAt: 899, blankIndex: 0 }])
})

test.each([
  ['x + [[x]] = [[2x]]', '2', 2, 899],
  ['[[x]] + x = [[2x]]', '1', 5, 900],
] as const)('unwrapping either x preserves the other in %s', (text, id, box, nextReviewAt) => {
  const updated = save(studied('[[x]] + [[x]] = [[2x]]'), text)
  expect(updated.cards).toMatchObject([
    { id, box, nextReviewAt, answer: 'x' },
    { id: '3', box: 2, nextReviewAt: 898, answer: '2x' },
  ])
})

test('indistinguishable duplicates keep source order regardless of stored card order', () => {
  const original = studied('[[X]][[X]]')
  const updated = save({ ...original, cards: [...original.cards].reverse() }, '[[X]][[X]][[X]]')
  expect(updated.cards.map(card => card.id)).toEqual(['1', '2', '3'])
})

test('edits and removal leave other sources with the same answer alone', () => {
  const original = studied('[[A]]')
  const both = save(original, '[[A]] [[B]]', 'second')
  const edited = save(both, '[[B]]', 'second')
  expect(edited.cards).toMatchObject([{ id: '1', box: 5 }, { id: '3', box: 1 }])
  expect(removeCloze(edited, 'second')).toEqual(original)
})

test('a session protects referenced cards but allows other blanks to change', () => {
  const state: AppState = {
    ...studied('[[A]] [[B]]'),
    session: { deckId: 'deck', mode: 'normal', cardIds: ['2'], reviews: [], startedAt: 200 },
  }
  expect(() => save(state, '[[A]]')).toThrow(/session/)
  expect(() => removeCloze(state, 'source')).toThrow(/session/)
  expect(save(state, 'New [[B]]').cards).toMatchObject([{ id: '2', question: 'New [...]' }])
})

test('a source cannot be saved into a missing deck', () => {
  expect(() => save({ ...empty, decks: [] }, '[[A]]')).toThrow(/deck/)
})

test('deleting one identical blank preserves its sibling until the last card is removed', () => {
  const state = studied('[[A]] and [[A]]')
  const updated = removeClozeCard(state, '1')
  expect(updated.clozeSources[0]?.text).toBe('A and [[A]]')
  expect(updated.cards).toMatchObject([
    { id: '2', blankIndex: 0, question: 'A and [...]', box: 2, nextReviewAt: 899 },
  ])
  expect(removeClozeCard(updated, '2')).toEqual(empty)
})
