import type { Card } from './model'

type Prompt = Pick<Card, 'id' | 'question' | 'answer'>

export interface QuizAnswer extends Prompt {
  submitted: string
  correct: boolean
}

export function gradeAnswer({ id, question, answer }: Prompt, submitted: string): QuizAnswer {
  return { id, question, answer, submitted, correct: submitted.trim() === answer.trim() }
}
