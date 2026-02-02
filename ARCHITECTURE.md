# ClipForge Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                         Frontend (React)                        │
├─────────────┬─────────────┬─────────────┬─────────────┬────────┤
│  Dashboard  │  Projects   │   Editor    │  Settings   │  Help  │
├─────────────┴─────────────┴─────────────┴─────────────┴────────┤
│                    React Query (State)                          │
├─────────────────────────────────────────────────────────────────┤
│                      REST API Client                            │
└──────────────────────────┬──────────────────────────────────────┘
                           │
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│                       Backend (Flask)                           │
├───────────────────────────┬─────────────────────────────────────┤
│       API Routes          │         Background Jobs             │
│  ┌─────────────────────┐  │  ┌─────────────────────────────┐   │
│  │ /api/projects       │  │  │ Celery + Redis              │   │
│  │ /api/transcription  │  │  │ - Transcription tasks       │   │
│  │ /api/clips          │  │  │ - Export tasks              │   │
│  │ /api/ai             │  │  │ - Thumbnail generation      │   │
│  │ /api/editing        │  │  │ - Batch operations          │   │
│  │ /api/captions       │  │  └─────────────────────────────┘   │
│  │ /api/media          │  │                                    │
│  │ /api/jobs           │  │                                    │
│  └─────────────────────┘  │                                    │
├───────────────────────────┴─────────────────────────────────────┤
│                        Services                                  │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌──────────────┐ │
│  │  Whisper   │ │   Claude   │ │   FFmpeg   │ │  Thumbnails  │ │
│  │ (OpenAI)   │ │(Anthropic) │ │            │ │              │ │
│  └────────────┘ └────────────┘ └────────────┘ └──────────────┘ │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐                  │
│  │  Silence   │ │  Captions  │ │  Waveform  │                  │
│  │ Detection  │ │ Generation │ │    Data    │                  │
│  └────────────┘ └────────────┘ └────────────┘                  │
├─────────────────────────────────────────────────────────────────┤
│                     Data Layer (SQLAlchemy)                     │
│  ┌────────────┐ ┌────────────┐ ┌────────────┐ ┌──────────────┐ │
│  │  Project   │ │ Transcript │ │    Clip    │ │  Suggestion  │ │
│  └────────────┘ └────────────┘ └────────────┘ └──────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow

### 1. Video Upload
```
User uploads video
    → POST /api/projects (multipart)
    → Save to /uploads/{uuid}.{ext}
    → Extract metadata with FFprobe
    → Create Project record
    → Return project data
```

### 2. Transcription
```
User clicks "Transcribe"
    → POST /api/transcription/{id}/transcribe
    → Extract audio with FFmpeg
    → Send to Whisper API
    → Parse word-level timestamps
    → Create Transcript + TranscriptWord records
    → Update Project status to "ready"
```

### 3. AI Analysis
```
User clicks "AI Analyze"
    → POST /api/ai/{id}/analyze
    → Format transcript for Claude
    → Request edit suggestions
    → Parse JSON response
    → Create Suggestion records
    → Return suggestions to frontend
```

### 4. Clip Creation
```
User selects range + clicks "Create Clip"
    → POST /api/clips/{id}/clips
    → Create Clip record (defined, not exported)
    
User clicks "Export"
    → POST /api/clips/{id}/clips/{clipId}/export
    → FFmpeg cuts video segment
    → Save to /outputs/{clipId}.mp4
    → Update Clip status to "exported"
```

## Frontend Component Tree

```
App
├── Layout
│   ├── Sidebar
│   │   ├── Logo
│   │   ├── Navigation
│   │   └── Settings
│   └── Main Content
│       └── <Outlet />
│
├── Dashboard
│   ├── UploadZone
│   ├── Features Grid
│   └── Recent Projects
│
├── Projects
│   ├── Search
│   ├── Upload (collapsible)
│   └── ProjectCard Grid
│
└── Editor
    ├── Header
    │   ├── Back Button
    │   ├── Project Name
    │   └── Action Buttons (Transcribe, Analyze)
    │
    ├── Video Section
    │   ├── Video Player
    │   ├── Controls Overlay
    │   └── Timeline
    │       ├── Zoom Controls
    │       ├── Waveform
    │       ├── Clip Markers
    │       ├── Selection Range
    │       └── Playhead
    │
    └── Sidebar Panels
        ├── Transcript Panel
        │   ├── Search
        │   ├── Sentence List
        │   └── Word Details (expandable)
        │
        ├── Suggestions Panel
        │   ├── Pending Suggestions
        │   └── Accepted Suggestions
        │
        ├── Clips Panel
        │   └── Clip Cards
        │
        └── AI Tools Panel
            ├── Analyze
            ├── Jump Cuts
            ├── Remove Fillers
            ├── Find Highlights
            └── Find Hooks
```

## Database Schema

```sql
-- Projects
CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    original_filename TEXT NOT NULL,
    stored_filename TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    duration REAL,
    width INTEGER,
    height INTEGER,
    fps REAL,
    status TEXT DEFAULT 'uploaded',
    error_message TEXT,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
);

-- Transcripts
CREATE TABLE transcripts (
    id TEXT PRIMARY KEY,
    project_id TEXT UNIQUE REFERENCES projects(id),
    full_text TEXT NOT NULL,
    language TEXT DEFAULT 'en',
    model_used TEXT DEFAULT 'whisper-1',
    processing_time REAL,
    created_at TIMESTAMP
);

-- Transcript Words
CREATE TABLE transcript_words (
    id TEXT PRIMARY KEY,
    transcript_id TEXT REFERENCES transcripts(id),
    word TEXT NOT NULL,
    start_time REAL NOT NULL,
    end_time REAL NOT NULL,
    confidence REAL,
    speaker_id TEXT,
    segment_index INTEGER
);

-- Clips
CREATE TABLE clips (
    id TEXT PRIMARY KEY,
    project_id TEXT REFERENCES projects(id),
    name TEXT NOT NULL,
    description TEXT,
    start_time REAL NOT NULL,
    end_time REAL NOT NULL,
    output_filename TEXT,
    output_path TEXT,
    is_ai_suggested BOOLEAN DEFAULT FALSE,
    suggestion_id TEXT REFERENCES suggestions(id),
    clip_type TEXT DEFAULT 'manual',
    status TEXT DEFAULT 'defined',
    created_at TIMESTAMP,
    exported_at TIMESTAMP
);

-- Suggestions
CREATE TABLE suggestions (
    id TEXT PRIMARY KEY,
    project_id TEXT REFERENCES projects(id),
    suggestion_type TEXT NOT NULL,
    title TEXT NOT NULL,
    reasoning TEXT,
    start_time REAL NOT NULL,
    end_time REAL NOT NULL,
    transcript_excerpt TEXT,
    confidence REAL DEFAULT 0.8,
    priority INTEGER DEFAULT 1,
    status TEXT DEFAULT 'pending',
    created_at TIMESTAMP,
    acted_at TIMESTAMP
);
```

## API Reference

### Projects
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/projects | List all projects |
| POST | /api/projects | Upload video |
| GET | /api/projects/:id | Get project details |
| PUT | /api/projects/:id | Update project |
| DELETE | /api/projects/:id | Delete project |
| GET | /api/projects/:id/video | Stream video |

### Transcription
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/transcription/:id/transcribe | Start transcription |
| GET | /api/transcription/:id/transcript | Get transcript |
| GET | /api/transcription/:id/transcript/segments | Get by segments |

### Clips
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/clips/:pid/clips | List clips |
| POST | /api/clips/:pid/clips | Create clip |
| PUT | /api/clips/:pid/clips/:cid | Update clip |
| DELETE | /api/clips/:pid/clips/:cid | Delete clip |
| POST | /api/clips/:pid/clips/:cid/export | Export clip |
| GET | /api/clips/:pid/clips/:cid/download | Download clip |
| POST | /api/clips/:pid/clips/export-all | Export all clips |

### AI
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/ai/:id/analyze | Run AI analysis |
| GET | /api/ai/:id/suggestions | List suggestions |
| PUT | /api/ai/:id/suggestions/:sid | Update suggestion |
| POST | /api/ai/:id/suggestions/:sid/accept | Accept suggestion |
| POST | /api/ai/:id/quick-edit | Natural language edit |

### Editing
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/editing/:id/detect-silences | Detect silences |
| POST | /api/editing/:id/jump-cuts | Generate jump cuts |
| POST | /api/editing/:id/detect-fillers | Find filler words |
| POST | /api/editing/:id/remove-fillers | Remove fillers |

### Captions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/captions/:id/captions | Get JSON captions |
| GET | /api/captions/:id/captions/srt | Download SRT |
| GET | /api/captions/:id/captions/vtt | Download VTT |
| POST | /api/captions/:id/captions/burn | Burn into video |

### Media
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/media/:id/thumbnails | Generate thumbnails |
| POST | /api/media/:id/sprite-sheet | Generate sprite sheet |
| GET | /api/media/:id/sprite-sheet | Get sprite sheet |
| GET | /api/media/:id/thumbnail-at | Get thumbnail at time |
| GET | /api/media/:id/waveform | Get waveform data |
| GET | /api/media/:id/video-info | Get video info |

### Jobs (Async)
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/jobs/transcribe/:id | Start transcription job |
| POST | /api/jobs/export/:pid/:cid | Start export job |
| POST | /api/jobs/export-all/:id | Start batch export job |
| POST | /api/jobs/thumbnails/:id | Start thumbnail job |
| GET | /api/jobs/status/:jobId | Get job status |
| POST | /api/jobs/cancel/:jobId | Cancel job |

## File Structure

```
clipforge/
├── backend/
│   ├── app/
│   │   ├── __init__.py          # App factory
│   │   ├── api/
│   │   │   ├── health.py
│   │   │   ├── projects.py
│   │   │   ├── transcription.py
│   │   │   ├── clips.py
│   │   │   ├── ai.py
│   │   │   ├── editing.py
│   │   │   ├── captions.py
│   │   │   ├── media.py
│   │   │   └── jobs.py
│   │   ├── models/
│   │   │   ├── project.py
│   │   │   ├── transcript.py
│   │   │   ├── clip.py
│   │   │   └── suggestion.py
│   │   ├── services/
│   │   │   ├── whisper_service.py
│   │   │   ├── claude_service.py
│   │   │   ├── ffmpeg_service.py
│   │   │   ├── silence_detector.py
│   │   │   ├── captions_service.py
│   │   │   └── thumbnail_service.py
│   │   └── jobs/
│   │       └── tasks.py
│   ├── uploads/
│   ├── outputs/
│   ├── run.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout.tsx
│   │   │   ├── Timeline.tsx
│   │   │   ├── TranscriptPanel.tsx
│   │   │   ├── AIToolsPanel.tsx
│   │   │   ├── UploadZone.tsx
│   │   │   ├── ProjectCard.tsx
│   │   │   ├── ProgressOverlay.tsx
│   │   │   ├── ExportSettings.tsx
│   │   │   └── KeyboardShortcutsHelp.tsx
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Projects.tsx
│   │   │   └── Editor.tsx
│   │   ├── hooks/
│   │   │   ├── useApi.ts
│   │   │   ├── useKeyboardShortcuts.ts
│   │   │   ├── useUndoRedo.ts
│   │   │   └── useAutoSave.ts
│   │   ├── types/
│   │   │   └── index.ts
│   │   ├── config/
│   │   │   └── api.ts
│   │   └── utils/
│   │       ├── cn.ts
│   │       └── format.ts
│   └── package.json
│
├── README.md
└── ARCHITECTURE.md
```
