import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { 
  Film, 
  Clock, 
  Scissors,
  Sparkles,
  AlertCircle,
  Loader2,
  Trash2
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { formatDuration, formatFileSize, formatDateTime } from '@/utils/format'
import type { Project } from '@/types'

interface ProjectCardProps {
  project: Project
  onDelete?: () => void
}

const statusConfig = {
  uploaded: { icon: Film, color: 'text-slate-400', label: 'Ready' },
  transcribing: { icon: Loader2, color: 'text-yellow-400', label: 'Transcribing...' },
  ready: { icon: Sparkles, color: 'text-green-400', label: 'Ready to edit' },
  processing: { icon: Loader2, color: 'text-violet-400', label: 'Processing...' },
  error: { icon: AlertCircle, color: 'text-red-400', label: 'Error' },
}

export function ProjectCard({ project, onDelete }: ProjectCardProps) {
  const status = statusConfig[project.status] || statusConfig.uploaded
  const StatusIcon = status.icon
  const isProcessing = project.status === 'transcribing' || project.status === 'processing'
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -4 }}
      className="group relative"
    >
      <Link
        to={`/editor/${project.id}`}
        className={cn(
          'block border border-slate-800 rounded-2xl p-5 transition-all',
          'hover:border-slate-700 hover:bg-slate-800/30',
          isProcessing && 'pulse-glow'
        )}
      >
        {/* Thumbnail placeholder */}
        <div className="aspect-video rounded-xl bg-slate-800 mb-4 flex items-center justify-center overflow-hidden">
          <Film className="w-12 h-12 text-slate-600" />
        </div>
        
        {/* Info */}
        <div className="space-y-2">
          <h3 className="font-semibold text-white truncate group-hover:text-violet-400 transition-colors">
            {project.name}
          </h3>
          
          <div className="flex items-center gap-4 text-sm text-slate-400">
            {project.duration && (
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                {formatDuration(project.duration)}
              </span>
            )}
            <span>{formatFileSize(project.fileSize)}</span>
          </div>
          
          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2">
              <StatusIcon className={cn(
                'w-4 h-4',
                status.color,
                isProcessing && 'animate-spin'
              )} />
              <span className={cn('text-sm', status.color)}>
                {status.label}
              </span>
            </div>
            
            {project.clipCount > 0 && (
              <span className="flex items-center gap-1 text-sm text-slate-500">
                <Scissors className="w-4 h-4" />
                {project.clipCount}
              </span>
            )}
          </div>
          
          <p className="text-xs text-slate-500">
            {formatDateTime(project.createdAt)}
          </p>
        </div>
      </Link>
      
      {/* Delete button */}
      {onDelete && (
        <button
          onClick={(e) => {
            e.preventDefault()
            onDelete()
          }}
          className={cn(
            'absolute top-3 right-3 p-2 rounded-lg',
            'bg-slate-900/80 opacity-0 group-hover:opacity-100',
            'hover:bg-red-500/20 text-slate-400 hover:text-red-400',
            'transition-all'
          )}
        >
          <Trash2 className="w-4 h-4" />
        </button>
      )}
    </motion.div>
  )
}
