import { useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  ArrowLeft,
  Play,
  Pause,
  Scissors,
  Sparkles,
  Download,
  Loader2,
  Wand2,
  ChevronRight,
  Check,
  X,
  Clock,
  MessageSquare
} from 'lucide-react'
import { 
  useProject, 
  useTranscribe, 
  useAnalyze,
  useCreateClip,
  useExportClip,
  useAcceptSuggestion,
  useQuickEdit,
  getVideoUrl,
  getClipDownloadUrl
} from '@/hooks/useApi'
import { cn } from '@/utils/cn'
import { formatTime, formatDuration } from '@/utils/format'
import { Timeline } from '@/components/Timeline'
import type { Suggestion, Clip } from '@/types'

export function Editor() {
  const { projectId } = useParams<{ projectId: string }>()
  const navigate = useNavigate()
  const videoRef = useRef<HTMLVideoElement>(null)
  
  const { data: project, isLoading, refetch } = useProject(projectId!)
  const transcribe = useTranscribe(projectId!)
  const analyze = useAnalyze(projectId!)
  const createClip = useCreateClip(projectId!)
  const exportClip = useExportClip(projectId!)
  const acceptSuggestion = useAcceptSuggestion(projectId!)
  const quickEdit = useQuickEdit(projectId!)
  
  // Video player state
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  
  // Selection state
  const [selectionStart, setSelectionStart] = useState<number | null>(null)
  const [selectionEnd, setSelectionEnd] = useState<number | null>(null)
  
  // Quick edit state
  const [quickEditCommand, setQuickEditCommand] = useState('')
  const [showQuickEdit, setShowQuickEdit] = useState(false)
  
  // Panel state
  const [activePanel, setActivePanel] = useState<'transcript' | 'suggestions' | 'clips'>('transcript')

  const togglePlayPause = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause()
      } else {
        videoRef.current.play()
      }
    }
  }
  
  const seekTo = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time
      setCurrentTime(time)
    }
  }
  
  const handleSelectionChange = (start: number | null, end: number | null) => {
    setSelectionStart(start)
    setSelectionEnd(end)
  }
  
  const handleTranscribe = async () => {
    await transcribe.mutateAsync()
    refetch()
  }
  
  const handleAnalyze = async () => {
    await analyze.mutateAsync({ type: 'full', contentStyle: 'educational' })
    refetch()
  }
  
  const handleAcceptSuggestion = async (suggestion: Suggestion) => {
    await acceptSuggestion.mutateAsync(suggestion.id)
    refetch()
  }
  
  const handleCreateClip = async () => {
    if (selectionStart !== null && selectionEnd !== null) {
      const start = Math.min(selectionStart, selectionEnd)
      const end = Math.max(selectionStart, selectionEnd)

      // Require minimum 0.1 second duration
      if (end - start < 0.1) {
        return
      }

      await createClip.mutateAsync({
        name: `Clip at ${formatTime(start)}`,
        startTime: start,
        endTime: end,
        clipType: 'manual',
      })
      setSelectionStart(null)
      setSelectionEnd(null)
      refetch()
    }
  }
  
  const handleExportClip = async (clipId: string) => {
    await exportClip.mutateAsync(clipId)
    refetch()
  }
  
  const handleQuickEdit = async () => {
    if (!quickEditCommand.trim()) return
    const result = await quickEdit.mutateAsync(quickEditCommand)
    console.log('Quick edit result:', result)
    setQuickEditCommand('')
    setShowQuickEdit(false)
  }
  
  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
      </div>
    )
  }
  
  if (!project) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-slate-400">Project not found</p>
      </div>
    )
  }
  
  const transcript = project.transcript
  const suggestions = project.suggestions || []
  const clips = project.clips || []
  const pendingSuggestions = suggestions.filter(s => s.status === 'pending')
  
  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/projects')}
            className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-lg font-semibold text-white">{project.name}</h1>
            <p className="text-sm text-slate-400">
              {formatDuration(project.duration || 0)} • {project.status}
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          {!transcript && (
            <button
              onClick={handleTranscribe}
              disabled={transcribe.isPending}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all',
                'bg-violet-600 hover:bg-violet-500',
                'disabled:opacity-50 disabled:cursor-not-allowed'
              )}
            >
              {transcribe.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MessageSquare className="w-4 h-4" />
              )}
              Transcribe
            </button>
          )}
          
          {transcript && (
            <button
              onClick={handleAnalyze}
              disabled={analyze.isPending}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-all',
                'bg-gradient-to-r from-violet-600 to-cyan-600',
                'hover:from-violet-500 hover:to-cyan-500',
                'disabled:opacity-50 disabled:cursor-not-allowed'
              )}
            >
              {analyze.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              AI Analyze
            </button>
          )}
        </div>
      </header>
      
      {/* Main content */}
      <div className="flex-1 flex min-h-0">
        {/* Video Section */}
        <div className="flex-1 flex flex-col p-6">
          {/* Video Player */}
          <div className="relative aspect-video bg-black rounded-xl overflow-hidden mb-4">
            <video
              ref={videoRef}
              src={getVideoUrl(projectId!)}
              className="w-full h-full"
              onClick={togglePlayPause}
              preload="metadata"
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
            />
            
            {/* Play/Pause overlay */}
            <button
              onClick={togglePlayPause}
              className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 hover:opacity-100 transition-opacity"
            >
              <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
                {isPlaying ? (
                  <Pause className="w-8 h-8 text-white" />
                ) : (
                  <Play className="w-8 h-8 text-white ml-1" />
                )}
              </div>
            </button>
            
            {/* Time display */}
            <div className="absolute bottom-4 left-4 px-3 py-1 rounded-lg bg-black/60 backdrop-blur-sm text-white text-sm font-mono">
              {formatTime(currentTime, true)} / {formatTime(duration)}
            </div>
          </div>
          
          {/* Timeline */}
          <Timeline
            duration={duration}
            currentTime={currentTime}
            clips={clips}
            words={transcript?.words || []}
            selectionStart={selectionStart}
            selectionEnd={selectionEnd}
            onSeek={seekTo}
            onSelectionChange={handleSelectionChange}
            onCreateClip={handleCreateClip}
          />

          {/* Quick Edit Controls */}
          <div className="mt-4 space-y-2">
            <button
              onClick={() => setShowQuickEdit(!showQuickEdit)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white text-sm transition-colors"
            >
              <Wand2 className="w-4 h-4" />
              Quick Edit
            </button>

            {/* Quick Edit Input */}
            <AnimatePresence>
              {showQuickEdit && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={quickEditCommand}
                    onChange={(e) => setQuickEditCommand(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleQuickEdit()}
                    placeholder="e.g., Extract the part about machine learning..."
                    className="flex-1 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white placeholder:text-slate-500 focus:outline-none focus:border-violet-500"
                  />
                  <button
                    onClick={handleQuickEdit}
                    disabled={quickEdit.isPending}
                    className="px-4 py-2 rounded-lg bg-violet-600 text-white hover:bg-violet-500 transition-colors"
                  >
                    {quickEdit.isPending ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <ChevronRight className="w-5 h-5" />
                    )}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        
        {/* Side Panel */}
        <div className="w-96 border-l border-slate-800 flex flex-col">
          {/* Panel Tabs */}
          <div className="flex border-b border-slate-800">
            {[
              { id: 'transcript', label: 'Transcript' },
              { id: 'suggestions', label: `AI (${pendingSuggestions.length})` },
              { id: 'clips', label: `Clips (${clips.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActivePanel(tab.id as typeof activePanel)}
                className={cn(
                  'flex-1 px-4 py-3 text-sm font-medium transition-colors',
                  activePanel === tab.id
                    ? 'text-white border-b-2 border-violet-500'
                    : 'text-slate-400 hover:text-white'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          
          {/* Panel Content */}
          <div className="flex-1 overflow-auto p-4">
            {activePanel === 'transcript' && (
              <TranscriptPanel
                transcript={transcript}
                currentTime={currentTime}
                onSeek={seekTo}
              />
            )}
            
            {activePanel === 'suggestions' && (
              <SuggestionsPanel
                suggestions={suggestions}
                onAccept={handleAcceptSuggestion}
                onSeek={seekTo}
              />
            )}
            
            {activePanel === 'clips' && (
              <ClipsPanel
                clips={clips}
                projectId={projectId!}
                onSeek={seekTo}
                onExport={handleExportClip}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// Transcript Panel Component
function TranscriptPanel({ 
  transcript, 
  currentTime, 
  onSeek 
}: { 
  transcript?: { fullText: string; words?: Array<{ word: string; startTime: number; endTime: number }> }
  currentTime: number
  onSeek: (time: number) => void
}) {
  if (!transcript) {
    return (
      <div className="text-center py-8">
        <MessageSquare className="w-12 h-12 text-slate-600 mx-auto mb-4" />
        <p className="text-slate-400">No transcript yet</p>
        <p className="text-slate-500 text-sm">Click "Transcribe" to get started</p>
      </div>
    )
  }
  
  const words = transcript.words || []
  
  return (
    <div className="space-y-1">
      {words.map((word, i) => {
        const isActive = currentTime >= word.startTime && currentTime <= word.endTime
        return (
          <span
            key={i}
            onClick={() => onSeek(word.startTime)}
            className={cn(
              'inline cursor-pointer transition-colors',
              isActive
                ? 'bg-violet-500/30 text-white'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            )}
          >
            {word.word}{' '}
          </span>
        )
      })}
    </div>
  )
}

// Suggestions Panel Component
function SuggestionsPanel({
  suggestions,
  onAccept,
  onSeek,
}: {
  suggestions: Suggestion[]
  onAccept: (s: Suggestion) => void
  onSeek: (time: number) => void
}) {
  if (suggestions.length === 0) {
    return (
      <div className="text-center py-8">
        <Sparkles className="w-12 h-12 text-slate-600 mx-auto mb-4" />
        <p className="text-slate-400">No suggestions yet</p>
        <p className="text-slate-500 text-sm">Click "AI Analyze" to get recommendations</p>
      </div>
    )
  }
  
  const pending = suggestions.filter(s => s.status === 'pending')
  const accepted = suggestions.filter(s => s.status === 'accepted')
  
  return (
    <div className="space-y-4">
      {pending.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-slate-400 mb-2">Pending</h3>
          {pending.map((s) => (
            <SuggestionCard key={s.id} suggestion={s} onAccept={onAccept} onSeek={onSeek} />
          ))}
        </div>
      )}
      
      {accepted.length > 0 && (
        <div>
          <h3 className="text-sm font-medium text-slate-400 mb-2">Accepted</h3>
          {accepted.map((s) => (
            <SuggestionCard key={s.id} suggestion={s} onAccept={onAccept} onSeek={onSeek} />
          ))}
        </div>
      )}
    </div>
  )
}

function SuggestionCard({
  suggestion,
  onAccept,
  onSeek,
}: {
  suggestion: Suggestion
  onAccept: (s: Suggestion) => void
  onSeek: (time: number) => void
}) {
  const isPending = suggestion.status === 'pending'
  
  return (
    <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700 mb-3">
      <div className="flex items-start justify-between mb-2">
        <span className={cn(
          'px-2 py-0.5 rounded text-xs font-medium',
          suggestion.suggestionType === 'highlight' && 'bg-yellow-500/20 text-yellow-400',
          suggestion.suggestionType === 'hook' && 'bg-green-500/20 text-green-400',
          suggestion.suggestionType === 'remove_filler' && 'bg-red-500/20 text-red-400',
        )}>
          {suggestion.suggestionType}
        </span>
        <span className="text-xs text-slate-500">
          {Math.round(suggestion.confidence * 100)}% confidence
        </span>
      </div>
      
      <h4 className="font-medium text-white mb-1">{suggestion.title}</h4>
      
      {suggestion.reasoning && (
        <p className="text-sm text-slate-400 mb-2">{suggestion.reasoning}</p>
      )}
      
      <button
        onClick={() => onSeek(suggestion.startTime)}
        className="flex items-center gap-1 text-xs text-slate-500 hover:text-white mb-3 transition-colors"
      >
        <Clock className="w-3 h-3" />
        {formatTime(suggestion.startTime)} - {formatTime(suggestion.endTime)}
      </button>
      
      {isPending && (
        <div className="flex gap-2">
          <button
            onClick={() => onAccept(suggestion)}
            className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-green-600 text-white text-sm hover:bg-green-500 transition-colors"
          >
            <Check className="w-4 h-4" />
            Accept
          </button>
          <button className="flex items-center justify-center px-3 py-1.5 rounded-lg bg-slate-700 text-slate-300 text-sm hover:bg-slate-600 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  )
}

// Clips Panel Component
function ClipsPanel({
  clips,
  projectId,
  onSeek,
  onExport,
}: {
  clips: Clip[]
  projectId: string
  onSeek: (time: number) => void
  onExport: (clipId: string) => void
}) {
  if (clips.length === 0) {
    return (
      <div className="text-center py-8">
        <Scissors className="w-12 h-12 text-slate-600 mx-auto mb-4" />
        <p className="text-slate-400">No clips yet</p>
        <p className="text-slate-500 text-sm">Select a range on the timeline to create clips</p>
      </div>
    )
  }
  
  return (
    <div className="space-y-3">
      {clips.map((clip) => (
        <div key={clip.id} className="p-4 rounded-xl bg-slate-800/50 border border-slate-700">
          <div className="flex items-start justify-between mb-2">
            <h4 className="font-medium text-white">{clip.name}</h4>
            {clip.isAiSuggested && (
              <Sparkles className="w-4 h-4 text-violet-400" />
            )}
          </div>
          
          <button
            onClick={() => onSeek(clip.startTime)}
            className="flex items-center gap-1 text-xs text-slate-500 hover:text-white mb-3 transition-colors"
          >
            <Clock className="w-3 h-3" />
            {formatTime(clip.startTime)} - {formatTime(clip.endTime)} ({formatDuration(clip.duration)})
          </button>
          
          <div className="flex gap-2">
            {clip.status === 'exported' ? (
              <a
                href={getClipDownloadUrl(projectId, clip.id)}
                download
                className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-green-600 text-white text-sm hover:bg-green-500 transition-colors"
              >
                <Download className="w-4 h-4" />
                Download
              </a>
            ) : (
              <button
                onClick={() => onExport(clip.id)}
                disabled={clip.status === 'exporting'}
                className="flex-1 flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-violet-600 text-white text-sm hover:bg-violet-500 transition-colors disabled:opacity-50"
              >
                {clip.status === 'exporting' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Export
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
