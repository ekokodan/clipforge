"""Clip Model - Extracted video segments"""

from app import db
from datetime import datetime
import uuid


class Clip(db.Model):
    __tablename__ = 'clips'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = db.Column(db.String(36), db.ForeignKey('projects.id'), nullable=False)
    
    name = db.Column(db.String(255), nullable=False)
    description = db.Column(db.Text, nullable=True)
    
    # Time range
    start_time = db.Column(db.Float, nullable=False)  # seconds
    end_time = db.Column(db.Float, nullable=False)  # seconds
    
    # Output file (after export)
    output_filename = db.Column(db.String(255), nullable=True)
    output_path = db.Column(db.String(512), nullable=True)
    
    # Metadata
    is_ai_suggested = db.Column(db.Boolean, default=False)
    suggestion_id = db.Column(db.String(36), db.ForeignKey('suggestions.id'), nullable=True)
    clip_type = db.Column(db.String(50), default='manual')  # manual, highlight, hook, outro, filler
    
    # Status
    status = db.Column(db.String(50), default='defined')  # defined, exporting, exported, error
    
    # Timestamps
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    exported_at = db.Column(db.DateTime, nullable=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'projectId': self.project_id,
            'name': self.name,
            'description': self.description,
            'startTime': self.start_time,
            'endTime': self.end_time,
            'duration': self.end_time - self.start_time,
            'outputFilename': self.output_filename,
            'isAiSuggested': self.is_ai_suggested,
            'suggestionId': self.suggestion_id,
            'clipType': self.clip_type,
            'status': self.status,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'exportedAt': self.exported_at.isoformat() if self.exported_at else None,
        }
