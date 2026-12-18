import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { Flashcard } from './Flashcard'

test('the answer stays out of the document until revealed', () => {
  const card = { question: 'Capital of Australia?', answer: 'Canberra' }
  const front = renderToStaticMarkup(<Flashcard {...card} revealed={false} />)
  expect(front).toContain(card.question)
  expect(front).not.toContain(card.answer)

  const back = renderToStaticMarkup(<Flashcard {...card} revealed />)
  expect(back).toContain(card.answer)
})
