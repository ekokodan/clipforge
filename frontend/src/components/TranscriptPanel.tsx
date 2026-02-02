import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  MessageSquare, 
  Search,
  ChevronDown,
  Clock
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { formatTime } from '@/utils/format'
import type { TranscriptWord } from '@/types'

interface TranscriptPanelProps {
  words?: TranscriptWord[]
  currentTime: number
  onSeek: (time: number) => void
  onSelectRange?: (start: number, end: number) => void
}

interface Sentence {
  text: string
  words: TranscriptWord[]
  startTime: number
  endTime: number
}

export function TranscriptPanel({
  words = [],
  currentTime,
  onSeek,
  onSelectRange,
}: TranscriptPanelProps) {
  const [searchQuery, setSearchQuery] = useState('')
  const [expandedSentence, setExpandedSentence] = useState<number | null>(null)
  const activeRef = useRef<HTMLDivElement>(null)
  
  // Group words into sentences
  const sentences = groupWordsIntoSentences(words)
  
  // Filter by search
  const filteredSentences = searchQuery
    ? sentences.filter(s => 
        s.text.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : sentences
  
  // Find active sentence
  const activeSentenceIndex = sentences.findIndex(
    s => currentTime >= s.startTime && currentTime <= s.endTime
  )
  
  // Auto-scroll to active sentence
  useEffect(() => {
    if (activeRef.current && activeSentenceIndex >= 0 && !searchQuery) {
      activeRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      })
    }
  }, [activeSentenceIndex, searchQuery])
  
  if (!words.length) {
    return (
      <div className="text-center py-8">
        <MessageSquare className="w-12 h-12 text-slate-600 mx-auto mb-4" />
        <p className="text-slate-400">No transcript yet</p>
        <p className="text-slate-500 text-sm">Click "Transcribe" to get started</p>
      </div>
    )
  }
  
  return (
    <div className="flex flex-col h-full">
      {/* Search */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search transcript..."
          className={cn(
            'w-full pl-10 pr-4 py-2 rounded-lg',
            'bg-slate-800/50 border border-slate-700',
            'text-white placeholder:text-slate-500 text-sm',
            'focus:outline-none focus:border-violet-500',
            'transition-colors'
          )}
        />
      </div>
      
      {/* Sentences */}
      <div className="flex-1 overflow-auto space-y-2">
        <AnimatePresence>
          {filteredSentences.map((sentence, index) => {
            const isActive = sentences.indexOf(sentence) === activeSentenceIndex
            const isExpanded = expandedSentence === index
            
            return (
              <motion.div
                key={index}
                ref={isActive ? activeRef : undefined}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className={cn(
                  'p-3 rounded-lg cursor-pointer transition-all',
                  isActive
                    ? 'bg-violet-500/20 border border-violet-500/50'
                    : 'bg-slate-800/30 border border-transparent hover:bg-slate-800/50'
                )}
                onClick={() => onSeek(sentence.startTime)}
              >
                <div className="flex items-start gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setExpandedSentence(isExpanded ? null : index)
                    }}
                    className="mt-0.5 p-1 rounded hover:bg-slate-700 transition-colors"
                  >
                    <ChevronDown className={cn(
                      'w-4 h-4 text-slate-400 transition-transform',
                      isExpanded && 'rotate-180'
                    )} />
                  </button>
                  
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      'text-sm leading-relaxed',
                      isActive ? 'text-white' : 'text-slate-300'
                    )}>
                      {highlightActiveWord(sentence, currentTime, isActive)}
                    </p>
                    
                    <div className="flex items-center gap-2 mt-1">
                      <span className="flex items-center gap-1 text-xs text-slate-500">
                        <Clock className="w-3 h-3" />
                        {formatTime(sentence.startTime)}
                      </span>
                      <span className="text-xs text-slate-600">
                        {sentence.words.length} words
                      </span>
                    </div>
                  </div>
                </div>
                
                {/* Expanded word-by-word view */}
                <AnimatePresence>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="mt-3 pt-3 border-t border-slate-700 overflow-hidden"
                    >
                      <div className="flex flex-wrap gap-1">
                        {sentence.words.map((word, wordIndex) => {
                          const isWordActive = 
                            currentTime >= word.startTime && 
                            currentTime <= word.endTime
                          
                          return (
                            <button
                              key={wordIndex}
                              onClick={(e) => {
                                e.stopPropagation()
                                onSeek(word.startTime)
                              }}
                              className={cn(
                                'px-1.5 py-0.5 rounded text-xs transition-all',
                                isWordActive
                                  ? 'bg-violet-500 text-white'
                                  : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                              )}
                              title={`${formatTime(word.startTime, true)} - ${formatTime(word.endTime, true)}`}
                            >
                              {word.word}
                            </button>
                          )
                        })}
                      </div>
                      
                      {onSelectRange && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            onSelectRange(sentence.startTime, sentence.endTime)
                          }}
                          className="mt-2 text-xs text-violet-400 hover:text-violet-300"
                        >
                          Select this sentence
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
      
      {/* Stats */}
      <div className="pt-4 border-t border-slate-800 text-xs text-slate-500">
        {words.length} words • {sentences.length} sentences
      </div>
    </div>
  )
}

function groupWordsIntoSentences(words: TranscriptWord[]): Sentence[] {
  if (!words.length) return []
  
  const sentences: Sentence[] = []
  let currentSentence: TranscriptWord[] = []
  
  for (const word of words) {
    currentSentence.push(word)
    
    // Check for sentence-ending punctuation
    const text = word.word.trim()
    if (
      text.endsWith('.') ||
      text.endsWith('?') ||
      text.endsWith('!') ||
      currentSentence.length > 25 // Max words per sentence
    ) {
      sentences.push({
        text: currentSentence.map(w => w.word).join(' '),
        words: currentSentence,
        startTime: currentSentence[0].startTime,
        endTime: currentSentence[currentSentence.length - 1].endTime
      })
      currentSentence = []
    }
  }
  
  // Don't forget the last sentence
  if (currentSentence.length > 0) {
    sentences.push({
      text: currentSentence.map(w => w.word).join(' '),
      words: currentSentence,
      startTime: currentSentence[0].startTime,
      endTime: currentSentence[currentSentence.length - 1].endTime
    })
  }
  
  return sentences
}

function highlightActiveWord(
  sentence: Sentence,
  currentTime: number,
  isActive: boolean
): React.ReactNode {
  if (!isActive) {
    return sentence.text
  }
  
  return sentence.words.map((word, i) => {
    const isWordActive = currentTime >= word.startTime && currentTime <= word.endTime
    
    return (
      <span
        key={i}
        className={cn(
          'transition-colors',
          isWordActive && 'bg-violet-500/50 text-white rounded px-0.5'
        )}
      >
        {word.word}{' '}
      </span>
    )
  })
}
