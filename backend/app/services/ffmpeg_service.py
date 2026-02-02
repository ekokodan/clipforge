"""FFmpeg Service - Video processing and clip export"""

import subprocess
import os


def export_clip(
    input_path: str,
    output_path: str,
    start_time: float,
    end_time: float,
    quality: str = 'high'
) -> str:
    """
    Export a clip from a video using FFmpeg.
    
    Args:
        input_path: Source video path
        output_path: Output file path
        start_time: Start time in seconds
        end_time: End time in seconds
        quality: 'high', 'medium', 'low'
    
    Returns:
        Output file path
    """
    duration = end_time - start_time
    
    # Quality presets
    quality_settings = {
        'high': ['-c:v', 'libx264', '-crf', '18', '-preset', 'slow', '-c:a', 'aac', '-b:a', '192k'],
        'medium': ['-c:v', 'libx264', '-crf', '23', '-preset', 'medium', '-c:a', 'aac', '-b:a', '128k'],
        'low': ['-c:v', 'libx264', '-crf', '28', '-preset', 'fast', '-c:a', 'aac', '-b:a', '96k'],
    }
    
    settings = quality_settings.get(quality, quality_settings['medium'])
    
    cmd = [
        'ffmpeg',
        '-ss', str(start_time),
        '-i', input_path,
        '-t', str(duration),
        *settings,
        '-y',  # Overwrite output
        output_path
    ]
    
    result = subprocess.run(cmd, capture_output=True, text=True)
    
    if result.returncode != 0:
        raise Exception(f"FFmpeg error: {result.stderr}")
    
    return output_path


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


def generate_thumbnail(video_path: str, output_path: str, time: float = 0) -> str:
    """Generate thumbnail from video at specific time"""
    cmd = [
        'ffmpeg',
        '-ss', str(time),
        '-i', video_path,
        '-vframes', '1',
        '-q:v', '2',
        '-y',
        output_path
    ]
    
    subprocess.run(cmd, capture_output=True, check=True)
    return output_path


def concat_clips(clip_paths: list, output_path: str) -> str:
    """Concatenate multiple clips into one video"""
    import tempfile
    
    # Create file list
    list_file = tempfile.mktemp(suffix='.txt')
    with open(list_file, 'w') as f:
        for path in clip_paths:
            f.write(f"file '{path}'\n")
    
    cmd = [
        'ffmpeg',
        '-f', 'concat',
        '-safe', '0',
        '-i', list_file,
        '-c', 'copy',
        '-y',
        output_path
    ]
    
    try:
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            raise Exception(f"FFmpeg error: {result.stderr}")
        return output_path
    finally:
        os.remove(list_file)


def extract_audio_segment(
    input_path: str,
    output_path: str,
    start_time: float,
    end_time: float
) -> str:
    """Extract audio segment from video"""
    duration = end_time - start_time

    cmd = [
        'ffmpeg',
        '-ss', str(start_time),
        '-i', input_path,
        '-t', str(duration),
        '-vn',
        '-acodec', 'libmp3lame',
        '-q:a', '2',
        '-y',
        output_path
    ]

    subprocess.run(cmd, capture_output=True, check=True)
    return output_path


def get_video_codec(filepath: str) -> str:
    """Get video codec name using ffprobe"""
    cmd = [
        'ffprobe', '-v', 'quiet', '-select_streams', 'v:0',
        '-show_entries', 'stream=codec_name',
        '-of', 'default=noprint_wrappers=1:nokey=1',
        filepath
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    return result.stdout.strip().lower()


def transcode_to_h264(input_path: str, output_path: str = None) -> str:
    """
    Transcode video to H.264 (browser-compatible).
    Used for HEVC/H.265 videos that browsers cannot play natively.

    Args:
        input_path: Source video path
        output_path: Output file path (optional, auto-generated if not provided)

    Returns:
        Path to transcoded file
    """
    if output_path is None:
        output_path = input_path.rsplit('.', 1)[0] + '_h264.mp4'

    cmd = [
        'ffmpeg', '-i', input_path,
        '-c:v', 'libx264', '-preset', 'fast', '-crf', '23',
        '-c:a', 'aac', '-b:a', '128k',
        '-movflags', '+faststart',  # Enable progressive download/streaming
        '-y', output_path
    ]

    result = subprocess.run(cmd, capture_output=True, text=True)

    if result.returncode != 0:
        raise Exception(f"FFmpeg transcode error: {result.stderr}")

    return output_path
