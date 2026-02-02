import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { 
  Plus, 
  Search,
  Loader2,
  FolderOpen
} from 'lucide-react'
import { UploadZone } from '@/components/UploadZone'
import { ProjectCard } from '@/components/ProjectCard'
import { useProjects, useCreateProject, useDeleteProject } from '@/hooks/useApi'
import { cn } from '@/utils/cn'

export function Projects() {
  const navigate = useNavigate()
  const { data: projects, isLoading } = useProjects()
  const createProject = useCreateProject()
  const deleteProject = useDeleteProject()
  
  const [showUpload, setShowUpload] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  
  const filteredProjects = projects?.filter(p => 
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  ) || []
  
  const handleUpload = async (file: File, name: string) => {
    const formData = new FormData()
    formData.append('video', file)
    formData.append('name', name)
    
    try {
      const project = await createProject.mutateAsync(formData)
      setShowUpload(false)
      navigate(`/editor/${project.id}`)
    } catch (error) {
      console.error('Upload failed:', error)
    }
  }
  
  const handleDelete = async (projectId: string) => {
    if (confirm('Delete this project? This cannot be undone.')) {
      await deleteProject.mutateAsync(projectId)
    }
  }
  
  return (
    <div className="h-full overflow-auto">
      <div className="max-w-6xl mx-auto p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Projects</h1>
            <p className="text-slate-400">
              {projects?.length || 0} project{(projects?.length || 0) !== 1 ? 's' : ''}
            </p>
          </div>
          
          <button
            onClick={() => setShowUpload(!showUpload)}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-xl font-medium transition-all',
              showUpload
                ? 'bg-slate-700 text-white'
                : 'bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-500 hover:to-cyan-500'
            )}
          >
            <Plus className="w-5 h-5" />
            New Project
          </button>
        </div>
        
        {/* Upload Zone (collapsible) */}
        {showUpload && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-8"
          >
            <UploadZone 
              onUpload={handleUpload}
              isUploading={createProject.isPending}
            />
          </motion.div>
        )}
        
        {/* Search */}
        <div className="relative mb-6">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search projects..."
            className={cn(
              'w-full pl-12 pr-4 py-3 rounded-xl',
              'bg-slate-800/50 border border-slate-700',
              'text-white placeholder:text-slate-500',
              'focus:outline-none focus:border-violet-500',
              'transition-colors'
            )}
          />
        </div>
        
        {/* Projects Grid */}
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-violet-400 animate-spin" />
          </div>
        ) : filteredProjects.length === 0 ? (
          <div className="text-center py-20">
            <FolderOpen className="w-16 h-16 text-slate-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-white mb-2">
              {searchQuery ? 'No projects found' : 'No projects yet'}
            </h3>
            <p className="text-slate-400">
              {searchQuery 
                ? 'Try a different search term'
                : 'Upload a video to get started'
              }
            </p>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProjects.map((project) => (
              <ProjectCard 
                key={project.id} 
                project={project}
                onDelete={() => handleDelete(project.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
