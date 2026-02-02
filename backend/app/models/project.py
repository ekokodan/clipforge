"""Project Model - Represents a video editing project"""

from app import db
from datetime import datetime
import uuid


class Project(db.Model):
    __tablename__ = 'projects'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text, nullable=True)
    
    # Video file info
    original_filename = db.Column(db.String(255), nullable=False)
    stored_filename = db.Column(db.String(255), nullable=False)
    file_path = db.Column(db.String(512), nullable=False)
    file_size = db.Column(db.BigInteger, nullable=False)  # bytes
    duration = db.Column(db.Float, nullable=True)  # seconds
    width = db.Column(db.Integer, nullable=True)
    height = db.Column(db.Integer, nullable=True)
    fps = db.Column(db.Float, nullable=True)
    
    # Processing status
    status = db.Column(db.String(50), default='uploaded')  # uploaded, transcribing, ready, processing, error
    error_message = db.Column(db.Text, nullable=True)
    
    # Timestamps
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relationships
    videos = db.relationship('Video', backref='project', cascade='all, delete-orphan', order_by='Video.order')
    transcript = db.relationship('Transcript', backref='project', uselist=False, cascade='all, delete-orphan')
    clips = db.relationship('Clip', backref='project', cascade='all, delete-orphan')
    suggestions = db.relationship('Suggestion', backref='project', cascade='all, delete-orphan')
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'description': self.description,
            'originalFilename': self.original_filename,
            'fileSize': self.file_size,
            'duration': self.duration,
            'width': self.width,
            'height': self.height,
            'fps': self.fps,
            'status': self.status,
            'errorMessage': self.error_message,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'updatedAt': self.updated_at.isoformat() if self.updated_at else None,
            'hasTranscript': self.transcript is not None,
            'clipCount': len(self.clips) if self.clips else 0,
            'suggestionCount': len(self.suggestions) if self.suggestions else 0,
            'videos': [v.to_dict() for v in self.videos] if self.videos else [],
            'videoCount': len(self.videos) if self.videos else 0,
        }
