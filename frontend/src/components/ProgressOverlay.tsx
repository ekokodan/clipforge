import { motion, AnimatePresence } from 'framer-motion'
import { Loader2, Check, AlertCircle } from 'lucide-react'
import { cn } from '@/utils/cn'

interface ProgressOverlayProps {
  isVisible: boolean
  title: string
  description?: string
  progress?: number // 0-100
  status?: 'loading' | 'success' | 'error'
  onDismiss?: () => void
}

export function ProgressOverlay({
  isVisible,
  title,
  description,
  progress,
  status = 'loading',
  onDismiss,
}: ProgressOverlayProps) {
  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            className="bg-slate-900 border border-slate-700 rounded-2xl p-8 max-w-md w-full mx-4 text-center"
          >
            {/* Icon */}
            <div className={cn(
              'w-16 h-16 rounded-full mx-auto mb-6 flex items-center justify-center',
              status === 'loading' && 'bg-violet-500/20',
              status === 'success' && 'bg-green-500/20',
              status === 'error' && 'bg-red-500/20'
            )}>
              {status === 'loading' && (
                <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
              )}
              {status === 'success' && (
                <Check className="w-8 h-8 text-green-400" />
              )}
              {status === 'error' && (
                <AlertCircle className="w-8 h-8 text-red-400" />
              )}
            </div>
            
            {/* Title */}
            <h3 className="text-xl font-semibold text-white mb-2">
              {title}
            </h3>
            
            {/* Description */}
            {description && (
              <p className="text-slate-400 mb-6">
                {description}
              </p>
            )}
            
            {/* Progress bar */}
            {status === 'loading' && progress !== undefined && (
              <div className="mb-6">
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    className="h-full bg-gradient-to-r from-violet-500 to-cyan-500"
                    transition={{ ease: 'easeOut' }}
                  />
                </div>
                <p className="text-sm text-slate-500 mt-2">
                  {Math.round(progress)}%
                </p>
              </div>
            )}
            
            {/* Indeterminate progress */}
            {status === 'loading' && progress === undefined && (
              <div className="mb-6">
                <div className="h-2 bg-slate-800 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full w-1/3 bg-gradient-to-r from-violet-500 to-cyan-500 rounded-full"
                    animate={{
                      x: ['-100%', '400%'],
                    }}
                    transition={{
                      repeat: Infinity,
                      duration: 1.5,
                      ease: 'easeInOut',
                    }}
                  />
                </div>
              </div>
            )}
            
            {/* Dismiss button (only for success/error) */}
            {status !== 'loading' && onDismiss && (
              <button
                onClick={onDismiss}
                className={cn(
                  'px-6 py-2 rounded-lg font-medium transition-colors',
                  status === 'success' && 'bg-green-600 hover:bg-green-500 text-white',
                  status === 'error' && 'bg-slate-700 hover:bg-slate-600 text-white'
                )}
              >
                {status === 'success' ? 'Continue' : 'Dismiss'}
              </button>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

// Simpler inline progress for buttons
export function InlineProgress({ 
  isLoading, 
  progress 
}: { 
  isLoading: boolean
  progress?: number 
}) {
  if (!isLoading) return null
  
  return (
    <div className="absolute inset-0 bg-slate-900/80 flex items-center justify-center rounded-lg">
      <div className="flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
        {progress !== undefined && (
          <span className="text-sm text-slate-300">{Math.round(progress)}%</span>
        )}
      </div>
    </div>
  )
}
