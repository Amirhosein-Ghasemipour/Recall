import { dueCardIds, scheduleReview } from './leitner'
import type { AppState, Grade, Review, StudyMode, StudySession } from './model'

export type GradeStep = { review: Review; before: number; after: number }

export function startSession(state: AppState, deckId: string, mode: StudyMode, now: number): AppState {
  if (state.session) throw new Error('Resume or end your current session first.')
  if (!state.decks.some(deck => deck.id === deckId)) throw new Error('This deck no longer exists.')
  const cardIds = dueCardIds(state.cards, deckId, now)
  if (!cardIds.length) {
    if (!state.cards.some(card => card.deckId === deckId)) throw new Error('Add a card before studying.')
    throw new Error('No cards are due yet.')
  }
  return { ...state, session: { deckId, mode, cardIds, reviews: [], startedAt: now } }
}

export function gradeCard(
  state: AppState, cardId: string, grade: Grade, now: number,
): { state: AppState; finished: StudySession | null } {
  const { session } = state
  if (!session || session.cardIds[session.reviews.length] !== cardId) {
    throw new Error('This card is no longer the current question.')
  }
  if (grade === 'timeout' && session.mode !== 'timed') {
    throw new Error('Only timed sessions can record a timeout.')
  }
  const card = state.cards.find(item => item.id === cardId && item.deckId === session.deckId)
  if (!card) throw new Error('This card is missing from the deck.')

  const schedule = scheduleReview(card.box, grade, now, state.settings.testMode)
  const cards = state.cards.map(item => item.id === cardId ? { ...item, ...schedule } : item)
  const review = { cardId, grade, previousBox: card.box, newBox: schedule.box }
  const progress = { ...session, reviews: [...session.reviews, review] }
  const complete = progress.reviews.length === session.cardIds.length
  return {
    state: { ...state, cards, session: complete ? null : progress },
    finished: complete ? progress : null,
  }
}

export function restoreGrade(state: AppState, step: GradeStep, direction: 'undo' | 'redo'): AppState {
  const { session } = state
  if (session?.mode !== 'normal' || session.reviews.length >= session.cardIds.length) {
    throw new Error('Undo and Redo require an unfinished normal session.')
  }
  const { review, before, after } = step
  const { cardId, grade, previousBox, newBox } = review
  const undo = direction === 'undo'
  if (undo) {
    const latest = session.reviews.at(-1)
    if (latest?.cardId !== cardId || latest.grade !== grade ||
        latest.previousBox !== previousBox || latest.newBox !== newBox) {
      throw new Error('Only the most recent grade can be undone.')
    }
  } else if (session.cardIds[session.reviews.length] !== cardId ||
             session.reviews.length + 1 === session.cardIds.length) {
    throw new Error('This grade cannot be reapplied to the current card.')
  }
  const card = state.cards.find(item => item.id === cardId && item.deckId === session.deckId)
  if (!card || grade === 'timeout' || card.box !== (undo ? newBox : previousBox) ||
      card.nextReviewAt !== (undo ? after : before)) {
    throw new Error('This grade no longer matches the current session.')
  }
  const box = undo ? previousBox : newBox
  const nextReviewAt = undo ? before : after
  const cards = state.cards.map(item => item.id === cardId ? { ...item, box, nextReviewAt } : item)
  const reviews = undo ? session.reviews.slice(0, -1) : [...session.reviews, review]
  return { ...state, cards, session: { ...session, reviews } }
}

export function summarize({ reviews }: StudySession): {
  correct: number; incorrect: number; accuracy: number; changed: number; timeouts: number
} {
  const correct = reviews.filter(review => review.grade === 'correct').length
  return {
    correct,
    incorrect: reviews.length - correct,
    accuracy: reviews.length ? Math.round(100 * correct / reviews.length) : 0,
    changed: reviews.filter(review => review.previousBox !== review.newBox).length,
    timeouts: reviews.filter(review => review.grade === 'timeout').length,
  }
}
