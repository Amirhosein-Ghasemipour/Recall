import { useCallback, useRef, useState } from 'react'
import type { StudySession } from './domain/model'
import type { GradeStep } from './domain/study'

// Keep this state above the study route, but out of the saved library.
export function useStudyMemory(session: StudySession | null) {
  const count = session?.reviews.length ?? 0
  const [queue, setQueue] = useState(session?.cardIds)
  const [initialCount, setInitialCount] = useState(count)
  const [history, setHistory] = useState<GradeStep[]>([])
  if (queue !== session?.cardIds) {
    setQueue(session?.cardIds)
    setInitialCount(count)
    setHistory([])
  }

  // Start the clock only when the question is displayed. A grade replaces the session.
  const timer = useRef<{ session: StudySession; deadline: number } | null>(null)
  const getDeadline = useCallback(() => {
    if (session?.mode !== 'timed') return Infinity
    if (timer.current?.session !== session) {
      timer.current = { session, deadline: Date.now() + 15_000 }
    }
    return timer.current.deadline
  }, [session])

  return { history, setHistory, cursor: count - initialCount, getDeadline }
}
