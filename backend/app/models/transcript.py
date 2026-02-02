"""Transcript Models - Word-level transcription data"""

from app import db
from datetime import datetime
import uuid


class Transcript(db.Model):
    __tablename__ = 'transcripts'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = db.Column(db.String(36), db.ForeignKey('projects.id'), nullable=False, unique=True)
    
    # Full transcript
    full_text = db.Column(db.Text, nullable=False)
    language = db.Column(db.String(10), default='en')
    
    # Processing info
    model_used = db.Column(db.String(50), default='whisper-1')
    processing_time = db.Column(db.Float, nullable=True)  # seconds
    
    # Timestamps
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    # Relationships
    words = db.relationship('TranscriptWord', backref='transcript', cascade='all, delete-orphan', order_by='TranscriptWord.start_time')
    
    def to_dict(self, include_words=True):
        result = {
            'id': self.id,
            'projectId': self.project_id,
            'fullText': self.full_text,
            'language': self.language,
            'modelUsed': self.model_used,
            'processingTime': self.processing_time,
            'createdAt': self.created_at.isoformat() if self.created_at else None,
            'wordCount': len(self.words) if self.words else 0,
        }
        if include_words:
            result['words'] = [w.to_dict() for w in self.words]
        return result


class TranscriptWord(db.Model):
    __tablename__ = 'transcript_words'
    
    id = db.Column(db.String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    transcript_id = db.Column(db.String(36), db.ForeignKey('transcripts.id'), nullable=False)
    
    word = db.Column(db.String(255), nullable=False)
    start_time = db.Column(db.Float, nullable=False)  # seconds
    end_time = db.Column(db.Float, nullable=False)  # seconds
    confidence = db.Column(db.Float, nullable=True)
    
    # Speaker detection (future)
    speaker_id = db.Column(db.String(50), nullable=True)
    
    # Segment grouping
    segment_index = db.Column(db.Integer, nullable=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'word': self.word,
            'startTime': self.start_time,
            'endTime': self.end_time,
            'confidence': self.confidence,
            'speakerId': self.speaker_id,
            'segmentIndex': self.segment_index,
        }
