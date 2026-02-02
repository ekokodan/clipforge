"""Projects API - Video project management"""

from flask import Blueprint, request, jsonify, current_app, send_file
from werkzeug.utils import secure_filename
from app import db
from app.models import Project, Video
import os
import uuid
import subprocess
import json

projects_bp = Blueprint('projects', __name__)

ALLOWED_EXTENSIONS = {'mp4', 'mov', 'avi', 'mkv', 'webm', 'm4v'}


def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


def get_video_metadata(filepath):
    """Extract video metadata using ffprobe"""
    try:
        cmd = [
            'ffprobe', '-v', 'quiet', '-print_format', 'json',
            '-show_format', '-show_streams', filepath
        ]
        result = subprocess.run(cmd, capture_output=True, text=True)
        data = json.loads(result.stdout)
        
        video_stream = next((s for s in data.get('streams', []) if s['codec_type'] == 'video'), None)
        format_info = data.get('format', {})
        
        return {
            'duration': float(format_info.get('duration', 0)),
            'width': int(video_stream.get('width', 0)) if video_stream else None,
            'height': int(video_stream.get('height', 0)) if video_stream else None,
            'fps': eval(video_stream.get('r_frame_rate', '0/1')) if video_stream else None,
        }
    except Exception as e:
        print(f"Error getting video metadata: {e}")
        return {}


@projects_bp.route('', methods=['GET'])
def list_projects():
    """List all projects"""
    projects = Project.query.order_by(Project.created_at.desc()).all()
    return jsonify([p.to_dict() for p in projects])


@projects_bp.route('', methods=['POST'])
def create_project():
    """Create a new project with video upload"""
    if 'video' not in request.files:
        return jsonify({'error': 'No video file provided'}), 400
    
    file = request.files['video']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400
    
    if not allowed_file(file.filename):
        return jsonify({'error': f'Invalid file type. Allowed: {", ".join(ALLOWED_EXTENSIONS)}'}), 400
    
    # Generate unique filename
    original_filename = secure_filename(file.filename)
    ext = original_filename.rsplit('.', 1)[1].lower()
    stored_filename = f"{uuid.uuid4()}.{ext}"
    file_path = os.path.join(current_app.config['UPLOAD_FOLDER'], stored_filename)
    
    # Save file
    file.save(file_path)

    # Check codec and transcode HEVC to H.264 for browser compatibility
    from app.services.ffmpeg_service import get_video_codec, transcode_to_h264
    codec = get_video_codec(file_path)
    if codec in ('hevc', 'h265'):
        print(f"Detected HEVC codec, transcoding to H.264...")
        transcoded_path = file_path.rsplit('.', 1)[0] + '_h264.mp4'
        transcode_to_h264(file_path, transcoded_path)
        # Remove original HEVC file
        os.remove(file_path)
        # Update to use transcoded version
        file_path = transcoded_path
        stored_filename = os.path.basename(file_path)
        print(f"Transcoding complete: {stored_filename}")

    file_size = os.path.getsize(file_path)

    # Get video metadata
    metadata = get_video_metadata(file_path)

    # Create project
    name = request.form.get('name', original_filename.rsplit('.', 1)[0])
    description = request.form.get('description', '')

    project = Project(
        name=name,
        description=description,
        original_filename=original_filename,
        stored_filename=stored_filename,
        file_path=file_path,
        file_size=file_size,
        duration=metadata.get('duration'),
        width=metadata.get('width'),
        height=metadata.get('height'),
        fps=metadata.get('fps'),
        status='uploaded'
    )

    db.session.add(project)
    db.session.flush()  # Get project ID

    # Also create a Video record
    video = Video(
        project_id=project.id,
        original_filename=original_filename,
        stored_filename=stored_filename,
        file_path=file_path,
        file_size=file_size,
        duration=metadata.get('duration'),
        width=metadata.get('width'),
        height=metadata.get('height'),
        fps=metadata.get('fps'),
        order=0
    )
    db.session.add(video)
    db.session.commit()

    return jsonify(project.to_dict()), 201


@projects_bp.route('/<project_id>', methods=['GET'])
def get_project(project_id):
    """Get a single project"""
    project = Project.query.get_or_404(project_id)
    result = project.to_dict()
    
    # Include transcript if exists
    if project.transcript:
        result['transcript'] = project.transcript.to_dict()
    
    # Include clips
    result['clips'] = [c.to_dict() for c in project.clips]
    
    # Include suggestions
    result['suggestions'] = [s.to_dict() for s in project.suggestions]
    
    return jsonify(result)


@projects_bp.route('/<project_id>', methods=['PUT'])
def update_project(project_id):
    """Update project metadata"""
    project = Project.query.get_or_404(project_id)
    data = request.json
    
    if 'name' in data:
        project.name = data['name']
    if 'description' in data:
        project.description = data['description']
    
    db.session.commit()
    return jsonify(project.to_dict())


@projects_bp.route('/<project_id>', methods=['DELETE'])
def delete_project(project_id):
    """Delete a project and its files"""
    project = Project.query.get_or_404(project_id)

    # Delete all video files
    for video in project.videos:
        if os.path.exists(video.file_path):
            os.remove(video.file_path)

    # Delete main project video file (if different from videos)
    if project.file_path and os.path.exists(project.file_path):
        os.remove(project.file_path)

    # Delete output files
    for clip in project.clips:
        if clip.output_path and os.path.exists(clip.output_path):
            os.remove(clip.output_path)

    db.session.delete(project)
    db.session.commit()

    return jsonify({'message': 'Project deleted'})


@projects_bp.route('/<project_id>/video', methods=['GET'])
def serve_video(project_id):
    """Serve the project video file"""
    project = Project.query.get_or_404(project_id)

    # For merged projects, serve the merged file
    if project.status == 'merged':
        return send_file(project.file_path, mimetype='video/mp4')

    # For multi-video projects, serve the first video in order
    if project.videos:
        first_video = min(project.videos, key=lambda v: v.order)
        return send_file(first_video.file_path, mimetype='video/mp4')

    # Fallback to project.file_path
    return send_file(project.file_path, mimetype='video/mp4')


@projects_bp.route('/<project_id>/videos', methods=['POST'])
def add_video(project_id):
    """Add a video to an existing project"""
    project = Project.query.get_or_404(project_id)

    if 'video' not in request.files:
        return jsonify({'error': 'No video file provided'}), 400

    file = request.files['video']
    if file.filename == '':
        return jsonify({'error': 'No file selected'}), 400

    if not allowed_file(file.filename):
        return jsonify({'error': f'Invalid file type. Allowed: {", ".join(ALLOWED_EXTENSIONS)}'}), 400

    # Generate unique filename
    original_filename = secure_filename(file.filename)
    ext = original_filename.rsplit('.', 1)[1].lower()
    stored_filename = f"{uuid.uuid4()}.{ext}"
    file_path = os.path.join(current_app.config['UPLOAD_FOLDER'], stored_filename)

    # Save file
    file.save(file_path)

    # Check codec and transcode HEVC to H.264 for browser compatibility
    from app.services.ffmpeg_service import get_video_codec, transcode_to_h264
    codec = get_video_codec(file_path)
    if codec in ('hevc', 'h265'):
        print(f"Detected HEVC codec, transcoding to H.264...")
        transcoded_path = file_path.rsplit('.', 1)[0] + '_h264.mp4'
        transcode_to_h264(file_path, transcoded_path)
        # Remove original HEVC file
        os.remove(file_path)
        # Update to use transcoded version
        file_path = transcoded_path
        stored_filename = os.path.basename(file_path)
        print(f"Transcoding complete: {stored_filename}")

    file_size = os.path.getsize(file_path)

    # Get video metadata
    metadata = get_video_metadata(file_path)

    # Get next order number
    max_order = db.session.query(db.func.max(Video.order)).filter_by(project_id=project_id).scalar() or -1

    # Create video record
    video = Video(
        project_id=project_id,
        original_filename=original_filename,
        stored_filename=stored_filename,
        file_path=file_path,
        file_size=file_size,
        duration=metadata.get('duration'),
        width=metadata.get('width'),
        height=metadata.get('height'),
        fps=metadata.get('fps'),
        order=max_order + 1
    )

    db.session.add(video)

    # Update project total duration
    project.duration = sum(v.duration or 0 for v in project.videos) + (video.duration or 0)
    db.session.commit()

    return jsonify(video.to_dict()), 201


@projects_bp.route('/<project_id>/videos/reorder', methods=['PUT'])
def reorder_videos(project_id):
    """Reorder videos in a project"""
    project = Project.query.get_or_404(project_id)
    data = request.json

    if 'videoIds' not in data:
        return jsonify({'error': 'videoIds array required'}), 400

    video_ids = data['videoIds']

    # Update order for each video
    for order, video_id in enumerate(video_ids):
        video = Video.query.filter_by(id=video_id, project_id=project_id).first()
        if video:
            video.order = order

    db.session.commit()

    return jsonify({'message': 'Videos reordered', 'videos': [v.to_dict() for v in project.videos]})


@projects_bp.route('/<project_id>/videos/<video_id>', methods=['DELETE'])
def delete_video(project_id, video_id):
    """Delete a specific video from a project"""
    video = Video.query.filter_by(id=video_id, project_id=project_id).first_or_404()

    # Delete video file
    if os.path.exists(video.file_path):
        os.remove(video.file_path)

    db.session.delete(video)

    # Update project duration
    project = Project.query.get(project_id)
    remaining_videos = Video.query.filter_by(project_id=project_id).filter(Video.id != video_id).all()
    project.duration = sum(v.duration or 0 for v in remaining_videos)

    db.session.commit()

    return jsonify({'message': 'Video deleted'})


@projects_bp.route('/<project_id>/videos/<video_id>', methods=['GET'])
def serve_individual_video(project_id, video_id):
    """Serve a specific video file"""
    video = Video.query.filter_by(id=video_id, project_id=project_id).first_or_404()
    return send_file(video.file_path, mimetype='video/mp4')


@projects_bp.route('/<project_id>/merge', methods=['POST'])
def merge_videos(project_id):
    """Merge all videos in order into a single video"""
    project = Project.query.get_or_404(project_id)

    if len(project.videos) < 2:
        return jsonify({'error': 'Need at least 2 videos to merge'}), 400

    try:
        # Create file list for ffmpeg concat
        concat_list_path = os.path.join(current_app.config['UPLOAD_FOLDER'], f'{project_id}_concat.txt')
        with open(concat_list_path, 'w') as f:
            for video in sorted(project.videos, key=lambda v: v.order):
                # Escape single quotes in file path
                escaped_path = video.file_path.replace("'", "'\\''")
                f.write(f"file '{escaped_path}'\n")

        # Output file
        output_filename = f"{uuid.uuid4()}_merged.mp4"
        output_path = os.path.join(current_app.config['UPLOAD_FOLDER'], output_filename)

        # Run ffmpeg concat
        cmd = [
            'ffmpeg', '-y', '-f', 'concat', '-safe', '0',
            '-i', concat_list_path,
            '-c', 'copy',
            output_path
        ]
        result = subprocess.run(cmd, capture_output=True, text=True)

        # Clean up concat list
        os.remove(concat_list_path)

        if result.returncode != 0:
            return jsonify({'error': 'Merge failed', 'details': result.stderr}), 500

        # Get merged video metadata
        metadata = get_video_metadata(output_path)

        # Update project with merged video info
        project.stored_filename = output_filename
        project.file_path = output_path
        project.file_size = os.path.getsize(output_path)
        project.duration = metadata.get('duration')
        project.width = metadata.get('width')
        project.height = metadata.get('height')
        project.fps = metadata.get('fps')
        project.status = 'merged'

        db.session.commit()

        return jsonify({
            'message': 'Videos merged successfully',
            'project': project.to_dict(),
            'outputPath': output_path
        })

    except Exception as e:
        return jsonify({'error': str(e)}), 500
