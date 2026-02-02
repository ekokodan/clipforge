export interface Video {
  id: string
  projectId: string
  originalFilename: string
  storedFilename: string
  fileSize: number
  duration?: number
  width?: number
  height?: number
  fps?: number
  order: number
  createdAt: string
}

export interface Project {
  id: string
  name: string
  description?: string
  originalFilename: string
  fileSize: number
  duration?: number
  width?: number
  height?: number
  fps?: number
  status: 'uploaded' | 'transcribing' | 'ready' | 'processing' | 'error' | 'merged'
  errorMessage?: string
  createdAt: string
  updatedAt: string
  hasTranscript: boolean
  clipCount: number
  suggestionCount: number
  videoCount: number
  videos: Video[]
  transcript?: Transcript
  clips?: Clip[]
  suggestions?: Suggestion[]
}

export interface Transcript {
  id: string
  projectId: string
  fullText: string
  language: string
  modelUsed: string
  processingTime?: number
  createdAt: string
  wordCount: number
  words?: TranscriptWord[]
}

export interface TranscriptWord {
  id: string
  word: string
  startTime: number
  endTime: number
  confidence?: number
  speakerId?: string
  segmentIndex?: number
}

export interface TranscriptSegment {
  index: number
  words: TranscriptWord[]
  startTime: number
  endTime: number
  text: string
}

export interface Clip {
  id: string
  projectId: string
  name: string
  description?: string
  startTime: number
  endTime: number
  duration: number
  outputFilename?: string
  isAiSuggested: boolean
  suggestionId?: string
  clipType: 'manual' | 'highlight' | 'hook' | 'outro' | 'filler'
  status: 'defined' | 'exporting' | 'exported' | 'error'
  createdAt: string
  exportedAt?: string
}

export interface Suggestion {
  id: string
  projectId: string
  suggestionType: 'highlight' | 'hook' | 'remove_filler' | 'cut' | 'trim'
  title: string
  reasoning?: string
  startTime: number
  endTime: number
  duration: number
  transcriptExcerpt?: string
  confidence: number
  priority: number
  status: 'pending' | 'accepted' | 'rejected' | 'modified'
  createdAt: string
  actedAt?: string
}

export interface AnalysisRequest {
  type?: 'full' | 'highlights' | 'hooks' | 'cleanup'
  targetDuration?: number
  contentStyle?: 'educational' | 'entertainment' | 'podcast' | 'interview'
  clearExisting?: boolean
}

export interface QuickEditResult {
  understood: boolean
  interpretation: string
  clips?: Array<{
    name: string
    startTime: number
    endTime: number
    reason: string
  }>
  cuts?: Array<{
    startTime: number
    endTime: number
    reason: string
  }>
  error?: string
}
