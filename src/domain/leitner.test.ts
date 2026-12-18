import { expect, test } from 'vitest'
import { dueCardIds, initialSchedule, isDue, scheduleReview } from './leitner'
import type { BasicCard } from './model'

const now = Date.parse('2026-03-07T12:34:56.789Z')

test.each([
  [1, 2, '2026-03-09T12:34:56.789Z', '2026-03-07T12:36:56.789Z'],
  [2, 3, '2026-03-11T12:34:56.789Z', '2026-03-07T12:38:56.789Z'],
  [3, 4, '2026-03-15T12:34:56.789Z', '2026-03-07T12:42:56.789Z'],
  [4, 5, '2026-03-23T12:34:56.789Z', '2026-03-07T12:50:56.789Z'],
  [5, 5, '2026-03-23T12:34:56.789Z', '2026-03-07T12:50:56.789Z'],
] as const)('correct in box %i schedules box %i in days or test minutes', (from, box, normal, fast) => {
  expect(scheduleReview(from, 'correct', now, false)).toEqual({ box, nextReviewAt: Date.parse(normal) })
  expect(scheduleReview(from, 'correct', now, true)).toEqual({ box, nextReviewAt: Date.parse(fast) })
})

test.each([1, 2, 3, 4, 5] as const)('misses and timeouts in box %i reset to box 1', from => {
  for (const grade of ['incorrect', 'timeout'] as const) {
    expect(scheduleReview(from, grade, now, false)).toEqual({
      box: 1, nextReviewAt: Date.parse('2026-03-08T12:34:56.789Z'),
    })
    expect(scheduleReview(from, grade, now, true)).toEqual({
      box: 1, nextReviewAt: Date.parse('2026-03-07T12:35:56.789Z'),
    })
  }
})

test('a new card starts in box 1 and becomes due exactly at creation', () => {
  const schedule = initialSchedule(now)
  expect(schedule.box).toBe(1)
  expect(isDue(schedule, now - 1)).toBe(false)
  expect(isDue(schedule, now)).toBe(true)
  expect(isDue(schedule, now + 1)).toBe(true)
})

test('the queue includes only due cards from the selected deck, oldest first', () => {
  const card: BasicCard = {
    id: 'new', deckId: 'math', type: 'basic', question: '1 + 1', answer: '2',
    ...initialSchedule(now),
  }
  const cards = Object.freeze([
    card,
    { ...card, id: 'later', nextReviewAt: now + 1 },
    { ...card, id: 'other', deckId: 'history' },
    { ...card, id: 'overdue', nextReviewAt: now - 1000 },
  ])
  expect(dueCardIds(cards, 'math', now)).toEqual(['overdue', 'new'])
  expect(dueCardIds(cards, 'math', now - 1001)).toEqual([])
  expect(dueCardIds(cards, 'empty', now)).toEqual([])
})
