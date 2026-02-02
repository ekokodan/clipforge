"""Jobs API - Background job management"""

from flask import Blueprint, request, jsonify
from app.jobs.tasks import (
    transcribe_video_task,
    export_clip_task,
    generate_thumbnails_task,
    batch_export_clips_task
)
from celery.result import AsyncResult

jobs_bp = Blueprint('jobs', __name__)


@jobs_bp.route('/transcribe/<project_id>', methods=['POST'])
def start_transcription_job(project_id):
    """Start async transcription job"""
    task = transcribe_video_task.delay(project_id)
    return jsonify({
        'jobId': task.id,
        'status': 'started',
        'type': 'transcription'
    })


@jobs_bp.route('/export/<project_id>/<clip_id>', methods=['POST'])
def start_export_job(project_id, clip_id):
    """Start async clip export job"""
    task = export_clip_task.delay(project_id, clip_id)
    return jsonify({
        'jobId': task.id,
        'status': 'started',
        'type': 'export'
    })


@jobs_bp.route('/export-all/<project_id>', methods=['POST'])
def start_batch_export_job(project_id):
    """Start async batch export job"""
    task = batch_export_clips_task.delay(project_id)
    return jsonify({
        'jobId': task.id,
        'status': 'started',
        'type': 'batch_export'
    })


@jobs_bp.route('/thumbnails/<project_id>', methods=['POST'])
def start_thumbnails_job(project_id):
    """Start async thumbnail generation job"""
    data = request.json or {}
    interval = data.get('interval', 5.0)
    
    task = generate_thumbnails_task.delay(project_id, interval)
    return jsonify({
        'jobId': task.id,
        'status': 'started',
        'type': 'thumbnails'
    })


@jobs_bp.route('/status/<job_id>', methods=['GET'])
def get_job_status(job_id):
    """Get job status and progress"""
    result = AsyncResult(job_id)
    
    response = {
        'jobId': job_id,
        'status': result.status,
        'ready': result.ready(),
        'successful': result.successful() if result.ready() else None,
    }
    
    # Add progress info if available
    if result.status == 'PROGRESS':
        response['progress'] = result.info.get('progress', 0)
        response['statusMessage'] = result.info.get('status', '')
        if 'current' in result.info:
            response['current'] = result.info['current']
            response['total'] = result.info['total']
    
    # Add result if complete
    if result.ready():
        if result.successful():
            response['result'] = result.get()
        else:
            response['error'] = str(result.result)
    
    return jsonify(response)


@jobs_bp.route('/cancel/<job_id>', methods=['POST'])
def cancel_job(job_id):
    """Cancel a running job"""
    result = AsyncResult(job_id)
    result.revoke(terminate=True)
    
    return jsonify({
        'jobId': job_id,
        'status': 'cancelled'
    })
