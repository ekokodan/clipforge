import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, fetchApi, API_BASE_URL } from '@/config/api'
import type { Project, Video, Transcript, Clip, Suggestion, AnalysisRequest, QuickEditResult, TranscriptSegment } from '@/types'

// Projects
export function useProjects() {
  return useQuery({
    queryKey: ['projects'],
    queryFn: () => fetchApi<Project[]>(api.projects),
  })
}

export function useProject(projectId: string) {
  return useQuery({
    queryKey: ['project', projectId],
    queryFn: () => fetchApi<Project>(`${api.projects}/${projectId}`),
    enabled: !!projectId,
  })
}

export function useCreateProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (formData: FormData) => {
      // Use direct backend URL to bypass Vite proxy size limits
      const response = await fetch('http://localhost:5051/api/projects', {
        method: 'POST',
        body: formData,
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Upload failed')
      }
      return response.json() as Promise<Project>
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

export function useDeleteProject() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (projectId: string) =>
      fetchApi(`${api.projects}/${projectId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

// Videos
export function useAddVideo(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (formData: FormData) => {
      // Use direct backend URL to bypass Vite proxy size limits
      const response = await fetch(`http://localhost:5051/api/projects/${projectId}/videos`, {
        method: 'POST',
        body: formData,
      })
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Upload failed')
      }
      return response.json() as Promise<Video>
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

export function useReorderVideos(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (videoIds: string[]) =>
      fetchApi<{ message: string; videos: Video[] }>(`${api.projects}/${projectId}/videos/reorder`, {
        method: 'PUT',
        body: JSON.stringify({ videoIds }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    },
  })
}

export function useDeleteVideo(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (videoId: string) =>
      fetchApi(`${api.projects}/${projectId}/videos/${videoId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

export function useMergeVideos(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () =>
      fetchApi<{ message: string; project: Project; outputPath: string }>(`${api.projects}/${projectId}/merge`, {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      queryClient.invalidateQueries({ queryKey: ['projects'] })
    },
  })
}

export function getVideoFileUrl(projectId: string, videoId: string) {
  return `${API_BASE_URL}${api.projects}/${projectId}/videos/${videoId}`
}

// Transcription
export function useTranscribe(projectId: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: () => 
      fetchApi<Transcript>(`${api.transcription(projectId)}/transcribe`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    },
  })
}

export function useTranscriptSegments(projectId: string) {
  return useQuery({
    queryKey: ['transcript-segments', projectId],
    queryFn: () => fetchApi<TranscriptSegment[]>(`${api.transcription(projectId)}/transcript/segments`),
    enabled: !!projectId,
  })
}

// Clips
export function useClips(projectId: string) {
  return useQuery({
    queryKey: ['clips', projectId],
    queryFn: () => fetchApi<Clip[]>(api.clips(projectId)),
    enabled: !!projectId,
  })
}

export function useCreateClip(projectId: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (clip: Partial<Clip>) =>
      fetchApi<Clip>(api.clips(projectId), {
        method: 'POST',
        body: JSON.stringify(clip),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clips', projectId] })
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    },
  })
}

export function useDeleteClip(projectId: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (clipId: string) =>
      fetchApi(`${api.clips(projectId)}/${clipId}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clips', projectId] })
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    },
  })
}

export function useExportClip(projectId: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (clipId: string) =>
      fetchApi<Clip>(`${api.clips(projectId)}/${clipId}/export`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['clips', projectId] })
    },
  })
}

// AI Analysis
export function useAnalyze(projectId: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (request: AnalysisRequest) =>
      fetchApi<{ count: number; suggestions: Suggestion[] }>(`${api.ai(projectId)}/analyze`, {
        method: 'POST',
        body: JSON.stringify(request),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    },
  })
}

export function useSuggestions(projectId: string) {
  return useQuery({
    queryKey: ['suggestions', projectId],
    queryFn: () => fetchApi<Suggestion[]>(`${api.ai(projectId)}/suggestions`),
    enabled: !!projectId,
  })
}

export function useAcceptSuggestion(projectId: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (suggestionId: string) =>
      fetchApi<{ suggestion: Suggestion; clip: Clip }>(`${api.ai(projectId)}/suggestions/${suggestionId}/accept`, {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      queryClient.invalidateQueries({ queryKey: ['suggestions', projectId] })
      queryClient.invalidateQueries({ queryKey: ['clips', projectId] })
    },
  })
}

export function useQuickEdit(projectId: string) {
  return useMutation({
    mutationFn: (command: string) =>
      fetchApi<QuickEditResult>(`${api.ai(projectId)}/quick-edit`, {
        method: 'POST',
        body: JSON.stringify({ command }),
      }),
  })
}

// Video URL helper
export function getVideoUrl(projectId: string) {
  return `${API_BASE_URL}${api.projects}/${projectId}/video`
}

export function getClipDownloadUrl(projectId: string, clipId: string) {
  return `${API_BASE_URL}${api.clips(projectId)}/${clipId}/download`
}

// Editing features
export function useDetectSilences(projectId: string) {
  return useMutation({
    mutationFn: (options?: { thresholdDb?: number; minDuration?: number }) =>
      fetchApi<{
        count: number
        totalSilenceDuration: number
        silences: Array<{ startTime: number; endTime: number; duration: number }>
      }>(`${API_BASE_URL}/api/editing/${projectId}/detect-silences`, {
        method: 'POST',
        body: JSON.stringify(options || {}),
      }),
  })
}

export function useJumpCuts(projectId: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (options?: {
      thresholdDb?: number
      minSilenceDuration?: number
      padding?: number
      createClips?: boolean
    }) =>
      fetchApi<{
        silenceCount: number
        segmentCount: number
        totalSilenceRemoved: number
        estimatedDuration: number
        segments: Array<{ startTime: number; endTime: number; duration: number }>
        clips?: Clip[]
      }>(`${API_BASE_URL}/api/editing/${projectId}/jump-cuts`, {
        method: 'POST',
        body: JSON.stringify(options || {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
      queryClient.invalidateQueries({ queryKey: ['clips', projectId] })
    },
  })
}

export function useDetectFillers(projectId: string) {
  return useMutation({
    mutationFn: (fillerWords?: string[]) =>
      fetchApi<{
        count: number
        totalDuration: number
        fillers: Array<{ word: string; startTime: number; endTime: number; duration: number }>
        fillersByType: Record<string, { count: number; totalDuration: number }>
      }>(`${API_BASE_URL}/api/editing/${projectId}/detect-fillers`, {
        method: 'POST',
        body: JSON.stringify({ fillerWords }),
      }),
  })
}

// Captions
export function useCaptions(projectId: string) {
  return useQuery({
    queryKey: ['captions', projectId],
    queryFn: () =>
      fetchApi<{
        count: number
        captions: Array<{
          startTime: number
          endTime: number
          text: string
        }>
      }>(`${API_BASE_URL}/api/captions/${projectId}/captions`),
    enabled: !!projectId,
  })
}

export function getCaptionsSrtUrl(projectId: string) {
  return `${API_BASE_URL}/api/captions/${projectId}/captions/srt`
}

export function getCaptionsVttUrl(projectId: string) {
  return `${API_BASE_URL}/api/captions/${projectId}/captions/vtt`
}

// Media
export function useWaveform(projectId: string) {
  return useQuery({
    queryKey: ['waveform', projectId],
    queryFn: () =>
      fetchApi<{
        samples: number
        duration: number
        waveform: number[]
      }>(`${API_BASE_URL}/api/media/${projectId}/waveform`),
    enabled: !!projectId,
    staleTime: Infinity, // Waveform doesn't change
  })
}

export function useSpriteSheet(projectId: string) {
  const queryClient = useQueryClient()
  
  return useMutation({
    mutationFn: (interval?: number) =>
      fetchApi<{
        path: string
        thumbWidth: number
        thumbHeight: number
        columns: number
        rows: number
        count: number
        interval: number
        duration: number
      }>(`${API_BASE_URL}/api/media/${projectId}/sprite-sheet`, {
        method: 'POST',
        body: JSON.stringify({ interval: interval || 5.0 }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['project', projectId] })
    },
  })
}

export function getSpriteSheetUrl(projectId: string) {
  return `${API_BASE_URL}/api/media/${projectId}/sprite-sheet`
}

export function useVideoInfo(projectId: string) {
  return useQuery({
    queryKey: ['videoInfo', projectId],
    queryFn: () =>
      fetchApi<{
        duration: number
        size: number
        bitrate: number
        format: string
        video: {
          codec: string
          width: number
          height: number
          fps: number
          bitrate: number
        } | null
        audio: {
          codec: string
          sampleRate: number
          channels: number
          bitrate: number
        } | null
      }>(`${API_BASE_URL}/api/media/${projectId}/video-info`),
    enabled: !!projectId,
  })
}
