import { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, Film, X, Loader2, GripVertical, Plus } from 'lucide-react'
import { cn } from '@/utils/cn'
import { formatFileSize } from '@/utils/format'

interface UploadZoneProps {
  onUpload: (files: File[], name: string) => void
  isUploading: boolean
  multiple?: boolean
}

export function UploadZone({ onUpload, isUploading, multiple = true }: UploadZoneProps) {
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [projectName, setProjectName] = useState('')
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setSelectedFiles(prev => [...prev, ...acceptedFiles])
      if (!projectName && acceptedFiles.length > 0) {
        setProjectName(acceptedFiles[0].name.replace(/\.[^/.]+$/, ''))
      }
    }
  }, [projectName])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'video/*': ['.mp4', '.mov', '.avi', '.mkv', '.webm', '.m4v'],
    },
    maxFiles: multiple ? undefined : 1,
    disabled: isUploading,
  })

  const handleSubmit = () => {
    if (selectedFiles.length > 0) {
      onUpload(selectedFiles, projectName || selectedFiles[0].name)
    }
  }

  const handleRemoveFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index))
  }

  const handleClearAll = () => {
    setSelectedFiles([])
    setProjectName('')
  }

  const handleDragStart = (index: number) => {
    setDraggedIndex(index)
  }

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault()
    if (draggedIndex === null || draggedIndex === index) return

    const newFiles = [...selectedFiles]
    const draggedFile = newFiles[draggedIndex]
    newFiles.splice(draggedIndex, 1)
    newFiles.splice(index, 0, draggedFile)
    setSelectedFiles(newFiles)
    setDraggedIndex(index)
  }

  const handleDragEnd = () => {
    setDraggedIndex(null)
  }

  const totalSize = selectedFiles.reduce((acc, file) => acc + file.size, 0)
  const dropzoneProps = getRootProps()

  return (
    <div className="space-y-4">
      <AnimatePresence mode="wait">
        {selectedFiles.length === 0 ? (
          <motion.div
            key="dropzone"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            onClick={dropzoneProps.onClick}
            onKeyDown={dropzoneProps.onKeyDown}
            onFocus={dropzoneProps.onFocus}
            onBlur={dropzoneProps.onBlur}
            tabIndex={dropzoneProps.tabIndex}
            role={dropzoneProps.role}
            className={cn(
              'border-2 border-dashed rounded-2xl p-12 cursor-pointer transition-all',
              'flex flex-col items-center justify-center text-center',
              isDragActive
                ? 'border-violet-500 bg-violet-500/10'
                : 'border-slate-700 hover:border-slate-600 hover:bg-slate-800/30'
            )}
          >
            <input {...getInputProps()} />
            <div className={cn(
              'w-16 h-16 rounded-2xl flex items-center justify-center mb-4 transition-colors',
              isDragActive ? 'bg-violet-500/20' : 'bg-slate-800'
            )}>
              <Upload className={cn(
                'w-8 h-8 transition-colors',
                isDragActive ? 'text-violet-400' : 'text-slate-400'
              )} />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">
              {isDragActive ? 'Drop your videos here' : 'Upload videos'}
            </h3>
            <p className="text-slate-400 text-sm">
              Drag & drop or click to select {multiple && '(multiple allowed)'}
            </p>
            <p className="text-slate-500 text-xs mt-2">
              MP4, MOV, AVI, MKV, WEBM up to 500MB each
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="preview"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="border border-slate-700 rounded-2xl p-6 bg-slate-800/30"
          >
            {/* Project Name Input */}
            <div className="mb-4">
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="Project name"
                className="w-full bg-transparent border-b border-slate-700 pb-2 text-white font-medium focus:outline-none focus:border-violet-500 transition-colors text-lg"
                disabled={isUploading}
              />
            </div>

            {/* File List */}
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {selectedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${index}`}
                  draggable={!isUploading && selectedFiles.length > 1}
                  onDragStart={() => handleDragStart(index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDragEnd={handleDragEnd}
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-xl bg-slate-800/50 border border-slate-700',
                    draggedIndex === index && 'opacity-50',
                    !isUploading && selectedFiles.length > 1 && 'cursor-grab active:cursor-grabbing'
                  )}
                >
                  {selectedFiles.length > 1 && (
                    <GripVertical className="w-4 h-4 text-slate-500 flex-shrink-0" />
                  )}
                  <div className="w-10 h-10 rounded-lg bg-violet-500/20 flex items-center justify-center flex-shrink-0">
                    <Film className="w-5 h-5 text-violet-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white text-sm font-medium truncate">{file.name}</p>
                    <p className="text-slate-500 text-xs">{formatFileSize(file.size)}</p>
                  </div>
                  <span className="text-slate-500 text-xs px-2">#{index + 1}</span>
                  {!isUploading && (
                    <button
                      onClick={() => handleRemoveFile(index)}
                      className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-400 hover:text-white transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Add More Button */}
            {multiple && !isUploading && (
              <div
                {...getRootProps()}
                className="mt-3 border border-dashed border-slate-700 rounded-xl p-3 flex items-center justify-center gap-2 cursor-pointer hover:border-slate-600 hover:bg-slate-800/30 transition-all"
              >
                <input {...getInputProps()} />
                <Plus className="w-4 h-4 text-slate-400" />
                <span className="text-slate-400 text-sm">Add more videos</span>
              </div>
            )}

            {/* Summary */}
            <div className="flex items-center justify-between mt-4 pt-4 border-t border-slate-700">
              <div>
                <span className="text-slate-400 text-sm">
                  {selectedFiles.length} video{selectedFiles.length !== 1 ? 's' : ''} • {formatFileSize(totalSize)}
                </span>
                {selectedFiles.length > 1 && (
                  <p className="text-slate-500 text-xs mt-1">
                    Drag to reorder for merge sequence
                  </p>
                )}
              </div>
              {!isUploading && (
                <button
                  onClick={handleClearAll}
                  className="text-slate-400 hover:text-white text-sm transition-colors"
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Submit Button */}
            <div className="flex gap-3 mt-4">
              <button
                onClick={handleSubmit}
                disabled={isUploading}
                className={cn(
                  'flex-1 py-3 rounded-xl font-medium transition-all',
                  'bg-gradient-to-r from-violet-600 to-cyan-600',
                  'hover:from-violet-500 hover:to-cyan-500',
                  'disabled:opacity-50 disabled:cursor-not-allowed',
                  'flex items-center justify-center gap-2'
                )}
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="w-5 h-5" />
                    {selectedFiles.length > 1 ? 'Start Project & Merge' : 'Start Project'}
                  </>
                )}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
