import type { AppState, Settings } from './domain/model'
import { parseState } from './storage'

export function exportBackup({ decks, cards, clozeSources }: AppState): string {
  return JSON.stringify({ decks, cards, clozeSources }, null, 2)
}

export function parseBackup(raw: string, settings: Settings): AppState {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    throw new Error('Invalid JSON. Choose a backup exported from Recall.')
  }
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== 3 || !('decks' in value && 'cards' in value && 'clozeSources' in value)) {
    throw new Error('A Recall backup must contain only decks, cards and clozeSources.')
  }
  return parseState({ ...value, settings, session: null })
}
