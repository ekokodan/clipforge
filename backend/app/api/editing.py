"""Editing API - Advanced editing features"""

from flask import Blueprint, request, jsonify
from app import db
from app.models import Project, Clip
from app.services.silence_detector import detect_silences, generate_jump_cuts, detect_filler_words

editing_bp = Blueprint('editing', __name__)


@editing_bp.route('/<project_id>/detect-silences', methods=['POST'])
def detect_silences_endpoint(project_id):
    """Detect silent segments in video"""
    project = Project.query.get_or_404(project_id)
    
    data = request.json or {}
    threshold_db = data.get('thresholdDb', -30)
    min_duration = data.get('minDuration', 0.5)
    
    try:
        silences = detect_silences(
            project.file_path,
            threshold_db=threshold_db,
            min_duration=min_duration
        )
        
        return jsonify({
            'count': len(silences),
            'totalSilenceDuration': sum(s['duration'] for s in silences),
            'silences': silences
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@editing_bp.route('/<project_id>/jump-cuts', methods=['POST'])
def generate_jump_cuts_endpoint(project_id):
    """Generate jump cut segments (remove silences)"""
    project = Project.query.get_or_404(project_id)
    
    data = request.json or {}
    threshold_db = data.get('thresholdDb', -30)
    min_silence = data.get('minSilenceDuration', 0.5)
    padding = data.get('padding', 0.1)
    create_clips = data.get('createClips', False)
    
    try:
        # Detect silences
        silences = detect_silences(
            project.file_path,
            threshold_db=threshold_db,
            min_duration=min_silence
        )
        
        # Generate speech segments
        segments = generate_jump_cuts(
            silences,
            project.duration or 0,
            padding=padding
        )
        
        # Optionally create clips
        created_clips = []
        if create_clips:
            for i, seg in enumerate(segments):
                clip = Clip(
                    project_id=project.id,
                    name=f'Segment {i + 1}',
                    start_time=seg['startTime'],
                    end_time=seg['endTime'],
                    clip_type='highlight',
                    is_ai_suggested=True
                )
                db.session.add(clip)
                created_clips.append(clip)
            
            db.session.commit()
        
        return jsonify({
            'silenceCount': len(silences),
            'segmentCount': len(segments),
            'totalSilenceRemoved': sum(s['duration'] for s in silences),
            'estimatedDuration': sum(s['duration'] for s in segments),
            'segments': segments,
            'clips': [c.to_dict() for c in created_clips] if create_clips else None
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@editing_bp.route('/<project_id>/detect-fillers', methods=['POST'])
def detect_fillers_endpoint(project_id):
    """Detect filler words in transcript"""
    project = Project.query.get_or_404(project_id)
    
    if not project.transcript:
        return jsonify({'error': 'Project must be transcribed first'}), 400
    
    data = request.json or {}
    custom_fillers = data.get('fillerWords')
    
    # Get words from transcript
    words = [
        {
            'word': w.word,
            'startTime': w.start_time,
            'endTime': w.end_time
        }
        for w in project.transcript.words
    ]
    
    fillers = detect_filler_words(words, custom_fillers)
    
    return jsonify({
        'count': len(fillers),
        'totalDuration': sum(f['duration'] for f in fillers),
        'fillers': fillers,
        'fillersByType': _group_fillers_by_word(fillers)
    })


def _group_fillers_by_word(fillers):
    """Group filler occurrences by word"""
    grouped = {}
    for f in fillers:
        word = f['word']
        if word not in grouped:
            grouped[word] = {'count': 0, 'totalDuration': 0, 'occurrences': []}
        grouped[word]['count'] += 1
        grouped[word]['totalDuration'] += f['duration']
        grouped[word]['occurrences'].append(f)
    return grouped


@editing_bp.route('/<project_id>/remove-fillers', methods=['POST'])
def remove_fillers_endpoint(project_id):
    """Create clips that exclude filler words"""
    project = Project.query.get_or_404(project_id)
    
    if not project.transcript:
        return jsonify({'error': 'Project must be transcribed first'}), 400
    
    data = request.json or {}
    padding = data.get('padding', 0.05)
    create_clips = data.get('createClips', False)
    
    # Get words from transcript
    words = [
        {
            'word': w.word,
            'startTime': w.start_time,
            'endTime': w.end_time
        }
        for w in project.transcript.words
    ]
    
    fillers = detect_filler_words(words)
    filler_times = set()
    
    for f in fillers:
        filler_times.add((f['startTime'], f['endTime']))
    
    # Build segments excluding fillers
    segments = []
    current_start = 0
    
    for filler in sorted(fillers, key=lambda x: x['startTime']):
        if filler['startTime'] > current_start + 0.2:
            segments.append({
                'startTime': current_start,
                'endTime': filler['startTime'] - padding,
                'duration': filler['startTime'] - padding - current_start
            })
        current_start = filler['endTime'] + padding
    
    # Final segment
    if project.duration and current_start < project.duration - 0.2:
        segments.append({
            'startTime': current_start,
            'endTime': project.duration,
            'duration': project.duration - current_start
        })
    
    # Optionally create clips
    created_clips = []
    if create_clips:
        for i, seg in enumerate(segments):
            if seg['duration'] > 0.3:
                clip = Clip(
                    project_id=project.id,
                    name=f'Clean segment {i + 1}',
                    start_time=seg['startTime'],
                    end_time=seg['endTime'],
                    clip_type='highlight',
                    is_ai_suggested=True
                )
                db.session.add(clip)
                created_clips.append(clip)
        
        db.session.commit()
    
    return jsonify({
        'fillerCount': len(fillers),
        'segmentCount': len(segments),
        'segments': segments,
        'clips': [c.to_dict() for c in created_clips] if create_clips else None
    })
