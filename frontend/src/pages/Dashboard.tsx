import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Sparkles,
  Film,
  Scissors,
  ArrowRight
} from 'lucide-react'
import { UploadZone } from '@/components/UploadZone'
import { ProjectCard } from '@/components/ProjectCard'
import { useProjects, useCreateProject } from '@/hooks/useApi'

export function Dashboard() {
  const navigate = useNavigate()
  const { data: projects } = useProjects()
  const createProject = useCreateProject()
  const [uploadProgress, setUploadProgress] = useState<string>('')

  const recentProjects = projects?.slice(0, 3) || []

  const handleUpload = async (files: File[], name: string) => {
    if (files.length === 0) return

    try {
      // Upload first file to create the project
      setUploadProgress(`Uploading 1/${files.length}...`)
      const formData = new FormData()
      formData.append('video', files[0])
      formData.append('name', name)

      const project = await createProject.mutateAsync(formData)

      // Upload additional files to the created project
      // Use direct backend URL to bypass Vite proxy size limits
      for (let i = 1; i < files.length; i++) {
        setUploadProgress(`Uploading ${i + 1}/${files.length}...`)
        const additionalFormData = new FormData()
        additionalFormData.append('video', files[i])

        await fetch(`http://localhost:5051/api/projects/${project.id}/videos`, {
          method: 'POST',
          body: additionalFormData,
        })
      }

      setUploadProgress('')
      navigate(`/editor/${project.id}`)
    } catch (error) {
      console.error('Upload failed:', error)
      setUploadProgress('')
    }
  }
  
  return (
    <div className="h-full overflow-auto">
      <div className="max-w-6xl mx-auto p-8">
        {/* Hero */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-violet-500/10 border border-violet-500/20 text-violet-400 text-sm mb-6">
            <Sparkles className="w-4 h-4" />
            AI-Powered Video Editing
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Edit videos with <span className="gradient-text">Claude</span>
          </h1>
          <p className="text-slate-400 text-lg max-w-2xl mx-auto">
            Upload your video, get AI-powered suggestions for the best cuts, 
            and export polished clips in minutes.
          </p>
        </motion.div>
        
        {/* Upload Zone */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="max-w-xl mx-auto mb-16"
        >
          <UploadZone 
            onUpload={handleUpload}
            isUploading={createProject.isPending}
          />
        </motion.div>
        
        {/* Features */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid md:grid-cols-3 gap-6 mb-16"
        >
          {[
            {
              icon: Film,
              title: 'Auto Transcription',
              description: 'Word-level timestamps powered by Whisper'
            },
            {
              icon: Sparkles,
              title: 'AI Suggestions',
              description: 'Claude identifies highlights and optimal cuts'
            },
            {
              icon: Scissors,
              title: 'Quick Export',
              description: 'Generate clips with a single click'
            }
          ].map((feature, i) => (
            <div
              key={i}
              className="p-6 rounded-2xl border border-slate-800 bg-slate-800/20 hover:bg-slate-800/40 transition-colors"
            >
              <div className="w-12 h-12 rounded-xl bg-violet-500/10 flex items-center justify-center mb-4">
                <feature.icon className="w-6 h-6 text-violet-400" />
              </div>
              <h3 className="font-semibold text-white mb-2">{feature.title}</h3>
              <p className="text-slate-400 text-sm">{feature.description}</p>
            </div>
          ))}
        </motion.div>
        
        {/* Recent Projects */}
        {recentProjects.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold text-white">Recent Projects</h2>
              <button
                onClick={() => navigate('/projects')}
                className="flex items-center gap-2 text-violet-400 hover:text-violet-300 transition-colors"
              >
                View all
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            
            <div className="grid md:grid-cols-3 gap-6">
              {recentProjects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  )
}
