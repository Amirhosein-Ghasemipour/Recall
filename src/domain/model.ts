export type Box = 1 | 2 | 3 | 4 | 5
export type Theme = 'light' | 'dark' | 'system'
export type StudyMode = 'normal' | 'timed'
export type Grade = 'correct' | 'incorrect' | 'timeout'

export interface Deck {
  id: string
  name: string
  color: string
  icon: string
}

interface BaseCard {
  id: string
  deckId: string
  question: string
  answer: string
  box: Box
  nextReviewAt: number
}

export interface BasicCard extends BaseCard {
  type: 'basic'
}

export interface ClozeCard extends BaseCard {
  type: 'cloze'
  sourceId: string
  blankIndex: number
}

export type Card = BasicCard | ClozeCard

export interface ClozeSource {
  id: string
  deckId: string
  text: string
}

export interface Review {
  cardId: string
  grade: Grade
  previousBox: Box
  newBox: Box
}

export interface StudySession {
  deckId: string
  mode: StudyMode
  cardIds: string[]
  reviews: Review[]
  startedAt: number
}

export interface Settings {
  theme: Theme
  testMode: boolean
}

export interface AppState {
  decks: Deck[]
  cards: Card[]
  clozeSources: ClozeSource[]
  session: StudySession | null
  settings: Settings
}
