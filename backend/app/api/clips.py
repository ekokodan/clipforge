"""Clips API - Clip management and export"""

from flask import Blueprint, request, jsonify, current_app, send_file
from app import db
from app.models import Project, Clip
from app.services.ffmpeg_service import export_clip
from datetime import datetime
import os

clips_bp = Blueprint('clips', __name__)


@clips_bp.route('/<project_id>/clips', methods=['GET'])
def list_clips(project_id):
    """List all clips for a project"""
    project = Project.query.get_or_404(project_id)
    return jsonify([c.to_dict() for c in project.clips])


@clips_bp.route('/<project_id>/clips', methods=['POST'])
def create_clip(project_id):
    """Create a new clip definition"""
    project = Project.query.get_or_404(project_id)
    data = request.json
    
    if not data.get('startTime') or not data.get('endTime'):
        return jsonify({'error': 'startTime and endTime are required'}), 400
    
    start_time = float(data['startTime'])
    end_time = float(data['endTime'])
    
    if start_time >= end_time:
        return jsonify({'error': 'startTime must be less than endTime'}), 400
    
    if project.duration and end_time > project.duration:
        return jsonify({'error': 'endTime exceeds video duration'}), 400
    
    clip = Clip(
        project_id=project.id,
        name=data.get('name', f'Clip {len(project.clips) + 1}'),
        description=data.get('description'),
        start_time=start_time,
        end_time=end_time,
        clip_type=data.get('clipType', 'manual'),
        is_ai_suggested=data.get('isAiSuggested', False),
        suggestion_id=data.get('suggestionId')
    )
    
    db.session.add(clip)
    db.session.commit()
    
    return jsonify(clip.to_dict()), 201


@clips_bp.route('/<project_id>/clips/<clip_id>', methods=['PUT'])
def update_clip(project_id, clip_id):
    """Update a clip"""
    clip = Clip.query.filter_by(id=clip_id, project_id=project_id).first_or_404()
    data = request.json
    
    if 'name' in data:
        clip.name = data['name']
    if 'description' in data:
        clip.description = data['description']
    if 'startTime' in data:
        clip.start_time = float(data['startTime'])
    if 'endTime' in data:
        clip.end_time = float(data['endTime'])
    if 'clipType' in data:
        clip.clip_type = data['clipType']
    
    db.session.commit()
    return jsonify(clip.to_dict())


@clips_bp.route('/<project_id>/clips/<clip_id>', methods=['DELETE'])
def delete_clip(project_id, clip_id):
    """Delete a clip"""
    clip = Clip.query.filter_by(id=clip_id, project_id=project_id).first_or_404()
    
    # Delete output file if exists
    if clip.output_path and os.path.exists(clip.output_path):
        os.remove(clip.output_path)
    
    db.session.delete(clip)
    db.session.commit()
    
    return jsonify({'message': 'Clip deleted'})


@clips_bp.route('/<project_id>/clips/<clip_id>/export', methods=['POST'])
def export_clip_endpoint(project_id, clip_id):
    """Export a clip to a video file"""
    clip = Clip.query.filter_by(id=clip_id, project_id=project_id).first_or_404()
    project = clip.project
    
    clip.status = 'exporting'
    db.session.commit()
    
    try:
        output_filename = f"{clip.id}.mp4"
        output_path = os.path.join(current_app.config['OUTPUT_FOLDER'], output_filename)
        
        export_clip(
            input_path=project.file_path,
            output_path=output_path,
            start_time=clip.start_time,
            end_time=clip.end_time
        )
        
        clip.output_filename = output_filename
        clip.output_path = output_path
        clip.status = 'exported'
        clip.exported_at = datetime.utcnow()
        db.session.commit()
        
        return jsonify(clip.to_dict())
        
    except Exception as e:
        clip.status = 'error'
        db.session.commit()
        return jsonify({'error': str(e)}), 500


@clips_bp.route('/<project_id>/clips/<clip_id>/download', methods=['GET'])
def download_clip(project_id, clip_id):
    """Download an exported clip"""
    clip = Clip.query.filter_by(id=clip_id, project_id=project_id).first_or_404()
    
    if not clip.output_path or not os.path.exists(clip.output_path):
        return jsonify({'error': 'Clip not exported yet'}), 404
    
    return send_file(
        clip.output_path,
        mimetype='video/mp4',
        as_attachment=True,
        download_name=f"{clip.name}.mp4"
    )


@clips_bp.route('/<project_id>/clips/export-all', methods=['POST'])
def export_all_clips(project_id):
    """Export all clips for a project"""
    project = Project.query.get_or_404(project_id)
    
    results = []
    for clip in project.clips:
        if clip.status != 'exported':
            try:
                output_filename = f"{clip.id}.mp4"
                output_path = os.path.join(current_app.config['OUTPUT_FOLDER'], output_filename)
                
                export_clip(
                    input_path=project.file_path,
                    output_path=output_path,
                    start_time=clip.start_time,
                    end_time=clip.end_time
                )
                
                clip.output_filename = output_filename
                clip.output_path = output_path
                clip.status = 'exported'
                clip.exported_at = datetime.utcnow()
                
                results.append({'clipId': clip.id, 'status': 'success'})
            except Exception as e:
                clip.status = 'error'
                results.append({'clipId': clip.id, 'status': 'error', 'error': str(e)})
    
    db.session.commit()
    return jsonify(results)
