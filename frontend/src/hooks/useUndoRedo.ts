import { useState, useCallback } from 'react'

interface HistoryState<T> {
  past: T[]
  present: T
  future: T[]
}

export function useUndoRedo<T>(initialState: T) {
  const [history, setHistory] = useState<HistoryState<T>>({
    past: [],
    present: initialState,
    future: [],
  })

  const canUndo = history.past.length > 0
  const canRedo = history.future.length > 0

  const set = useCallback((newState: T | ((prev: T) => T)) => {
    setHistory((h) => {
      const newPresent = typeof newState === 'function'
        ? (newState as (prev: T) => T)(h.present)
        : newState

      // Don't add to history if nothing changed
      if (JSON.stringify(newPresent) === JSON.stringify(h.present)) {
        return h
      }

      return {
        past: [...h.past, h.present],
        present: newPresent,
        future: [],
      }
    })
  }, [])

  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h

      const previous = h.past[h.past.length - 1]
      const newPast = h.past.slice(0, -1)

      return {
        past: newPast,
        present: previous,
        future: [h.present, ...h.future],
      }
    })
  }, [])

  const redo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h

      const next = h.future[0]
      const newFuture = h.future.slice(1)

      return {
        past: [...h.past, h.present],
        present: next,
        future: newFuture,
      }
    })
  }, [])

  const reset = useCallback((newState: T) => {
    setHistory({
      past: [],
      present: newState,
      future: [],
    })
  }, [])

  return {
    state: history.present,
    set,
    undo,
    redo,
    reset,
    canUndo,
    canRedo,
    historyLength: history.past.length + history.future.length,
  }
}

// Specialized version for clip editing
export interface ClipEdit {
  id: string
  action: 'create' | 'update' | 'delete'
  clip: {
    id: string
    name: string
    startTime: number
    endTime: number
  }
  previousState?: {
    name: string
    startTime: number
    endTime: number
  }
}

export function useClipHistory() {
  const [history, setHistory] = useState<{
    past: ClipEdit[]
    future: ClipEdit[]
  }>({
    past: [],
    future: [],
  })

  const canUndo = history.past.length > 0
  const canRedo = history.future.length > 0

  const recordEdit = useCallback((edit: ClipEdit) => {
    setHistory((h) => ({
      past: [...h.past, edit],
      future: [],
    }))
  }, [])

  const getUndoAction = useCallback((): ClipEdit | null => {
    if (history.past.length === 0) return null
    return history.past[history.past.length - 1]
  }, [history.past])

  const getRedoAction = useCallback((): ClipEdit | null => {
    if (history.future.length === 0) return null
    return history.future[0]
  }, [history.future])

  const commitUndo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h
      const edit = h.past[h.past.length - 1]
      return {
        past: h.past.slice(0, -1),
        future: [edit, ...h.future],
      }
    })
  }, [])

  const commitRedo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h
      const edit = h.future[0]
      return {
        past: [...h.past, edit],
        future: h.future.slice(1),
      }
    })
  }, [])

  const clear = useCallback(() => {
    setHistory({ past: [], future: [] })
  }, [])

  return {
    canUndo,
    canRedo,
    recordEdit,
    getUndoAction,
    getRedoAction,
    commitUndo,
    commitRedo,
    clear,
    undoCount: history.past.length,
    redoCount: history.future.length,
  }
}
