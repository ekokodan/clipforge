"""Whisper Service - Audio transcription with word-level timestamps"""

import os
import subprocess
import tempfile
from openai import OpenAI


def extract_audio(video_path: str) -> str:
    """Extract audio from video file"""
    audio_path = tempfile.mktemp(suffix='.mp3')
    
    cmd = [
        'ffmpeg', '-i', video_path,
        '-vn', '-acodec', 'libmp3lame', '-q:a', '2',
        '-y', audio_path
    ]
    
    subprocess.run(cmd, capture_output=True, check=True)
    return audio_path


def transcribe_video(video_path: str) -> dict:
    """
    Transcribe video using OpenAI Whisper API.
    Returns full text and word-level timestamps.
    """
    client = OpenAI(api_key=os.getenv('OPENAI_API_KEY'))
    
    # Extract audio
    audio_path = extract_audio(video_path)
    
    try:
        # Transcribe with word timestamps
        with open(audio_path, 'rb') as audio_file:
            response = client.audio.transcriptions.create(
                model="whisper-1",
                file=audio_file,
                response_format="verbose_json",
                timestamp_granularities=["word"]
            )
        
        # Parse response
        result = {
            'text': response.text,
            'language': getattr(response, 'language', 'en'),
            'words': []
        }
        
        # Extract word-level timestamps
        if hasattr(response, 'words') and response.words:
            segment_index = 0
            last_end = 0
            
            for i, word in enumerate(response.words):
                # Detect segment breaks (pause > 1 second)
                if word.start - last_end > 1.0:
                    segment_index += 1
                
                result['words'].append({
                    'word': word.word.strip(),
                    'start': word.start,
                    'end': word.end,
                    'confidence': getattr(word, 'confidence', None),
                    'segment_index': segment_index
                })
                
                last_end = word.end
        
        return result
        
    finally:
        # Cleanup temp audio file
        if os.path.exists(audio_path):
            os.remove(audio_path)


def transcribe_video_local(video_path: str) -> dict:
    """
    Transcribe video using local Whisper (for offline use).
    Requires: pip install openai-whisper
    """
    import whisper
    
    model = whisper.load_model("base")  # or "small", "medium", "large"
    
    result = model.transcribe(
        video_path,
        word_timestamps=True,
        verbose=False
    )
    
    words = []
    segment_index = 0
    
    for segment in result.get('segments', []):
        for word in segment.get('words', []):
            words.append({
                'word': word['word'].strip(),
                'start': word['start'],
                'end': word['end'],
                'confidence': word.get('probability'),
                'segment_index': segment_index
            })
        segment_index += 1
    
    return {
        'text': result['text'],
        'language': result.get('language', 'en'),
        'words': words
    }
