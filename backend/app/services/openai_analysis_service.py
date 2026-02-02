"""OpenAI Analysis Service - AI-powered video edit suggestions using GPT-4o"""

import os
import json
from openai import OpenAI


def get_client():
    return OpenAI(api_key=os.getenv('OPENAI_API_KEY'))


def analyze_transcript_for_edits(
    transcript: dict,
    video_duration: float,
    analysis_type: str = 'full',
    target_duration: float = None,
    content_style: str = 'educational'
) -> list:
    """
    Analyze transcript and generate edit suggestions using OpenAI GPT-4o.

    Args:
        transcript: Full transcript with word-level timestamps
        video_duration: Total video duration in seconds
        analysis_type: 'full', 'highlights', 'hooks', 'cleanup'
        target_duration: Target output duration (optional)
        content_style: 'educational', 'entertainment', 'podcast', 'interview'

    Returns:
        List of suggestion objects
    """
    client = get_client()

    # Build context
    words = transcript.get('words', [])
    full_text = transcript.get('fullText', '')

    # Format transcript with timestamps for analysis
    formatted_transcript = format_transcript_for_analysis(words)

    system_prompt = """You are an expert video editor AI. Your job is to analyze video transcripts and suggest optimal edits.

You understand:
- Pacing and rhythm in video content
- How to identify compelling moments and hooks
- When to cut filler words, pauses, and tangents
- How to structure content for maximum engagement

Always return suggestions as a JSON array with this structure:
{
    "suggestions": [
        {
            "type": "highlight|hook|remove_filler|cut|trim",
            "title": "Brief descriptive title",
            "reasoning": "Why this edit improves the video",
            "startTime": 0.0,
            "endTime": 10.5,
            "transcriptExcerpt": "The relevant text...",
            "confidence": 0.85,
            "priority": 1-5
        }
    ]
}

Types:
- highlight: Key moment worth keeping/featuring
- hook: Strong opening/attention grabber
- remove_filler: Unnecessary ums, pauses, tangents
- cut: Section that should be removed entirely
- trim: Section that could be shortened"""

    # Build user prompt based on analysis type
    if analysis_type == 'highlights':
        task = "Find the most compelling, shareable moments in this video. Look for key insights, quotable statements, and emotionally engaging sections."
    elif analysis_type == 'hooks':
        task = "Find the best possible opening hooks. What moments would make viewers want to keep watching? Consider the first 5-10 seconds especially."
    elif analysis_type == 'cleanup':
        task = "Identify filler words (um, uh, like, you know), long pauses, tangents, and repetitive content that should be cut to tighten the video."
    else:  # full
        task = "Perform a complete analysis. Find highlights, suggest hooks, identify content to cut, and recommend an optimal edit structure."

    user_prompt = f"""Analyze this {content_style} video transcript and {task}

Video Duration: {video_duration:.1f} seconds ({video_duration/60:.1f} minutes)
{"Target Duration: " + str(target_duration) + " seconds" if target_duration else ""}

TRANSCRIPT WITH TIMESTAMPS:
{formatted_transcript}

Return your suggestions as a JSON object with a "suggestions" array."""

    response = client.chat.completions.create(
        model="gpt-4o",
        max_tokens=4096,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ]
    )

    # Parse response
    response_text = response.choices[0].message.content

    # Extract JSON from response
    try:
        # Try to find JSON in response
        if '```json' in response_text:
            json_str = response_text.split('```json')[1].split('```')[0]
        elif '```' in response_text:
            json_str = response_text.split('```')[1].split('```')[0]
        else:
            json_str = response_text

        data = json.loads(json_str)
        return data.get('suggestions', [])
    except json.JSONDecodeError:
        # Fallback: try to parse the whole response
        return []


def process_edit_command(
    transcript: dict,
    command: str,
    video_duration: float
) -> dict:
    """
    Process a natural language edit command.

    Examples:
        "Extract the part where I talk about machine learning"
        "Remove all the pauses longer than 2 seconds"
        "Find the best 60 seconds for a TikTok"
    """
    client = get_client()

    words = transcript.get('words', [])
    formatted_transcript = format_transcript_for_analysis(words)

    system_prompt = """You are a video editing assistant. Users give you natural language commands about editing their video, and you determine what clips to extract or what to cut.

Return your response as JSON:
{
    "understood": true,
    "interpretation": "What you understood the user wants",
    "clips": [
        {
            "name": "Clip name",
            "startTime": 0.0,
            "endTime": 30.0,
            "reason": "Why this segment"
        }
    ],
    "cuts": [
        {
            "startTime": 0.0,
            "endTime": 5.0,
            "reason": "Why to remove this"
        }
    ]
}

If you can't fulfill the request, set understood to false and explain why."""

    user_prompt = f"""Command: "{command}"

Video Duration: {video_duration:.1f} seconds

TRANSCRIPT WITH TIMESTAMPS:
{formatted_transcript}

Process this command and return the appropriate clips/cuts as JSON."""

    response = client.chat.completions.create(
        model="gpt-4o",
        max_tokens=4096,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ]
    )

    response_text = response.choices[0].message.content

    try:
        if '```json' in response_text:
            json_str = response_text.split('```json')[1].split('```')[0]
        elif '```' in response_text:
            json_str = response_text.split('```')[1].split('```')[0]
        else:
            json_str = response_text

        return json.loads(json_str)
    except json.JSONDecodeError:
        return {
            "understood": False,
            "interpretation": "Failed to parse response",
            "error": response_text[:500]
        }


def format_transcript_for_analysis(words: list) -> str:
    """Format word list into readable transcript with timestamps"""
    if not words:
        return ""

    lines = []
    current_line = []
    current_start = words[0].get('startTime', 0)
    last_segment = words[0].get('segmentIndex', 0)

    for word in words:
        segment = word.get('segmentIndex', 0)

        # New segment = new line
        if segment != last_segment:
            if current_line:
                end_time = words[words.index(word) - 1].get('endTime', 0)
                lines.append(f"[{format_time(current_start)} - {format_time(end_time)}] {' '.join(current_line)}")
            current_line = []
            current_start = word.get('startTime', 0)
            last_segment = segment

        current_line.append(word.get('word', ''))

    # Last line
    if current_line:
        end_time = words[-1].get('endTime', 0)
        lines.append(f"[{format_time(current_start)} - {format_time(end_time)}] {' '.join(current_line)}")

    return '\n'.join(lines)


def format_time(seconds: float) -> str:
    """Format seconds to MM:SS.s"""
    mins = int(seconds // 60)
    secs = seconds % 60
    return f"{mins:02d}:{secs:05.2f}"
