"""Silence Detector - Find silent segments in video for jump cuts"""

import subprocess
import json
from typing import List, Dict


def detect_silences(
    video_path: str,
    threshold_db: float = -30,
    min_duration: float = 0.5
) -> List[Dict]:
    """
    Detect silent segments in a video using FFmpeg.
    
    Args:
        video_path: Path to video file
        threshold_db: Audio level threshold (default -30dB)
        min_duration: Minimum silence duration in seconds
    
    Returns:
        List of silence segments: [{ startTime, endTime, duration }]
    """
    cmd = [
        'ffmpeg', '-i', video_path,
        '-af', f'silencedetect=n={threshold_db}dB:d={min_duration}',
        '-f', 'null', '-'
    ]
    
    result = subprocess.run(cmd, capture_output=True, text=True)
    
    # Parse FFmpeg output for silence info
    silences = []
    current_silence = {}
    
    for line in result.stderr.split('\n'):
        if 'silence_start' in line:
            try:
                start = float(line.split('silence_start: ')[1].split()[0])
                current_silence = {'startTime': start}
            except (IndexError, ValueError):
                pass
        elif 'silence_end' in line and current_silence:
            try:
                parts = line.split('silence_end: ')[1]
                end = float(parts.split()[0])
                duration = float(parts.split('silence_duration: ')[1].split()[0])
                
                silences.append({
                    'startTime': current_silence['startTime'],
                    'endTime': end,
                    'duration': duration
                })
                current_silence = {}
            except (IndexError, ValueError):
                pass
    
    return silences


def generate_jump_cuts(
    silences: List[Dict],
    video_duration: float,
    padding: float = 0.1
) -> List[Dict]:
    """
    Convert silence segments to speech segments (inverse).
    These become the clips to keep for a jump cut edit.
    
    Args:
        silences: List of silence segments
        video_duration: Total video duration
        padding: Padding around cuts in seconds
    
    Returns:
        List of speech segments to keep
    """
    if not silences:
        return [{'startTime': 0, 'endTime': video_duration, 'duration': video_duration}]
    
    speech_segments = []
    current_pos = 0
    
    for silence in sorted(silences, key=lambda x: x['startTime']):
        silence_start = silence['startTime']
        silence_end = silence['endTime']
        
        # Add speech segment before this silence
        if silence_start > current_pos + padding:
            segment_start = max(0, current_pos)
            segment_end = min(video_duration, silence_start + padding)
            
            if segment_end - segment_start > 0.2:  # Min 0.2s clip
                speech_segments.append({
                    'startTime': segment_start,
                    'endTime': segment_end,
                    'duration': segment_end - segment_start
                })
        
        current_pos = silence_end - padding
    
    # Add final segment
    if current_pos < video_duration - 0.2:
        speech_segments.append({
            'startTime': max(0, current_pos),
            'endTime': video_duration,
            'duration': video_duration - max(0, current_pos)
        })
    
    return speech_segments


def detect_filler_words(
    words: List[Dict],
    filler_list: List[str] = None
) -> List[Dict]:
    """
    Detect filler words (um, uh, like, you know, etc.) in transcript.
    
    Args:
        words: List of transcript words with timestamps
        filler_list: Custom filler words (defaults to common English fillers)
    
    Returns:
        List of filler word occurrences with timestamps
    """
    if filler_list is None:
        filler_list = [
            'um', 'uh', 'uhh', 'umm', 'er', 'ah', 'ahh',
            'like', 'you know', 'i mean', 'basically',
            'actually', 'literally', 'right', 'so yeah',
            'kind of', 'sort of', 'you see'
        ]
    
    fillers = []
    
    for word in words:
        word_text = word.get('word', '').lower().strip()
        if word_text in filler_list:
            fillers.append({
                'word': word_text,
                'startTime': word['startTime'],
                'endTime': word['endTime'],
                'duration': word['endTime'] - word['startTime']
            })
    
    return fillers
