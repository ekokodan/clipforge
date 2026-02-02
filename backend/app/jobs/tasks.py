"""Background Tasks for ClipForge"""

from app.jobs import celery
from app import create_app, db
from app.models import Project, Transcript, TranscriptWord, Clip
from app.services.whisper_service import transcribe_video
from app.services.ffmpeg_service import export_clip
from app.services.thumbnail_service import generate_sprite_sheet
import time
import os


@celery.task(bind=True)
def transcribe_video_task(self, project_id: str):
    """
    Background task for video transcription.
    Updates task state with progress.
    """
    app = create_app()
    
    with app.app_context():
        project = Project.query.get(project_id)
        if not project:
            return {'error': 'Project not found'}
        
        # Update status
        project.status = 'transcribing'
        db.session.commit()
        
        # Update task state
        self.update_state(state='PROGRESS', meta={'progress': 10, 'status': 'Extracting audio...'})
        
        try:
            # Transcribe
            self.update_state(state='PROGRESS', meta={'progress': 30, 'status': 'Transcribing with Whisper...'})
            start_time = time.time()
            result = transcribe_video(project.file_path)
            processing_time = time.time() - start_time
            
            self.update_state(state='PROGRESS', meta={'progress': 80, 'status': 'Saving transcript...'})
            
            # Create transcript
            transcript = Transcript(
                project_id=project.id,
                full_text=result['text'],
                language=result.get('language', 'en'),
                processing_time=processing_time
            )
            db.session.add(transcript)
            db.session.flush()
            
            # Add words
            for i, word_data in enumerate(result.get('words', [])):
                word = TranscriptWord(
                    transcript_id=transcript.id,
                    word=word_data['word'],
                    start_time=word_data['start'],
                    end_time=word_data['end'],
                    confidence=word_data.get('confidence'),
                    segment_index=word_data.get('segment_index', i // 20)
                )
                db.session.add(word)
            
            project.status = 'ready'
            db.session.commit()
            
            self.update_state(state='PROGRESS', meta={'progress': 100, 'status': 'Complete'})
            
            return {
                'success': True,
                'transcript_id': transcript.id,
                'word_count': len(result.get('words', [])),
                'processing_time': processing_time
            }
            
        except Exception as e:
            project.status = 'error'
            project.error_message = str(e)
            db.session.commit()
            raise


@celery.task(bind=True)
def export_clip_task(self, project_id: str, clip_id: str):
    """
    Background task for clip export.
    """
    app = create_app()
    
    with app.app_context():
        clip = Clip.query.filter_by(id=clip_id, project_id=project_id).first()
        if not clip:
            return {'error': 'Clip not found'}
        
        project = clip.project
        clip.status = 'exporting'
        db.session.commit()
        
        self.update_state(state='PROGRESS', meta={'progress': 10, 'status': 'Starting export...'})
        
        try:
            output_filename = f"{clip.id}.mp4"
            output_path = os.path.join(
                app.config['OUTPUT_FOLDER'],
                output_filename
            )
            
            self.update_state(state='PROGRESS', meta={'progress': 50, 'status': 'Encoding video...'})
            
            export_clip(
                input_path=project.file_path,
                output_path=output_path,
                start_time=clip.start_time,
                end_time=clip.end_time
            )
            
            clip.output_filename = output_filename
            clip.output_path = output_path
            clip.status = 'exported'
            db.session.commit()
            
            self.update_state(state='PROGRESS', meta={'progress': 100, 'status': 'Complete'})
            
            return {
                'success': True,
                'clip_id': clip.id,
                'output_path': output_path
            }
            
        except Exception as e:
            clip.status = 'error'
            db.session.commit()
            raise


@celery.task(bind=True)
def generate_thumbnails_task(self, project_id: str, interval: float = 5.0):
    """
    Background task for thumbnail generation.
    """
    app = create_app()
    
    with app.app_context():
        project = Project.query.get(project_id)
        if not project:
            return {'error': 'Project not found'}
        
        self.update_state(state='PROGRESS', meta={'progress': 10, 'status': 'Generating sprite sheet...'})
        
        try:
            output_path = os.path.join(
                app.config['OUTPUT_FOLDER'],
                'sprites',
                f'{project_id}_sprite.jpg'
            )
            os.makedirs(os.path.dirname(output_path), exist_ok=True)
            
            sprite_info = generate_sprite_sheet(
                project.file_path,
                output_path,
                interval=interval
            )
            
            self.update_state(state='PROGRESS', meta={'progress': 100, 'status': 'Complete'})
            
            return {
                'success': True,
                'sprite_info': sprite_info
            }
            
        except Exception as e:
            raise


@celery.task(bind=True)
def batch_export_clips_task(self, project_id: str):
    """
    Export all clips for a project.
    """
    app = create_app()
    
    with app.app_context():
        project = Project.query.get(project_id)
        if not project:
            return {'error': 'Project not found'}
        
        clips = [c for c in project.clips if c.status != 'exported']
        total = len(clips)
        
        results = []
        for i, clip in enumerate(clips):
            progress = int((i / total) * 100) if total > 0 else 100
            self.update_state(
                state='PROGRESS',
                meta={
                    'progress': progress,
                    'status': f'Exporting clip {i + 1} of {total}...',
                    'current': i + 1,
                    'total': total
                }
            )
            
            try:
                output_filename = f"{clip.id}.mp4"
                output_path = os.path.join(
                    app.config['OUTPUT_FOLDER'],
                    output_filename
                )
                
                export_clip(
                    input_path=project.file_path,
                    output_path=output_path,
                    start_time=clip.start_time,
                    end_time=clip.end_time
                )
                
                clip.output_filename = output_filename
                clip.output_path = output_path
                clip.status = 'exported'
                results.append({'clip_id': clip.id, 'status': 'success'})
                
            except Exception as e:
                clip.status = 'error'
                results.append({'clip_id': clip.id, 'status': 'error', 'error': str(e)})
        
        db.session.commit()
        
        return {
            'success': True,
            'total': total,
            'results': results
        }
