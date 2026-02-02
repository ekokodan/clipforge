import { useEffect, useRef, useCallback } from 'react'

interface AutoSaveOptions<T> {
  data: T
  onSave: (data: T) => Promise<void>
  interval?: number // ms
  enabled?: boolean
}

export function useAutoSave<T>({
  data,
  onSave,
  interval = 30000, // 30 seconds default
  enabled = true,
}: AutoSaveOptions<T>) {
  const lastSavedRef = useRef<string>('')
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const isSavingRef = useRef(false)

  const save = useCallback(async () => {
    if (isSavingRef.current) return
    
    const dataString = JSON.stringify(data)
    if (dataString === lastSavedRef.current) return
    
    isSavingRef.current = true
    try {
      await onSave(data)
      lastSavedRef.current = dataString
    } catch (error) {
      console.error('Auto-save failed:', error)
    } finally {
      isSavingRef.current = false
    }
  }, [data, onSave])

  // Schedule periodic saves
  useEffect(() => {
    if (!enabled) return

    timeoutRef.current = setInterval(save, interval)

    return () => {
      if (timeoutRef.current) {
        clearInterval(timeoutRef.current)
      }
    }
  }, [save, interval, enabled])

  // Save on unmount
  useEffect(() => {
    return () => {
      save()
    }
  }, [save])

  // Save on visibility change (tab switching)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        save()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [save])

  return { save, isSaving: isSavingRef.current }
}

// Local storage persistence for project state
interface ProjectState {
  currentTime: number
  zoom: number
  activePanel: string
  selectionStart: number | null
  selectionEnd: number | null
}

export function useLocalProjectState(projectId: string) {
  const storageKey = `clipforge_project_${projectId}`

  const getState = useCallback((): Partial<ProjectState> => {
    try {
      const stored = localStorage.getItem(storageKey)
      return stored ? JSON.parse(stored) : {}
    } catch {
      return {}
    }
  }, [storageKey])

  const setState = useCallback((state: Partial<ProjectState>) => {
    try {
      const current = getState()
      localStorage.setItem(storageKey, JSON.stringify({ ...current, ...state }))
    } catch (error) {
      console.error('Failed to save project state:', error)
    }
  }, [storageKey, getState])

  const clearState = useCallback(() => {
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // Ignore
    }
  }, [storageKey])

  return { getState, setState, clearState }
}

// Debounced state update for performance
export function useDebouncedCallback<T extends (...args: Parameters<T>) => void>(
  callback: T,
  delay: number
): T {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)

  const debouncedCallback = useCallback(
    (...args: Parameters<T>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
      timeoutRef.current = setTimeout(() => {
        callback(...args)
      }, delay)
    },
    [callback, delay]
  ) as T

  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  return debouncedCallback
}
