import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { 
  X, 
  Download, 
  Settings2,
  FileVideo,
  FileAudio,
  Subtitles,
  Loader2
} from 'lucide-react'
import { cn } from '@/utils/cn'

interface ExportSettingsProps {
  isOpen: boolean
  onClose: () => void
  onExport: (settings: ExportOptions) => void
  isExporting?: boolean
  clipCount?: number
}

export interface ExportOptions {
  format: 'mp4' | 'webm' | 'mov'
  quality: 'high' | 'medium' | 'low'
  resolution: 'original' | '1080p' | '720p' | '480p'
  includeAudio: boolean
  includeCaptions: boolean
  captionStyle: 'burn' | 'srt' | 'vtt'
  exportAll: boolean
}

const FORMATS = [
  { value: 'mp4', label: 'MP4', desc: 'Best compatibility' },
  { value: 'webm', label: 'WebM', desc: 'Web optimized' },
  { value: 'mov', label: 'MOV', desc: 'Apple/Final Cut' },
] as const

const QUALITIES = [
  { value: 'high', label: 'High', desc: 'CRF 18, slower' },
  { value: 'medium', label: 'Medium', desc: 'CRF 23, balanced' },
  { value: 'low', label: 'Low', desc: 'CRF 28, faster' },
] as const

const RESOLUTIONS = [
  { value: 'original', label: 'Original' },
  { value: '1080p', label: '1080p (1920×1080)' },
  { value: '720p', label: '720p (1280×720)' },
  { value: '480p', label: '480p (854×480)' },
] as const

export function ExportSettings({
  isOpen,
  onClose,
  onExport,
  isExporting = false,
  clipCount = 0,
}: ExportSettingsProps) {
  const [settings, setSettings] = useState<ExportOptions>({
    format: 'mp4',
    quality: 'high',
    resolution: 'original',
    includeAudio: true,
    includeCaptions: false,
    captionStyle: 'burn',
    exportAll: true,
  })

  const handleExport = () => {
    onExport(settings)
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="bg-slate-900 border border-slate-700 rounded-2xl p-6 max-w-lg w-full mx-4 max-h-[90vh] overflow-auto"
          >
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-violet-500/20 flex items-center justify-center">
                  <Settings2 className="w-5 h-5 text-violet-400" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-white">Export Settings</h2>
                  <p className="text-sm text-slate-400">
                    {clipCount} clip{clipCount !== 1 ? 's' : ''} to export
                  </p>
                </div>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Format */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-300 mb-3">
                <FileVideo className="w-4 h-4 inline mr-2" />
                Format
              </label>
              <div className="grid grid-cols-3 gap-2">
                {FORMATS.map((format) => (
                  <button
                    key={format.value}
                    onClick={() => setSettings({ ...settings, format: format.value })}
                    className={cn(
                      'p-3 rounded-lg border text-left transition-all',
                      settings.format === format.value
                        ? 'border-violet-500 bg-violet-500/10'
                        : 'border-slate-700 hover:border-slate-600'
                    )}
                  >
                    <div className="font-medium text-white">{format.label}</div>
                    <div className="text-xs text-slate-500">{format.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Quality */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-300 mb-3">
                Quality
              </label>
              <div className="grid grid-cols-3 gap-2">
                {QUALITIES.map((quality) => (
                  <button
                    key={quality.value}
                    onClick={() => setSettings({ ...settings, quality: quality.value })}
                    className={cn(
                      'p-3 rounded-lg border text-left transition-all',
                      settings.quality === quality.value
                        ? 'border-violet-500 bg-violet-500/10'
                        : 'border-slate-700 hover:border-slate-600'
                    )}
                  >
                    <div className="font-medium text-white">{quality.label}</div>
                    <div className="text-xs text-slate-500">{quality.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Resolution */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-slate-300 mb-3">
                Resolution
              </label>
              <select
                value={settings.resolution}
                onChange={(e) => setSettings({ ...settings, resolution: e.target.value as ExportOptions['resolution'] })}
                className="w-full px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-violet-500"
              >
                {RESOLUTIONS.map((res) => (
                  <option key={res.value} value={res.value}>
                    {res.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Audio */}
            <div className="mb-6">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.includeAudio}
                  onChange={(e) => setSettings({ ...settings, includeAudio: e.target.checked })}
                  className="w-5 h-5 rounded bg-slate-800 border-slate-600 text-violet-500 focus:ring-violet-500"
                />
                <div className="flex items-center gap-2">
                  <FileAudio className="w-4 h-4 text-slate-400" />
                  <span className="text-white">Include audio</span>
                </div>
              </label>
            </div>

            {/* Captions */}
            <div className="mb-6 space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.includeCaptions}
                  onChange={(e) => setSettings({ ...settings, includeCaptions: e.target.checked })}
                  className="w-5 h-5 rounded bg-slate-800 border-slate-600 text-violet-500 focus:ring-violet-500"
                />
                <div className="flex items-center gap-2">
                  <Subtitles className="w-4 h-4 text-slate-400" />
                  <span className="text-white">Include captions</span>
                </div>
              </label>

              {settings.includeCaptions && (
                <div className="ml-8 grid grid-cols-3 gap-2">
                  {[
                    { value: 'burn', label: 'Burn in' },
                    { value: 'srt', label: 'SRT file' },
                    { value: 'vtt', label: 'VTT file' },
                  ].map((style) => (
                    <button
                      key={style.value}
                      onClick={() => setSettings({ ...settings, captionStyle: style.value as ExportOptions['captionStyle'] })}
                      className={cn(
                        'px-3 py-2 rounded-lg border text-sm transition-all',
                        settings.captionStyle === style.value
                          ? 'border-violet-500 bg-violet-500/10 text-white'
                          : 'border-slate-700 text-slate-400 hover:border-slate-600'
                      )}
                    >
                      {style.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Export Button */}
            <button
              onClick={handleExport}
              disabled={isExporting || clipCount === 0}
              className={cn(
                'w-full py-3 rounded-xl font-medium transition-all',
                'bg-gradient-to-r from-violet-600 to-cyan-600',
                'hover:from-violet-500 hover:to-cyan-500',
                'disabled:opacity-50 disabled:cursor-not-allowed',
                'flex items-center justify-center gap-2'
              )}
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="w-5 h-5" />
                  Export {clipCount} Clip{clipCount !== 1 ? 's' : ''}
                </>
              )}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
