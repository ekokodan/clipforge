import { useEffect, useCallback } from 'react'

interface ShortcutHandlers {
  onPlayPause?: () => void
  onSeekForward?: (seconds: number) => void
  onSeekBackward?: (seconds: number) => void
  onSetInPoint?: () => void
  onSetOutPoint?: () => void
  onCreateClip?: () => void
  onUndo?: () => void
  onRedo?: () => void
  onDelete?: () => void
  onExport?: () => void
  onZoomIn?: () => void
  onZoomOut?: () => void
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers, enabled = true) {
  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Don't trigger if typing in an input
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLTextAreaElement
    ) {
      return
    }
    
    const { key, shiftKey, metaKey, ctrlKey } = e
    const mod = metaKey || ctrlKey
    
    switch (key.toLowerCase()) {
      // Playback
      case ' ':
      case 'k':
        e.preventDefault()
        handlers.onPlayPause?.()
        break
        
      case 'j':
        e.preventDefault()
        handlers.onSeekBackward?.(shiftKey ? 10 : 5)
        break
        
      case 'l':
        e.preventDefault()
        handlers.onSeekForward?.(shiftKey ? 10 : 5)
        break
        
      case 'arrowleft':
        e.preventDefault()
        handlers.onSeekBackward?.(shiftKey ? 1 : 0.1)
        break
        
      case 'arrowright':
        e.preventDefault()
        handlers.onSeekForward?.(shiftKey ? 1 : 0.1)
        break
        
      // In/Out points
      case 'i':
        e.preventDefault()
        handlers.onSetInPoint?.()
        break
        
      case 'o':
        e.preventDefault()
        handlers.onSetOutPoint?.()
        break
        
      // Clip creation
      case 'c':
        if (!mod) {
          e.preventDefault()
          handlers.onCreateClip?.()
        }
        break
        
      // Undo/Redo
      case 'z':
        if (mod) {
          e.preventDefault()
          if (shiftKey) {
            handlers.onRedo?.()
          } else {
            handlers.onUndo?.()
          }
        }
        break
        
      // Delete
      case 'backspace':
      case 'delete':
        e.preventDefault()
        handlers.onDelete?.()
        break
        
      // Export
      case 'e':
        if (mod) {
          e.preventDefault()
          handlers.onExport?.()
        }
        break
        
      // Zoom
      case '=':
      case '+':
        if (mod) {
          e.preventDefault()
          handlers.onZoomIn?.()
        }
        break
        
      case '-':
        if (mod) {
          e.preventDefault()
          handlers.onZoomOut?.()
        }
        break
    }
  }, [handlers])
  
  useEffect(() => {
    if (!enabled) return
    
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown, enabled])
}

// Shortcut reference for UI display
export const SHORTCUTS = [
  { key: 'Space / K', action: 'Play/Pause' },
  { key: 'J', action: 'Seek back 5s' },
  { key: 'L', action: 'Seek forward 5s' },
  { key: '←/→', action: 'Frame step' },
  { key: 'I', action: 'Set in point' },
  { key: 'O', action: 'Set out point' },
  { key: 'C', action: 'Create clip' },
  { key: '⌘Z', action: 'Undo' },
  { key: '⌘⇧Z', action: 'Redo' },
  { key: '⌘E', action: 'Export' },
] as const
