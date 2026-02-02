"""Media API - Thumbnails, waveforms, and media utilities"""

from flask import Blueprint, request, jsonify, current_app, send_file
from app.models import Project
from app.services.thumbnail_service import (
    generate_thumbnails,
    generate_sprite_sheet,
    get_thumbnail_at_time,
    generate_waveform_data
)
import os

media_bp = Blueprint('media', __name__)


@media_bp.route('/<project_id>/thumbnails', methods=['POST'])
def create_thumbnails(project_id):
    """Generate thumbnails for a project"""
    project = Project.query.get_or_404(project_id)
    
    data = request.json or {}
    interval = data.get('interval', 5.0)
    width = data.get('width', 160)
    height = data.get('height', 90)
    
    # Create output directory
    thumb_dir = os.path.join(current_app.config['OUTPUT_FOLDER'], 'thumbnails', project_id)
    
    try:
        thumbnails = generate_thumbnails(
            project.file_path,
            thumb_dir,
            interval=interval,
            width=width,
            height=height
        )
        
        return jsonify({
            'count': len(thumbnails),
            'interval': interval,
            'thumbnails': thumbnails
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@media_bp.route('/<project_id>/sprite-sheet', methods=['POST'])
def create_sprite_sheet(project_id):
    """Generate sprite sheet for efficient thumbnail loading"""
    project = Project.query.get_or_404(project_id)
    
    data = request.json or {}
    interval = data.get('interval', 5.0)
    columns = data.get('columns', 10)
    
    output_path = os.path.join(
        current_app.config['OUTPUT_FOLDER'],
        'sprites',
        f'{project_id}_sprite.jpg'
    )
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    
    try:
        sprite_info = generate_sprite_sheet(
            project.file_path,
            output_path,
            interval=interval,
            columns=columns
        )
        
        return jsonify(sprite_info)
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@media_bp.route('/<project_id>/sprite-sheet', methods=['GET'])
def get_sprite_sheet(project_id):
    """Get the sprite sheet image"""
    project = Project.query.get_or_404(project_id)
    
    sprite_path = os.path.join(
        current_app.config['OUTPUT_FOLDER'],
        'sprites',
        f'{project_id}_sprite.jpg'
    )
    
    if not os.path.exists(sprite_path):
        return jsonify({'error': 'Sprite sheet not generated yet'}), 404
    
    return send_file(sprite_path, mimetype='image/jpeg')


@media_bp.route('/<project_id>/thumbnail-at', methods=['GET'])
def get_thumbnail_at(project_id):
    """Get thumbnail at specific time (for hover preview)"""
    project = Project.query.get_or_404(project_id)
    
    time = request.args.get('time', 0, type=float)
    width = request.args.get('width', 320, type=int)
    height = request.args.get('height', 180, type=int)
    
    try:
        base64_image = get_thumbnail_at_time(
            project.file_path,
            time,
            width=width,
            height=height
        )
        
        if not base64_image:
            return jsonify({'error': 'Failed to generate thumbnail'}), 500
        
        return jsonify({
            'time': time,
            'width': width,
            'height': height,
            'image': f'data:image/jpeg;base64,{base64_image}'
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@media_bp.route('/<project_id>/waveform', methods=['GET'])
def get_waveform(project_id):
    """Get audio waveform data for visualization"""
    project = Project.query.get_or_404(project_id)
    
    samples = request.args.get('samples', 1000, type=int)
    samples = min(max(samples, 100), 5000)  # Clamp to reasonable range
    
    try:
        waveform = generate_waveform_data(project.file_path, samples=samples)
        
        return jsonify({
            'samples': len(waveform),
            'duration': project.duration,
            'waveform': waveform
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@media_bp.route('/<project_id>/video-info', methods=['GET'])
def get_video_info(project_id):
    """Get detailed video information"""
    import subprocess
    import json
    
    project = Project.query.get_or_404(project_id)
    
    cmd = [
        'ffprobe', '-v', 'quiet',
        '-print_format', 'json',
        '-show_format', '-show_streams',
        project.file_path
    ]
    
    result = subprocess.run(cmd, capture_output=True, text=True)
    
    if result.returncode != 0:
        return jsonify({'error': 'Failed to get video info'}), 500
    
    try:
        data = json.loads(result.stdout)
        
        video_stream = next(
            (s for s in data.get('streams', []) if s['codec_type'] == 'video'),
            None
        )
        audio_stream = next(
            (s for s in data.get('streams', []) if s['codec_type'] == 'audio'),
            None
        )
        format_info = data.get('format', {})
        
        return jsonify({
            'duration': float(format_info.get('duration', 0)),
            'size': int(format_info.get('size', 0)),
            'bitrate': int(format_info.get('bit_rate', 0)),
            'format': format_info.get('format_name'),
            'video': {
                'codec': video_stream.get('codec_name') if video_stream else None,
                'width': video_stream.get('width') if video_stream else None,
                'height': video_stream.get('height') if video_stream else None,
                'fps': eval(video_stream.get('r_frame_rate', '0/1')) if video_stream else None,
                'bitrate': int(video_stream.get('bit_rate', 0)) if video_stream else None,
            } if video_stream else None,
            'audio': {
                'codec': audio_stream.get('codec_name') if audio_stream else None,
                'sampleRate': int(audio_stream.get('sample_rate', 0)) if audio_stream else None,
                'channels': audio_stream.get('channels') if audio_stream else None,
                'bitrate': int(audio_stream.get('bit_rate', 0)) if audio_stream else None,
            } if audio_stream else None,
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500
