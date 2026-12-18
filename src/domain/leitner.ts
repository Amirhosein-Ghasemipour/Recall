import type { Box, Card, Grade } from './model'

type Schedule = Pick<Card, 'box' | 'nextReviewAt'>

const promotedBox: Record<Box, Box> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 5 }
const minuteMs = 60_000
const dayMs = 24 * 60 * minuteMs

export function initialSchedule(createdAt: number): Schedule {
  return { box: 1, nextReviewAt: createdAt }
}

export function isDue(card: Schedule, now: number): boolean {
  return card.nextReviewAt <= now
}

export function dueCardIds(cards: readonly Card[], deckId: string, now: number): string[] {
  return cards
    .filter(card => card.deckId === deckId && isDue(card, now))
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt)
    .map(card => card.id)
}

export function reviewPlan(current: Box, grade: Grade): { box: Box; interval: number } {
  const box = grade === 'correct' ? promotedBox[current] : 1
  return { box, interval: 2 ** (box - 1) }
}

export function scheduleReview(current: Box, grade: Grade, gradedAt: number, testMode: boolean): Schedule {
  const { box, interval } = reviewPlan(current, grade)
  return { box, nextReviewAt: gradedAt + interval * (testMode ? minuteMs : dayMs) }
}
