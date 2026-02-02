import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  Sparkles,
  Scissors,
  MessageSquareOff,
  VolumeX,
  Wand2,
  Loader2,
  ChevronDown,
  Check,
  AlertCircle
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { formatDuration } from '@/utils/format'

interface AIToolsPanelProps {
  hasTranscript: boolean
  onAnalyze: (type: string) => Promise<void>
  onJumpCuts: () => Promise<{ silenceCount: number; totalSilenceRemoved: number }>
  onRemoveFillers: () => Promise<{ fillerCount: number; totalDuration: number }>
  isAnalyzing: boolean
  isProcessing: boolean
}

export function AIToolsPanel({
  hasTranscript,
  onAnalyze,
  onJumpCuts,
  onRemoveFillers,
  isAnalyzing,
  isProcessing,
}: AIToolsPanelProps) {
  const [expandedTool, setExpandedTool] = useState<string | null>(null)
  const [results, setResults] = useState<Record<string, { success: boolean; message: string }>>({})

  const handleJumpCuts = async () => {
    try {
      const result = await onJumpCuts()
      setResults({
        ...results,
        jumpCuts: {
          success: true,
          message: `Removed ${result.silenceCount} silences (${formatDuration(result.totalSilenceRemoved)} total)`
        }
      })
    } catch (e) {
      setResults({
        ...results,
        jumpCuts: { success: false, message: 'Failed to process' }
      })
    }
  }

  const handleRemoveFillers = async () => {
    try {
      const result = await onRemoveFillers()
      setResults({
        ...results,
        fillers: {
          success: true,
          message: `Found ${result.fillerCount} filler words (${formatDuration(result.totalDuration)} total)`
        }
      })
    } catch (e) {
      setResults({
        ...results,
        fillers: { success: false, message: 'Failed to process' }
      })
    }
  }

  const tools = [
    {
      id: 'analyze',
      icon: Sparkles,
      title: 'AI Analyze',
      description: 'Get intelligent suggestions for highlights, hooks, and cuts',
      disabled: !hasTranscript,
      action: () => onAnalyze('full'),
      loading: isAnalyzing,
    },
    {
      id: 'jumpCuts',
      icon: VolumeX,
      title: 'Jump Cuts',
      description: 'Automatically remove silences and dead air',
      disabled: false,
      action: handleJumpCuts,
      loading: isProcessing,
      result: results.jumpCuts,
    },
    {
      id: 'fillers',
      icon: MessageSquareOff,
      title: 'Remove Fillers',
      description: 'Detect and remove "um", "uh", "like", etc.',
      disabled: !hasTranscript,
      action: handleRemoveFillers,
      loading: isProcessing,
      result: results.fillers,
    },
    {
      id: 'highlights',
      icon: Scissors,
      title: 'Find Highlights',
      description: 'Identify the most engaging moments',
      disabled: !hasTranscript,
      action: () => onAnalyze('highlights'),
      loading: isAnalyzing,
    },
    {
      id: 'hooks',
      icon: Wand2,
      title: 'Find Hooks',
      description: 'Suggest the best opening moments',
      disabled: !hasTranscript,
      action: () => onAnalyze('hooks'),
      loading: isAnalyzing,
    },
  ]

  return (
    <div className="space-y-2">
      {!hasTranscript && (
        <div className="p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20 mb-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-yellow-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-yellow-500 font-medium">Transcript required</p>
              <p className="text-yellow-500/70 text-sm">
                Some AI tools require a transcript. Click "Transcribe" to get started.
              </p>
            </div>
          </div>
        </div>
      )}

      {tools.map((tool) => (
        <div
          key={tool.id}
          className={cn(
            'rounded-xl border transition-all overflow-hidden',
            expandedTool === tool.id
              ? 'border-violet-500/50 bg-violet-500/5'
              : 'border-slate-700 bg-slate-800/30',
            tool.disabled && 'opacity-50'
          )}
        >
          <button
            onClick={() => setExpandedTool(expandedTool === tool.id ? null : tool.id)}
            disabled={tool.disabled}
            className="w-full p-4 flex items-center gap-3 text-left"
          >
            <div className={cn(
              'w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0',
              expandedTool === tool.id ? 'bg-violet-500/20' : 'bg-slate-700'
            )}>
              <tool.icon className={cn(
                'w-5 h-5',
                expandedTool === tool.id ? 'text-violet-400' : 'text-slate-400'
              )} />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-medium text-white">{tool.title}</h4>
              <p className="text-sm text-slate-400 truncate">{tool.description}</p>
            </div>
            <ChevronDown className={cn(
              'w-5 h-5 text-slate-400 transition-transform',
              expandedTool === tool.id && 'rotate-180'
            )} />
          </button>

          <AnimatePresence>
            {expandedTool === tool.id && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="px-4 pb-4 space-y-3">
                  {/* Result message */}
                  {tool.result && (
                    <div className={cn(
                      'p-3 rounded-lg flex items-start gap-2',
                      tool.result.success
                        ? 'bg-green-500/10 text-green-400'
                        : 'bg-red-500/10 text-red-400'
                    )}>
                      {tool.result.success ? (
                        <Check className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      ) : (
                        <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                      )}
                      <span className="text-sm">{tool.result.message}</span>
                    </div>
                  )}

                  {/* Action button */}
                  <button
                    onClick={tool.action}
                    disabled={tool.loading || tool.disabled}
                    className={cn(
                      'w-full py-2.5 rounded-lg font-medium transition-all',
                      'bg-violet-600 hover:bg-violet-500 text-white',
                      'disabled:opacity-50 disabled:cursor-not-allowed',
                      'flex items-center justify-center gap-2'
                    )}
                  >
                    {tool.loading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Processing...
                      </>
                    ) : (
                      <>
                        <tool.icon className="w-4 h-4" />
                        Run {tool.title}
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  )
}
