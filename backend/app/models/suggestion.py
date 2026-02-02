"""Suggestion Model - AI-generated edit suggestions"""

from app import db
from datetime import datetime
import uuid


class Suggestion(db.Model):
    __tablename__ = 'suggestions'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = db.Column(db.String(36), db.ForeignKey('projects.id'), nullable=False)
    
    # Suggestion details
    suggestion_type = db.Column(db.String(50), nullable=False)  # highlight, hook, remove_filler, cut, trim
    title = db.Column(db.String(255), nullable=False)
    reasoning = db.Column(db.Text, nullable=True)  # Why AI suggested this
    
    # Time range
    start_time = db.Column(db.Float, nullable=False)
    end_time = db.Column(db.Float, nullable=False)
    
    # Transcript excerpt
    transcript_excerpt = db.Column(db.Text, nullable=True)
    
    # Confidence and ranking
    confidence = db.Column(db.Float, default=0.8)  # 0-1
    priority = db.Column(db.Integer, default=1)  # Higher = more important
    
    # User action
    status = db.Column(db.String(50), default='pending')  # pending, accepted, rejected, modified
    
    # Timestamps
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    acted_at = db.Column(db.DateTime, nullable=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'projectId': self.project_id,
            'suggestionType': self.suggestion_type,
            'title': self.title,
            'reasoning': self.reasoning,
            'startTime': self.start_time,
            'endTime': self.end_time,
            'duration': self.end_time - self.start_time,
            'transcriptExcerpt': self.transcript_excerpt,
            'confidence': self.confidence,
            'priority': self.priority,
            'status': self.status,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'actedAt': self.acted_at.isoformat() if self.acted_at else None,
        }
