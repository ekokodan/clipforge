"""ClipForge API Blueprints"""

from app.api.health import health_bp
from app.api.projects import projects_bp
from app.api.transcription import transcription_bp
from app.api.clips import clips_bp
from app.api.ai import ai_bp

__all__ = ['health_bp', 'projects_bp', 'transcription_bp', 'clips_bp', 'ai_bp']
