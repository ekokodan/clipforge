"""Transcription API - Whisper integration"""

from flask import Blueprint, request, jsonify
from app import db
from app.models import Project, Transcript, TranscriptWord
from app.services.whisper_service import transcribe_video
import time

transcription_bp = Blueprint('transcription', __name__)


@transcription_bp.route('/<project_id>/transcribe', methods=['POST'])
def start_transcription(project_id):
    """Start transcription for a project"""
    project = Project.query.get_or_404(project_id)
    
    if project.transcript:
        return jsonify({'error': 'Project already has a transcript', 'transcript': project.transcript.to_dict()}), 400
    
    # Update status
    project.status = 'transcribing'
    db.session.commit()
    
    try:
        start_time = time.time()
        result = transcribe_video(project.file_path)
        processing_time = time.time() - start_time
        
        # Create transcript
        transcript = Transcript(
            project_id=project.id,
            full_text=result['text'],
            language=result.get('language', 'en'),
            processing_time=processing_time
        )
        db.session.add(transcript)
        db.session.flush()  # Get transcript ID
        
        # Add words
        for i, word_data in enumerate(result.get('words', [])):
            word = TranscriptWord(
                transcript_id=transcript.id,
                word=word_data['word'],
                start_time=word_data['start'],
                end_time=word_data['end'],
                confidence=word_data.get('confidence'),
                segment_index=word_data.get('segment_index', i // 20)  # Group ~20 words per segment
            )
            db.session.add(word)
        
        project.status = 'ready'
        db.session.commit()
        
        return jsonify(transcript.to_dict()), 201
        
    except Exception as e:
        project.status = 'error'
        project.error_message = str(e)
        db.session.commit()
        return jsonify({'error': str(e)}), 500


@transcription_bp.route('/<project_id>/transcript', methods=['GET'])
def get_transcript(project_id):
    """Get transcript for a project"""
    project = Project.query.get_or_404(project_id)
    
    if not project.transcript:
        return jsonify({'error': 'No transcript available'}), 404
    
    include_words = request.args.get('words', 'true').lower() == 'true'
    return jsonify(project.transcript.to_dict(include_words=include_words))


@transcription_bp.route('/<project_id>/transcript/segments', methods=['GET'])
def get_transcript_segments(project_id):
    """Get transcript organized by segments"""
    project = Project.query.get_or_404(project_id)
    
    if not project.transcript:
        return jsonify({'error': 'No transcript available'}), 404
    
    # Group words by segment
    segments = {}
    for word in project.transcript.words:
        seg_idx = word.segment_index or 0
        if seg_idx not in segments:
            segments[seg_idx] = {
                'index': seg_idx,
                'words': [],
                'startTime': word.start_time,
                'endTime': word.end_time,
                'text': ''
            }
        segments[seg_idx]['words'].append(word.to_dict())
        segments[seg_idx]['endTime'] = max(segments[seg_idx]['endTime'], word.end_time)
    
    # Build segment text
    for seg in segments.values():
        seg['text'] = ' '.join(w['word'] for w in seg['words'])
    
    return jsonify(sorted(segments.values(), key=lambda x: x['index']))
