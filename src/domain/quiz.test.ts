import { expect, test } from 'vitest'
import { gradeAnswer } from './quiz'
import type { BasicCard } from './model'

const card: BasicCard = Object.freeze({
  id: 'one', type: 'basic', deckId: 'math', question: 'Count to two, one number per line.',
  answer: '  One\nTwo ', box: 4, nextReviewAt: 12345,
})

test('a written answer ignores outer whitespace and preserves case and spacing within the answer', () => {
  expect(gradeAnswer(card, '\tOne\nTwo\n').correct).toBe(true)
  expect(gradeAnswer(card, 'one\nTwo').correct).toBe(false)
  expect(gradeAnswer(card, 'One Two').correct).toBe(false)
})

test('a miss keeps the question and both answers for review while leaving the schedule untouched', () => {
  expect(gradeAnswer(card, 'One\nThree')).toEqual({
    id: card.id, question: card.question, answer: card.answer, submitted: 'One\nThree', correct: false,
  })
  expect(card).toMatchObject({ box: 4, nextReviewAt: 12345 })
})
