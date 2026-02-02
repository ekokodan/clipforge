"""Captions API - Export subtitles in various formats"""

from flask import Blueprint, request, jsonify, Response, current_app
from app import db
from app.models import Project
from app.services.captions_service import (
    generate_srt,
    generate_vtt,
    generate_json_captions,
    burn_captions_into_video
)
import os

captions_bp = Blueprint('captions', __name__)


@captions_bp.route('/<project_id>/captions', methods=['GET'])
def get_captions(project_id):
    """Get captions in JSON format for web player"""
    project = Project.query.get_or_404(project_id)
    
    if not project.transcript:
        return jsonify({'error': 'No transcript available'}), 404
    
    words = [
        {
            'word': w.word,
            'startTime': w.start_time,
            'endTime': w.end_time
        }
        for w in project.transcript.words
    ]
    
    max_chars = request.args.get('maxChars', 42, type=int)
    max_duration = request.args.get('maxDuration', 5.0, type=float)
    
    captions = generate_json_captions(words, max_chars, max_duration)
    
    return jsonify({
        'count': len(captions),
        'captions': captions
    })


@captions_bp.route('/<project_id>/captions/srt', methods=['GET'])
def export_srt(project_id):
    """Export captions as SRT file"""
    project = Project.query.get_or_404(project_id)
    
    if not project.transcript:
        return jsonify({'error': 'No transcript available'}), 404
    
    words = [
        {
            'word': w.word,
            'startTime': w.start_time,
            'endTime': w.end_time
        }
        for w in project.transcript.words
    ]
    
    max_chars = request.args.get('maxChars', 42, type=int)
    max_duration = request.args.get('maxDuration', 5.0, type=float)
    
    srt_content = generate_srt(words, max_chars, max_duration)
    
    filename = f"{project.name.replace(' ', '_')}.srt"
    
    return Response(
        srt_content,
        mimetype='text/plain',
        headers={'Content-Disposition': f'attachment; filename="{filename}"'}
    )


@captions_bp.route('/<project_id>/captions/vtt', methods=['GET'])
def export_vtt(project_id):
    """Export captions as WebVTT file"""
    project = Project.query.get_or_404(project_id)
    
    if not project.transcript:
        return jsonify({'error': 'No transcript available'}), 404
    
    words = [
        {
            'word': w.word,
            'startTime': w.start_time,
            'endTime': w.end_time
        }
        for w in project.transcript.words
    ]
    
    max_chars = request.args.get('maxChars', 42, type=int)
    max_duration = request.args.get('maxDuration', 5.0, type=float)
    
    vtt_content = generate_vtt(words, max_chars, max_duration)
    
    filename = f"{project.name.replace(' ', '_')}.vtt"
    
    return Response(
        vtt_content,
        mimetype='text/vtt',
        headers={'Content-Disposition': f'attachment; filename="{filename}"'}
    )


@captions_bp.route('/<project_id>/captions/burn', methods=['POST'])
def burn_captions(project_id):
    """Burn captions into video"""
    project = Project.query.get_or_404(project_id)
    
    if not project.transcript:
        return jsonify({'error': 'No transcript available'}), 404
    
    data = request.json or {}
    style = data.get('style', {})
    
    words = [
        {
            'word': w.word,
            'startTime': w.start_time,
            'endTime': w.end_time
        }
        for w in project.transcript.words
    ]
    
    output_filename = f"{project.id}_captioned.mp4"
    output_path = os.path.join(current_app.config['OUTPUT_FOLDER'], output_filename)
    
    try:
        burn_captions_into_video(
            project.file_path,
            output_path,
            words,
            style
        )
        
        return jsonify({
            'success': True,
            'outputPath': output_path,
            'downloadUrl': f'/api/projects/{project_id}/captioned-video'
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500
