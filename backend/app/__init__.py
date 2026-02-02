"""ClipForge Backend - AI Video Editor API"""

from flask import Flask
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
import os

db = SQLAlchemy()


def create_app():
    app = Flask(__name__)
    
    # Configuration
    app.config['SECRET_KEY'] = os.getenv('SECRET_KEY', 'clipforge-dev-key')
    app.config['SQLALCHEMY_DATABASE_URI'] = os.getenv('DATABASE_URL', 'sqlite:///clipforge.db')
    app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
    app.config['MAX_CONTENT_LENGTH'] = 5 * 1024 * 1024 * 1024  # 5GB max upload
    app.config['UPLOAD_FOLDER'] = os.path.join(os.path.dirname(__file__), '..', 'uploads')
    app.config['OUTPUT_FOLDER'] = os.path.join(os.path.dirname(__file__), '..', 'outputs')
    
    # Ensure folders exist
    os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
    os.makedirs(app.config['OUTPUT_FOLDER'], exist_ok=True)
    
    # Initialize extensions
    db.init_app(app)
    CORS(app, origins=['http://localhost:5174', 'http://localhost:3000'])
    
    # Register blueprints
    from app.api.health import health_bp
    from app.api.projects import projects_bp
    from app.api.transcription import transcription_bp
    from app.api.clips import clips_bp
    from app.api.ai import ai_bp
    from app.api.editing import editing_bp
    from app.api.captions import captions_bp
    from app.api.media import media_bp
    
    app.register_blueprint(health_bp)
    app.register_blueprint(projects_bp, url_prefix='/api/projects')
    app.register_blueprint(transcription_bp, url_prefix='/api/transcription')
    app.register_blueprint(clips_bp, url_prefix='/api/clips')
    app.register_blueprint(ai_bp, url_prefix='/api/ai')
    app.register_blueprint(editing_bp, url_prefix='/api/editing')
    app.register_blueprint(captions_bp, url_prefix='/api/captions')
    app.register_blueprint(media_bp, url_prefix='/api/media')
    
    # Jobs API (only register if Celery is available)
    try:
        from app.api.jobs import jobs_bp
        app.register_blueprint(jobs_bp, url_prefix='/api/jobs')
    except ImportError:
        pass  # Celery not installed, skip jobs API
    
    # Create tables
    with app.app_context():
        db.create_all()
    
    return app
