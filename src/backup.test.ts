import { expect, test } from 'vitest'
import { exportBackup, parseBackup } from './backup'
import type { AppState } from './domain/model'
import { emptyState } from './storage'

const deck = { id: 'fr', name: 'France', color: 'Indigo', icon: 'Globe' }
const source = { id: 's', deckId: deck.id, text: '[[Paris]] is in France.' }
const library = {
  decks: [deck],
  cards: [{
    id: 'c', deckId: deck.id, type: 'cloze', sourceId: source.id, blankIndex: 0,
    question: '[...] is in France.', answer: 'Paris', box: 4, nextReviewAt: 123456,
  }],
  clozeSources: [source],
} satisfies Pick<AppState, 'decks' | 'cards' | 'clozeSources'>
const state: AppState = {
  ...library,
  session: { deckId: deck.id, mode: 'normal', cardIds: ['c'], reviews: [], startedAt: 123456 },
  settings: { theme: 'dark', testMode: true },
}

test('backups round-trip Cloze content and schedules while retaining local preferences', () => {
  const text = exportBackup(state)
  expect(JSON.parse(text)).toEqual(library)
  expect(parseBackup(text, emptyState().settings)).toEqual({ ...emptyState(), ...library })
})

test('previewing a replacement never mutates the current library or its session', () => {
  const original = structuredClone(state)
  const next = parseBackup(exportBackup(emptyState()), state.settings)
  expect(next).toEqual({ ...emptyState(), settings: state.settings })
  expect(state).toEqual(original)
})

test('rejects invalid JSON, missing fields and full app state', () => {
  expect(() => parseBackup('{', state.settings)).toThrow(/Invalid JSON/)
  for (const data of [null, [], { decks: [], cards: [] }, state]) {
    expect(() => parseBackup(JSON.stringify(data), state.settings)).toThrow(/Recall backup/)
  }
})

test.each([
  ['missing deck', { decks: [] }],
  ['missing source', { clozeSources: [] }],
  ['malformed Cloze', { clozeSources: [{ ...source, text: '[[Paris' }] }],
  ['missing Cloze card', { cards: [] }],
  ['duplicate deck', { decks: [deck, deck] }],
  ['invalid final card', { cards: [...library.cards, { ...library.cards[0], id: 'bad', box: 6 }] }],
])('rejects the entire backup for a %s', (_, changes) => {
  const raw = JSON.stringify({ ...library, ...changes })
  expect(() => parseBackup(raw, state.settings)).toThrow()
})

test.each(['.', '..', 'a/b', 'a\\b', 'a#b', 'a?b', '%2F', '\uD800', '\uDFFF'])(
  'rejects unsafe deck link IDs (%j)', id => {
    const raw = JSON.stringify({ decks: [{ ...deck, id }], cards: [], clozeSources: [] })
    expect(() => parseBackup(raw, state.settings)).toThrow(/deck ID/)
  },
)
