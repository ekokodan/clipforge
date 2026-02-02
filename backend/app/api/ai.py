"""AI API - Claude-powered edit suggestions"""

from flask import Blueprint, request, jsonify
from app import db
from app.models import Project, Suggestion
from app.services.openai_analysis_service import analyze_transcript_for_edits
from datetime import datetime

ai_bp = Blueprint('ai', __name__)


@ai_bp.route('/<project_id>/analyze', methods=['POST'])
def analyze_project(project_id):
    """Analyze transcript and generate edit suggestions"""
    project = Project.query.get_or_404(project_id)
    
    if not project.transcript:
        return jsonify({'error': 'Project must be transcribed first'}), 400
    
    data = request.json or {}
    analysis_type = data.get('type', 'full')  # full, highlights, hooks, cleanup
    target_duration = data.get('targetDuration')  # Optional: target output duration in seconds
    content_style = data.get('contentStyle', 'educational')  # educational, entertainment, podcast
    
    try:
        # Get transcript with words
        transcript_data = project.transcript.to_dict(include_words=True)
        
        # Call Claude for analysis
        suggestions = analyze_transcript_for_edits(
            transcript=transcript_data,
            video_duration=project.duration,
            analysis_type=analysis_type,
            target_duration=target_duration,
            content_style=content_style
        )
        
        # Clear old suggestions if re-analyzing
        if data.get('clearExisting', False):
            Suggestion.query.filter_by(project_id=project.id).delete()
        
        # Save suggestions
        created = []
        for s in suggestions:
            suggestion = Suggestion(
                project_id=project.id,
                suggestion_type=s['type'],
                title=s['title'],
                reasoning=s.get('reasoning'),
                start_time=s['startTime'],
                end_time=s['endTime'],
                transcript_excerpt=s.get('transcriptExcerpt'),
                confidence=s.get('confidence', 0.8),
                priority=s.get('priority', 1)
            )
            db.session.add(suggestion)
            created.append(suggestion)
        
        db.session.commit()
        
        return jsonify({
            'count': len(created),
            'suggestions': [s.to_dict() for s in created]
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500


@ai_bp.route('/<project_id>/suggestions', methods=['GET'])
def list_suggestions(project_id):
    """List all suggestions for a project"""
    project = Project.query.get_or_404(project_id)
    
    status_filter = request.args.get('status')
    type_filter = request.args.get('type')
    
    query = Suggestion.query.filter_by(project_id=project.id)
    
    if status_filter:
        query = query.filter_by(status=status_filter)
    if type_filter:
        query = query.filter_by(suggestion_type=type_filter)
    
    suggestions = query.order_by(Suggestion.priority.desc(), Suggestion.start_time).all()
    return jsonify([s.to_dict() for s in suggestions])


@ai_bp.route('/<project_id>/suggestions/<suggestion_id>', methods=['PUT'])
def update_suggestion(project_id, suggestion_id):
    """Update suggestion status (accept/reject)"""
    suggestion = Suggestion.query.filter_by(id=suggestion_id, project_id=project_id).first_or_404()
    data = request.json
    
    if 'status' in data:
        suggestion.status = data['status']
        suggestion.acted_at = datetime.utcnow()
    
    db.session.commit()
    return jsonify(suggestion.to_dict())


@ai_bp.route('/<project_id>/suggestions/<suggestion_id>/accept', methods=['POST'])
def accept_suggestion(project_id, suggestion_id):
    """Accept a suggestion and create a clip from it"""
    from app.models import Clip
    
    suggestion = Suggestion.query.filter_by(id=suggestion_id, project_id=project_id).first_or_404()
    
    # Create clip from suggestion
    clip = Clip(
        project_id=project_id,
        name=suggestion.title,
        description=suggestion.reasoning,
        start_time=suggestion.start_time,
        end_time=suggestion.end_time,
        clip_type=suggestion.suggestion_type,
        is_ai_suggested=True,
        suggestion_id=suggestion.id
    )
    
    suggestion.status = 'accepted'
    suggestion.acted_at = datetime.utcnow()
    
    db.session.add(clip)
    db.session.commit()
    
    return jsonify({
        'suggestion': suggestion.to_dict(),
        'clip': clip.to_dict()
    })


@ai_bp.route('/<project_id>/quick-edit', methods=['POST'])
def quick_edit(project_id):
    """Natural language edit command"""
    project = Project.query.get_or_404(project_id)
    
    if not project.transcript:
        return jsonify({'error': 'Project must be transcribed first'}), 400
    
    data = request.json
    command = data.get('command')
    
    if not command:
        return jsonify({'error': 'Command is required'}), 400
    
    # Examples:
    # "Extract the part where I talk about machine learning"
    # "Remove all the um's and pauses"
    # "Find the best 60 seconds for a hook"
    # "Cut everything before the main topic"
    
    try:
        from app.services.openai_analysis_service import process_edit_command
        
        result = process_edit_command(
            transcript=project.transcript.to_dict(include_words=True),
            command=command,
            video_duration=project.duration
        )
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
