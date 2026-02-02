"""Thumbnail Service - Generate video thumbnails for timeline"""

import subprocess
import os
import json
from typing import List, Dict
import base64


def generate_thumbnails(
    video_path: str,
    output_dir: str,
    interval: float = 5.0,
    width: int = 160,
    height: int = 90
) -> List[Dict]:
    """
    Generate thumbnail images at regular intervals.
    
    Args:
        video_path: Path to video file
        output_dir: Directory to save thumbnails
        interval: Seconds between thumbnails
        width: Thumbnail width
        height: Thumbnail height
    
    Returns:
        List of thumbnail info: [{ time, path, filename }]
    """
    os.makedirs(output_dir, exist_ok=True)
    
    # Get video duration
    duration = get_video_duration(video_path)
    
    thumbnails = []
    time = 0.0
    index = 0
    
    while time < duration:
        filename = f"thumb_{index:04d}.jpg"
        output_path = os.path.join(output_dir, filename)
        
        cmd = [
            'ffmpeg', '-ss', str(time),
            '-i', video_path,
            '-vframes', '1',
            '-vf', f'scale={width}:{height}',
            '-q:v', '5',
            '-y', output_path
        ]
        
        result = subprocess.run(cmd, capture_output=True)
        
        if result.returncode == 0 and os.path.exists(output_path):
            thumbnails.append({
                'time': time,
                'path': output_path,
                'filename': filename,
                'index': index
            })
        
        time += interval
        index += 1
    
    return thumbnails


def generate_sprite_sheet(
    video_path: str,
    output_path: str,
    interval: float = 5.0,
    thumb_width: int = 160,
    thumb_height: int = 90,
    columns: int = 10
) -> Dict:
    """
    Generate a sprite sheet of thumbnails for efficient loading.
    
    Returns:
        Sprite sheet info: { path, thumbWidth, thumbHeight, columns, rows, count }
    """
    duration = get_video_duration(video_path)
    count = int(duration / interval) + 1
    rows = (count + columns - 1) // columns
    
    # Generate sprite sheet with FFmpeg
    cmd = [
        'ffmpeg', '-i', video_path,
        '-vf', f'fps=1/{interval},scale={thumb_width}:{thumb_height},tile={columns}x{rows}',
        '-frames:v', '1',
        '-q:v', '5',
        '-y', output_path
    ]
    
    result = subprocess.run(cmd, capture_output=True)
    
    if result.returncode != 0:
        raise Exception(f"FFmpeg error: {result.stderr.decode()}")
    
    return {
        'path': output_path,
        'thumbWidth': thumb_width,
        'thumbHeight': thumb_height,
        'columns': columns,
        'rows': rows,
        'count': count,
        'interval': interval,
        'duration': duration
    }


def get_thumbnail_at_time(
    video_path: str,
    time: float,
    width: int = 320,
    height: int = 180
) -> str:
    """
    Get a single thumbnail as base64 for hover preview.
    
    Returns:
        Base64 encoded JPEG image
    """
    cmd = [
        'ffmpeg', '-ss', str(time),
        '-i', video_path,
        '-vframes', '1',
        '-vf', f'scale={width}:{height}',
        '-f', 'image2pipe',
        '-vcodec', 'mjpeg',
        '-q:v', '5',
        '-'
    ]
    
    result = subprocess.run(cmd, capture_output=True)
    
    if result.returncode != 0:
        return ""
    
    return base64.b64encode(result.stdout).decode('utf-8')


def get_video_duration(video_path: str) -> float:
    """Get video duration in seconds"""
    cmd = [
        'ffprobe', '-v', 'error',
        '-show_entries', 'format=duration',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        video_path
    ]
    
    result = subprocess.run(cmd, capture_output=True, text=True)
    return float(result.stdout.strip())


def generate_waveform_data(
    video_path: str,
    samples: int = 1000
) -> List[float]:
    """
    Generate audio waveform data for visualization.
    
    Returns:
        List of amplitude values (0.0 - 1.0)
    """
    # Extract audio and get waveform using FFmpeg
    cmd = [
        'ffmpeg', '-i', video_path,
        '-ac', '1',  # Mono
        '-filter:a', f'aresample={samples * 10}',
        '-f', 'wav',
        '-'
    ]
    
    result = subprocess.run(cmd, capture_output=True)
    
    if result.returncode != 0:
        return []
    
    # Parse WAV data (simplified - just get RMS values)
    try:
        audio_data = result.stdout[44:]  # Skip WAV header
        
        # Sample the audio data
        chunk_size = max(1, len(audio_data) // samples)
        waveform = []
        
        for i in range(0, len(audio_data), chunk_size):
            chunk = audio_data[i:i + chunk_size]
            if len(chunk) > 0:
                # Calculate RMS
                rms = sum(abs(b - 128) for b in chunk) / len(chunk) / 128
                waveform.append(min(1.0, rms * 2))
        
        return waveform[:samples]
    except Exception:
        return []
