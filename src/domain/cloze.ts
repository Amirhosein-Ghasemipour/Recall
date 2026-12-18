import { initialSchedule } from './leitner'
import type { AppState, ClozeCard, ClozeSource } from './model'

interface Blank {
  before: string
  answer: string
  after: string
}

function readBlanks(text: string): Blank[] {
  const [start = '', ...parts] = text.split('[[')
  if (start.includes(']]')) throw new Error('Remove the unmatched closing brackets ]].')
  if (!parts.length) throw new Error('Mark at least one blank with [[...]].')

  let before = start
  return parts.map(part => {
    const [raw = '', after, ...extra] = part.split(']]')
    if (after === undefined) throw new Error('Close each blank with ]] before starting another.')
    if (extra.length) throw new Error('Remove the unmatched closing brackets ]].')
    const answer = raw.trim()
    if (!answer) throw new Error('Enter an answer inside each blank.')
    const blank = { before, answer, after }
    before = after
    return blank
  })
}

function questions(blanks: Blank[]) {
  const start = blanks[0]?.before ?? ''
  return blanks.map(({ answer }, index) => ({
    question: start + blanks.map((blank, i) => (i === index ? '[...]' : blank.answer) + blank.after).join(''),
    answer,
  }))
}

export function parseCloze(text: string): { question: string; answer: string }[] {
  return questions(readBlanks(text))
}

function sharedWords(a: string, b: string, before: boolean): number {
  function words(text: string) {
    const tokens = text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []
    return before ? tokens.reverse() : tokens
  }
  const left = words(a)
  const right = words(b)
  let count = 0
  while (count < left.length && left[count] === right[count]) count++
  return count
}

function matchCards(cards: ClozeCard[], previous: Blank[], blanks: Blank[], prompts: { question: string }[]) {
  const pairs = cards.flatMap(card => {
    const old = previous[card.blankIndex]
    if (!old) return []
    return blanks.flatMap((blank, index) => {
      if (blank.answer !== old.answer) return []
      // Unwrapping a sibling leaves this question identical, even for repeated math symbols.
      const score = card.question === prompts[index]?.question
        ? Infinity
        : sharedWords(old.before, blank.before, true) + sharedWords(old.after, blank.after, false)
      return [{ card, index, score }]
    })
  })

  // Reserve the strongest matches first. Stable sorting breaks ties in occurrence order.
  const matches = new Map<number, ClozeCard>()
  const used = new Set<string>()
  for (const { card, index } of pairs.sort((a, b) => b.score - a.score)) {
    if (used.has(card.id) || matches.has(index)) continue
    matches.set(index, card)
    used.add(card.id)
  }
  return matches
}

function replaceCards(state: AppState, sourceId: string, replacements: ClozeCard[]) {
  const retained = new Set(replacements.map(card => card.id))
  const session = state.session
  const others = state.cards.filter(card => {
    if (card.type !== 'cloze' || card.sourceId !== sourceId) return true
    if (session && !retained.has(card.id) &&
      (session.cardIds.includes(card.id) || session.reviews.some(review => review.cardId === card.id))) {
      throw new Error('Finish or end the study session before removing one of its cards.')
    }
    return false
  })
  return [...others, ...replacements]
}

export function saveCloze(state: AppState, source: ClozeSource, now: number, makeId: () => string): AppState {
  const existing = state.clozeSources.find(item => item.id === source.id)
  if (!state.decks.some(deck => deck.id === source.deckId) || (existing && existing.deckId !== source.deckId)) {
    throw new Error('Choose a valid deck for this Cloze source.')
  }
  const blanks = readBlanks(source.text)
  const previous = existing ? readBlanks(existing.text) : []
  const siblings = state.cards
    .filter((card): card is ClozeCard => card.type === 'cloze' && card.sourceId === source.id)
    .sort((a, b) => a.blankIndex - b.blankIndex)
  const prompts = questions(blanks)
  const matches = matchCards(siblings, previous, blanks, prompts)
  const replacements = prompts.map((prompt, blankIndex): ClozeCard => ({
    ...(matches.get(blankIndex) ?? { id: makeId(), ...initialSchedule(now) }),
    type: 'cloze',
    sourceId: source.id,
    deckId: source.deckId,
    blankIndex,
    ...prompt,
  }))
  return {
    ...state,
    cards: replaceCards(state, source.id, replacements),
    clozeSources: existing
      ? state.clozeSources.map(item => item.id === source.id ? source : item)
      : [...state.clozeSources, source],
  }
}

export function removeCloze(state: AppState, sourceId: string): AppState {
  return {
    ...state,
    cards: replaceCards(state, sourceId, []),
    clozeSources: state.clozeSources.filter(item => item.id !== sourceId),
  }
}

export function removeClozeCard(state: AppState, cardId: string): AppState {
  const card = state.cards.find(c => c.id === cardId)
  if (card?.type !== 'cloze') throw new Error('This Cloze card no longer exists.')
  const source = state.clozeSources.find(s => s.id === card.sourceId)
  if (!source) throw new Error('Missing Cloze source.')
  const blanks = readBlanks(source.text)
  if (blanks.length === 1) return removeCloze(state, source.id)

  // Unwrap exactly this occurrence, even if another blank has the same answer.
  const text = (blanks[0]?.before ?? '') + blanks.map(({ answer, after }, i) =>
    (i === card.blankIndex ? answer : '[[' + answer + ']]') + after).join('')
  const siblings = state.cards
    .filter((c): c is ClozeCard => c.type === 'cloze' && c.sourceId === source.id && c.id !== cardId)
    .map(c => c.blankIndex > card.blankIndex ? { ...c, blankIndex: c.blankIndex - 1 } : c)
  return {
    ...state,
    cards: replaceCards(state, source.id, siblings),
    clozeSources: state.clozeSources.map(s => s.id === source.id ? { ...s, text } : s),
  }
}
