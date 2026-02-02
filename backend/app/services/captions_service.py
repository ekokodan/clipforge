"""Captions Service - Generate subtitle files from transcripts"""

from typing import List, Dict
import os


def generate_srt(words: List[Dict], max_chars_per_line: int = 42, max_duration: float = 5.0) -> str:
    """
    Generate SRT subtitle file from word timestamps.
    
    Args:
        words: List of words with startTime, endTime, word
        max_chars_per_line: Maximum characters per subtitle line
        max_duration: Maximum duration for a single subtitle
    
    Returns:
        SRT file content as string
    """
    subtitles = segment_words_to_subtitles(words, max_chars_per_line, max_duration)
    
    lines = []
    for i, sub in enumerate(subtitles, 1):
        start = format_srt_time(sub['startTime'])
        end = format_srt_time(sub['endTime'])
        lines.append(str(i))
        lines.append(f"{start} --> {end}")
        lines.append(sub['text'])
        lines.append('')
    
    return '\n'.join(lines)


def generate_vtt(words: List[Dict], max_chars_per_line: int = 42, max_duration: float = 5.0) -> str:
    """
    Generate WebVTT subtitle file from word timestamps.
    """
    subtitles = segment_words_to_subtitles(words, max_chars_per_line, max_duration)
    
    lines = ['WEBVTT', '']
    for i, sub in enumerate(subtitles, 1):
        start = format_vtt_time(sub['startTime'])
        end = format_vtt_time(sub['endTime'])
        lines.append(f"{i}")
        lines.append(f"{start} --> {end}")
        lines.append(sub['text'])
        lines.append('')
    
    return '\n'.join(lines)


def generate_json_captions(words: List[Dict], max_chars_per_line: int = 42, max_duration: float = 5.0) -> List[Dict]:
    """
    Generate JSON captions for web players.
    """
    return segment_words_to_subtitles(words, max_chars_per_line, max_duration)


def segment_words_to_subtitles(
    words: List[Dict],
    max_chars: int = 42,
    max_duration: float = 5.0
) -> List[Dict]:
    """
    Segment words into subtitle chunks.
    """
    subtitles = []
    current_words = []
    current_text = ""
    current_start = None
    
    for word in words:
        word_text = word.get('word', '').strip()
        if not word_text:
            continue
        
        # Check if adding this word would exceed limits
        potential_text = (current_text + ' ' + word_text).strip()
        potential_duration = word['endTime'] - (current_start or word['startTime'])
        
        should_break = (
            len(potential_text) > max_chars or
            potential_duration > max_duration or
            word_text.endswith(('.', '?', '!'))  # Break on sentence end
        )
        
        if should_break and current_words:
            # Save current subtitle
            subtitles.append({
                'startTime': current_start,
                'endTime': current_words[-1]['endTime'],
                'text': current_text,
                'words': current_words
            })
            current_words = []
            current_text = ""
            current_start = None
        
        # Add word to current subtitle
        if current_start is None:
            current_start = word['startTime']
        
        current_words.append(word)
        current_text = (current_text + ' ' + word_text).strip()
    
    # Don't forget the last subtitle
    if current_words:
        subtitles.append({
            'startTime': current_start,
            'endTime': current_words[-1]['endTime'],
            'text': current_text,
            'words': current_words
        })
    
    return subtitles


def format_srt_time(seconds: float) -> str:
    """Format time for SRT: 00:00:00,000"""
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    millis = int((seconds % 1) * 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"


def format_vtt_time(seconds: float) -> str:
    """Format time for WebVTT: 00:00:00.000"""
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    millis = int((seconds % 1) * 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d}.{millis:03d}"


def burn_captions_into_video(
    video_path: str,
    output_path: str,
    words: List[Dict],
    style: Dict = None
) -> str:
    """
    Burn captions directly into video using FFmpeg.
    
    Args:
        video_path: Input video path
        output_path: Output video path
        words: Word list with timestamps
        style: Caption style options
    
    Returns:
        Output file path
    """
    import subprocess
    import tempfile
    
    # Default style
    default_style = {
        'fontName': 'Arial',
        'fontSize': 24,
        'fontColor': 'white',
        'backgroundColor': 'black@0.5',
        'position': 'bottom'  # bottom, middle, top
    }
    style = {**default_style, **(style or {})}
    
    # Generate SRT file
    srt_content = generate_srt(words)
    srt_path = tempfile.mktemp(suffix='.srt')
    
    with open(srt_path, 'w') as f:
        f.write(srt_content)
    
    # Build subtitle filter
    y_position = {
        'bottom': '(h-text_h-20)',
        'middle': '(h-text_h)/2',
        'top': '20'
    }.get(style['position'], '(h-text_h-20)')
    
    subtitle_filter = (
        f"subtitles={srt_path}:force_style='"
        f"FontName={style['fontName']},"
        f"FontSize={style['fontSize']},"
        f"PrimaryColour=&H00FFFFFF,"
        f"BackColour=&H80000000,"
        f"Alignment=2,"
        f"MarginV=20'"
    )
    
    cmd = [
        'ffmpeg', '-i', video_path,
        '-vf', subtitle_filter,
        '-c:a', 'copy',
        '-y', output_path
    ]
    
    try:
        subprocess.run(cmd, capture_output=True, check=True)
        return output_path
    finally:
        if os.path.exists(srt_path):
            os.remove(srt_path)
