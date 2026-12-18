import { afterEach, expect, test, vi } from 'vitest'
import { emptyState, loadState, saveState } from '../storage'
import type { AppState, BasicCard } from './model'
import { gradeCard, restoreGrade, startSession, summarize } from './study'

const deck = { id: 'fr', name: 'France', color: '#6366F1', icon: 'book' }
const a: BasicCard = {
  id: 'a', type: 'basic', deckId: deck.id, question: 'Capital?', answer: 'Paris',
  box: 3, nextReviewAt: 500,
}
const b: BasicCard = { ...a, id: 'b', box: 1, nextReviewAt: 1000 }
const later = { ...a, id: 'later', nextReviewAt: 1001 }
const library: AppState = {
  ...emptyState(), decks: [deck], cards: [b, later, a],
  settings: { theme: 'system', testMode: true },
}

afterEach(() => vi.unstubAllGlobals())

test('requires a valid deck with due cards and no active session', () => {
  expect(() => startSession(library, 'missing', 'normal', 1000)).toThrow(/deck/)
  expect(() => startSession({ ...library, cards: [] }, 'fr', 'normal', 1000)).toThrow(/Add a card/)
  expect(() => startSession(library, 'fr', 'normal', 499)).toThrow(/due/)
  const active = startSession(library, 'fr', 'normal', 1000)
  expect(() => startSession(active, 'fr', 'timed', 1000)).toThrow(/Resume/)
})

test('reload preserves the fixed queue and first grade even when another card becomes due', () => {
  let raw: string | null = null
  vi.stubGlobal('localStorage', {
    getItem: () => raw,
    setItem(_key: string, value: string) { raw = value },
  })
  const start = startSession(library, 'fr', 'normal', 1000)
  const first = gradeCard(start, 'a', 'correct', 2000)
  expect(first.finished).toBeNull()
  expect(start.session?.reviews).toEqual([])
  expect(start.cards[2]).toMatchObject({ box: 3, nextReviewAt: 500 })
  saveState(first.state, null)
  const { state, issue } = loadState()
  expect(issue).toBeNull()
  expect(state.session).toEqual({
    deckId: 'fr', mode: 'normal', startedAt: 1000, cardIds: ['a', 'b'],
    reviews: [{ cardId: 'a', grade: 'correct', previousBox: 3, newBox: 4 }],
  })
  expect(state.cards).toEqual([b, later, { ...a, box: 4, nextReviewAt: 482_000 }])
  const last = gradeCard(state, 'b', 'incorrect', 3000)
  expect(last.state.session).toBeNull()
  expect(last.state.cards[0]).toEqual({ ...b, nextReviewAt: 63_000 })
  if (!last.finished) throw new Error('Expected completed session')
  expect(summarize(last.finished)).toEqual({ correct: 1, incorrect: 1, accuracy: 50, changed: 1, timeouts: 0 })
})

test('rejects premature grades, duplicate events and timeouts in normal study', () => {
  const start = startSession(library, 'fr', 'normal', 1000)
  expect(() => gradeCard(start, 'b', 'correct', 1000)).toThrow()
  expect(() => gradeCard(start, 'a', 'timeout', 1000)).toThrow()
  const timed = startSession(library, 'fr', 'timed', 1000)
  const { state } = gradeCard(timed, 'a', 'timeout', 16_000)
  expect(state.cards[2]).toMatchObject({ box: 1, nextReviewAt: 76_000 })
  expect(() => gradeCard(state, 'a', 'correct', 16_000)).toThrow()
  const last = gradeCard(state, 'b', 'correct', 17_000)
  expect(() => gradeCard(last.state, 'b', 'correct', 17_000)).toThrow()
})

test('Undo and Redo restore the exact schedule, position and grades without mutating history', () => {
  const start = startSession(library, 'fr', 'normal', 1001)
  const first = gradeCard(start, 'a', 'correct', 2345).state
  const review = first.session?.reviews[0]
  if (!review) throw new Error('Expected review')
  const step = { review, before: a.nextReviewAt, after: 482_345 }
  const undone = restoreGrade(first, step, 'undo')
  expect(undone).toEqual(start)
  expect(restoreGrade(undone, step, 'redo')).toEqual(first)
  expect(undone.session?.reviews).toEqual([])
  const second = gradeCard(first, 'b', 'incorrect', 3456).state
  expect(() => restoreGrade(second, step, 'undo')).toThrow()
  expect(() => restoreGrade(first, step, 'redo')).toThrow()
  expect(() => restoreGrade(first, { ...step, after: 1 }, 'undo')).toThrow()
  const timed = startSession(library, 'fr', 'timed', 1001)
  expect(() => restoreGrade(timed, step, 'redo')).toThrow()
  expect(() => restoreGrade(library, step, 'undo')).toThrow()
})

test('early results count only graded cards, including timeouts and unchanged boxes', () => {
  const session = startSession(library, 'fr', 'timed', 1000).session
  if (!session) throw new Error('Expected active session')
  expect(summarize(session)).toEqual({ correct: 0, incorrect: 0, accuracy: 0, changed: 0, timeouts: 0 })
  expect(summarize({
    ...session, cardIds: ['a', 'b', 'c', 'd'],
    reviews: [
      { cardId: 'a', grade: 'timeout', previousBox: 3, newBox: 1 },
      { cardId: 'b', grade: 'incorrect', previousBox: 1, newBox: 1 },
      { cardId: 'c', grade: 'correct', previousBox: 5, newBox: 5 },
    ],
  })).toEqual({ correct: 1, incorrect: 2, accuracy: 33, changed: 1, timeouts: 1 })
})
