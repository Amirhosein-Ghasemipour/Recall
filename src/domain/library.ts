import { initialSchedule } from './leitner'
import type { AppState, BasicCard, Deck } from './model'

function required(value: string, message: string): string {
  const trimmed = value.trim()
  if (!trimmed) throw new Error(message)
  return trimmed
}

function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  const updated = [...items]
  const index = updated.findIndex(current => current.id === item.id)
  if (index === -1) updated.push(item)
  else updated[index] = item
  return updated
}

export function saveDeck(state: AppState, deck: Deck): AppState {
  const id = required(deck.id, 'A deck ID is required.')
  const name = required(deck.name, 'Enter a deck name.')
  const color = required(deck.color, 'Choose a deck color.')
  const icon = required(deck.icon, 'Choose a deck icon.')
  if (state.decks.some(other => other.id !== id && other.name.toLowerCase() === name.toLowerCase())) {
    throw new Error('A deck with that name already exists.')
  }
  return { ...state, decks: upsert(state.decks, { id, name, color, icon }) }
}

function requireDeck(state: AppState, deckId: string): void {
  if (!state.decks.some(deck => deck.id === deckId)) {
    throw new Error('This deck no longer exists.')
  }
}

export function deleteDeck(state: AppState, deckId: string): AppState {
  requireDeck(state, deckId)
  return {
    ...state,
    decks: state.decks.filter(deck => deck.id !== deckId),
    cards: state.cards.filter(card => card.deckId !== deckId),
    clozeSources: state.clozeSources.filter(source => source.deckId !== deckId),
    session: state.session?.deckId === deckId ? null : state.session,
  }
}

function findBasicCard(state: AppState, id: string): BasicCard | undefined {
  const card = state.cards.find(item => item.id === id)
  if (card?.type === 'cloze') throw new Error('Edit the Cloze source to change this card.')
  return card
}

export function saveBasicCard(
  state: AppState,
  input: Pick<BasicCard, 'id' | 'deckId' | 'question' | 'answer'>,
  now: number,
): AppState {
  const id = required(input.id, 'A card ID is required.')
  const deckId = required(input.deckId, 'Choose a deck.')
  requireDeck(state, deckId)
  const existing = findBasicCard(state, id)
  if (existing && existing.deckId !== deckId) throw new Error('This card belongs to another deck.')
  const question = required(input.question, 'Enter a question.')
  const answer = required(input.answer, 'Enter an answer.')
  const card: BasicCard = existing
    ? { ...existing, question, answer }
    : { id, deckId, type: 'basic', question, answer, ...initialSchedule(now) }
  return { ...state, cards: upsert(state.cards, card) }
}

export function deleteBasicCard(state: AppState, cardId: string): AppState {
  if (!findBasicCard(state, cardId)) throw new Error('This card no longer exists.')
  if (state.session?.cardIds.includes(cardId)) {
    throw new Error('End the study session before deleting this card.')
  }
  return { ...state, cards: state.cards.filter(card => card.id !== cardId) }
}
