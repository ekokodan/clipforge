import { useState, useRef, useEffect, useCallback } from 'react'
import { 
  ZoomIn, 
  ZoomOut, 
  Scissors
} from 'lucide-react'
import { formatTime } from '@/utils/format'
import type { Clip, TranscriptWord } from '@/types'

interface TimelineProps {
  duration: number
  currentTime: number
  clips: Clip[]
  words?: TranscriptWord[]
  selectionStart: number | null
  selectionEnd: number | null
  onSeek: (time: number) => void
  onSelectionChange: (start: number | null, end: number | null) => void
  onCreateClip: () => void
}

export function Timeline({
  duration,
  currentTime,
  clips,
  words = [],
  selectionStart,
  selectionEnd,
  onSeek,
  onSelectionChange,
  onCreateClip,
}: TimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState(1) // 1 = fit to view, higher = zoomed in
  const [isDragging, setIsDragging] = useState(false)
  const [dragMode, setDragMode] = useState<'seek' | 'select'>('seek')
  const [waveformData, setWaveformData] = useState<number[]>([])

  // Generate fake waveform data based on words (speech activity)
  useEffect(() => {
    if (!words.length || !duration) return
    
    const samples = Math.floor(duration * 10) // 10 samples per second
    const data: number[] = new Array(samples).fill(0.1)
    
    words.forEach(word => {
      const startSample = Math.floor(word.startTime * 10)
      const endSample = Math.floor(word.endTime * 10)
      for (let i = startSample; i <= endSample && i < samples; i++) {
        // Vary height based on word length (longer words = more energy)
        data[i] = Math.min(0.3 + (word.word.length / 15) * 0.7, 1)
      }
    })
    
    // Smooth the waveform
    const smoothed = data.map((_val, i) => {
      const start = Math.max(0, i - 2)
      const end = Math.min(data.length, i + 3)
      const slice = data.slice(start, end)
      return slice.reduce((a, b) => a + b, 0) / slice.length
    })
    
    setWaveformData(smoothed)
  }, [words, duration])
  
  const timelineWidth = duration * 50 * zoom // 50px per second at zoom 1
  
  const handleMouseDown = (e: React.MouseEvent) => {
    if (!containerRef.current) return
    
    const rect = containerRef.current.getBoundingClientRect()
    const scrollLeft = containerRef.current.scrollLeft
    const x = e.clientX - rect.left + scrollLeft
    const time = (x / timelineWidth) * duration
    
    if (e.shiftKey) {
      // Shift+click for selection
      setDragMode('select')
      onSelectionChange(time, time)
    } else {
      setDragMode('seek')
      onSeek(Math.max(0, Math.min(duration, time)))
    }
    
    setIsDragging(true)
  }
  
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging || !containerRef.current) return
    
    const rect = containerRef.current.getBoundingClientRect()
    const scrollLeft = containerRef.current.scrollLeft
    const x = e.clientX - rect.left + scrollLeft
    const time = Math.max(0, Math.min(duration, (x / timelineWidth) * duration))
    
    if (dragMode === 'select' && selectionStart !== null) {
      onSelectionChange(selectionStart, time)
    } else {
      onSeek(time)
    }
  }, [isDragging, dragMode, duration, timelineWidth, selectionStart, onSeek, onSelectionChange])
  
  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])
  
  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleMouseUp)
      return () => {
        window.removeEventListener('mousemove', handleMouseMove)
        window.removeEventListener('mouseup', handleMouseUp)
      }
    }
  }, [isDragging, handleMouseMove, handleMouseUp])
  
  // Auto-scroll to keep playhead visible
  useEffect(() => {
    if (!containerRef.current || isDragging) return
    
    const container = containerRef.current
    const playheadX = (currentTime / duration) * timelineWidth
    const viewStart = container.scrollLeft
    const viewEnd = viewStart + container.clientWidth
    
    if (playheadX < viewStart + 100 || playheadX > viewEnd - 100) {
      container.scrollTo({
        left: playheadX - container.clientWidth / 2,
        behavior: 'smooth'
      })
    }
  }, [currentTime, duration, timelineWidth, isDragging])
  
  const zoomIn = () => setZoom(z => Math.min(z * 1.5, 10))
  const zoomOut = () => setZoom(z => Math.max(z / 1.5, 0.5))

  // Guard against duration=0 to prevent NaN calculations
  if (!duration) {
    return (
      <div className="h-32 bg-slate-900 rounded-xl flex items-center justify-center">
        <span className="text-slate-500 text-sm">Loading video...</span>
      </div>
    )
  }

  // Time markers
  const markerInterval = zoom > 2 ? 1 : zoom > 1 ? 5 : 10 // seconds
  const markers: number[] = []
  for (let t = 0; t <= duration; t += markerInterval) {
    markers.push(t)
  }
  
  return (
    <div className="space-y-2">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={zoomOut}
            className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition-colors"
            title="Zoom out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-sm text-slate-400 w-16 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            onClick={zoomIn}
            className="p-2 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition-colors"
            title="Zoom in"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
        
        <div className="flex items-center gap-2 text-sm text-slate-400">
          <span>Shift+drag to select</span>
          {selectionStart !== null && selectionEnd !== null && (
            <button
              onClick={onCreateClip}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-violet-600 text-white hover:bg-violet-500 transition-colors"
            >
              <Scissors className="w-4 h-4" />
              Create Clip
            </button>
          )}
        </div>
      </div>
      
      {/* Timeline */}
      <div
        ref={containerRef}
        className="relative h-32 bg-slate-900 rounded-xl overflow-x-auto overflow-y-hidden cursor-crosshair"
        onMouseDown={handleMouseDown}
      >
        <div
          className="relative h-full"
          style={{ width: timelineWidth }}
        >
          {/* Time markers */}
          <div className="absolute top-0 left-0 right-0 h-6 border-b border-slate-800">
            {markers.map((t) => (
              <div
                key={t}
                className="absolute top-0 h-full flex flex-col items-center"
                style={{ left: (t / duration) * timelineWidth }}
              >
                <div className="h-2 w-px bg-slate-700" />
                <span className="text-xs text-slate-500 mt-0.5">
                  {formatTime(t)}
                </span>
              </div>
            ))}
          </div>
          
          {/* Waveform */}
          <div className="absolute top-6 left-0 right-0 bottom-0 flex items-center">
            <svg
              className="w-full h-full"
              preserveAspectRatio="none"
              viewBox={`0 0 ${waveformData.length} 100`}
            >
              {waveformData.map((val, i) => (
                <rect
                  key={i}
                  x={i}
                  y={50 - val * 40}
                  width={1}
                  height={val * 80}
                  className="fill-slate-600"
                />
              ))}
            </svg>
          </div>
          
          {/* Clips */}
          {clips.map((clip) => (
            <div
              key={clip.id}
              className="absolute top-8 bottom-2 bg-cyan-500/20 border-l-2 border-r-2 border-cyan-500 rounded"
              style={{
                left: (clip.startTime / duration) * timelineWidth,
                width: ((clip.endTime - clip.startTime) / duration) * timelineWidth,
              }}
            >
              <div className="px-2 py-1 text-xs text-cyan-300 truncate">
                {clip.name}
              </div>
            </div>
          ))}
          
          {/* Selection */}
          {selectionStart !== null && selectionEnd !== null && (
            <div
              className="absolute top-6 bottom-0 bg-violet-500/30 border-l-2 border-r-2 border-violet-500"
              style={{
                left: (Math.min(selectionStart, selectionEnd) / duration) * timelineWidth,
                width: (Math.abs(selectionEnd - selectionStart) / duration) * timelineWidth,
              }}
            />
          )}
          
          {/* Playhead */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white z-10 pointer-events-none"
            style={{ left: (currentTime / duration) * timelineWidth }}
          >
            <div className="absolute -top-0 left-1/2 -translate-x-1/2 w-3 h-3 bg-white rounded-full" />
            <div className="absolute top-4 left-1/2 -translate-x-1/2 px-1.5 py-0.5 bg-slate-900 rounded text-xs text-white whitespace-nowrap">
              {formatTime(currentTime, true)}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
