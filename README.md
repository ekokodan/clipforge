# ClipForge 🎬

AI-powered video editor using Claude Opus 4.5 for intelligent editing suggestions. Designed to rival professional editors like Descript and Kapwing.

## ✨ Features

### Core Editing
- **Video Upload & Playback** — Support for MP4, MOV, AVI, MKV, WEBM
- **Waveform Visualization** — See audio energy on the timeline
- **Zoomable Timeline** — Frame-level precision editing
- **Clip Selection** — Shift+drag or I/O keys for in/out points
- **Multi-clip Export** — Batch export with FFmpeg

### AI-Powered
- **Whisper Transcription** — Word-level timestamps via OpenAI API
- **Claude Analysis** — Intelligent highlight detection, hook suggestions
- **Natural Language Editing** — "Extract the part about machine learning"
- **Filler Word Detection** — Auto-detect um, uh, like, you know
- **Confidence Scoring** — See how confident AI is in each suggestion

### Advanced Features
- **Jump Cuts** — One-click remove all silences
- **Silence Detection** — Configurable threshold and duration
- **Auto-Captions** — Export SRT, VTT, or burn into video
- **Sentence Grouping** — Transcript organized into readable chunks
- **Keyboard Shortcuts** — Full pro-editor shortcuts (J/K/L, I/O, etc.)

### UI/UX
- **Dark Theme** — Beautiful slate + violet design
- **Progress Indicators** — For long transcription/export jobs
- **Smooth Animations** — Framer Motion throughout
- **Responsive Panels** — Transcript, suggestions, clips in sidebar

## 🏗️ Architecture

```
Video → Whisper → Transcript + Timestamps
                        ↓
              Claude Analysis
                        ↓
              Edit Suggestions
                        ↓
              FFmpeg Export
```

## 🚀 Quick Start

### Prerequisites
- Python 3.10+
- Node.js 20+
- FFmpeg (`brew install ffmpeg`)
- API Keys: Anthropic (Claude) + OpenAI (Whisper)

### Backend
```bash
cd ~/Downloads/clipforge/backend

# Create virtual environment
python3 -m venv venv
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure API keys
cp .env.example .env
# Edit .env with your ANTHROPIC_API_KEY and OPENAI_API_KEY

# Run
python run.py
# → http://localhost:5051
```

### Frontend
```bash
cd ~/Downloads/clipforge/frontend

# Install dependencies
npm install

# Run
npm run dev
# → http://localhost:5174
```

## ⌨️ Keyboard Shortcuts

| Key | Action |
|-----|--------|
| Space / K | Play/Pause |
| J | Seek back 5s |
| L | Seek forward 5s |
| ← / → | Frame step |
| I | Set in point |
| O | Set out point |
| C | Create clip from selection |
| ⌘Z | Undo |
| ⌘⇧Z | Redo |
| ⌘E | Export |
| ⌘+/- | Zoom in/out |
| ? | Show shortcuts help |

## 📡 API Endpoints

### Projects
- `GET /api/projects` — List all projects
- `POST /api/projects` — Upload video (multipart/form-data)
- `GET /api/projects/:id` — Get project with transcript, clips, suggestions
- `DELETE /api/projects/:id` — Delete project
- `GET /api/projects/:id/video` — Stream video file

### Transcription
- `POST /api/transcription/:id/transcribe` — Start transcription
- `GET /api/transcription/:id/transcript` — Get transcript
- `GET /api/transcription/:id/transcript/segments` — Get by segments

### Clips
- `GET /api/clips/:projectId/clips` — List clips
- `POST /api/clips/:projectId/clips` — Create clip
- `POST /api/clips/:projectId/clips/:clipId/export` — Export clip
- `GET /api/clips/:projectId/clips/:clipId/download` — Download exported

### AI Analysis
- `POST /api/ai/:id/analyze` — AI analysis (type: full/highlights/hooks/cleanup)
- `GET /api/ai/:id/suggestions` — List suggestions
- `POST /api/ai/:id/suggestions/:suggestionId/accept` — Accept → create clip
- `POST /api/ai/:id/quick-edit` — Natural language edit command

### Editing Features
- `POST /api/editing/:id/detect-silences` — Find silent segments
- `POST /api/editing/:id/jump-cuts` — Generate jump cut segments
- `POST /api/editing/:id/detect-fillers` — Find filler words
- `POST /api/editing/:id/remove-fillers` — Create clips without fillers

### Captions
- `GET /api/captions/:id/captions` — JSON captions for web player
- `GET /api/captions/:id/captions/srt` — Download SRT file
- `GET /api/captions/:id/captions/vtt` — Download WebVTT file
- `POST /api/captions/:id/captions/burn` — Burn into video

## 🛠️ Tech Stack

| Layer | Technology |
|-------|------------|
| Backend | Flask, SQLAlchemy, Celery (optional) |
| Database | SQLite (dev) / PostgreSQL (prod) |
| Transcription | OpenAI Whisper API |
| AI Brain | Claude Opus 4.5 / Sonnet |
| Video Processing | FFmpeg |
| Frontend | React 19, TypeScript, Vite 7 |
| Styling | Tailwind CSS v4 |
| Animations | Framer Motion |
| State | React Query |

## 📁 Project Structure

```
clipforge/
├── backend/
│   ├── app/
│   │   ├── api/           # Route handlers
│   │   │   ├── ai.py
│   │   │   ├── captions.py
│   │   │   ├── clips.py
│   │   │   ├── editing.py
│   │   │   ├── projects.py
│   │   │   └── transcription.py
│   │   ├── models/        # SQLAlchemy models
│   │   ├── services/      # Business logic
│   │   │   ├── claude_service.py
│   │   │   ├── whisper_service.py
│   │   │   ├── ffmpeg_service.py
│   │   │   ├── silence_detector.py
│   │   │   └── captions_service.py
│   │   └── __init__.py    # App factory
│   ├── uploads/           # Uploaded videos
│   ├── outputs/           # Exported clips
│   ├── run.py
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Layout.tsx
│   │   │   ├── Timeline.tsx
│   │   │   ├── TranscriptPanel.tsx
│   │   │   ├── UploadZone.tsx
│   │   │   ├── ProjectCard.tsx
│   │   │   ├── ProgressOverlay.tsx
│   │   │   └── KeyboardShortcutsHelp.tsx
│   │   ├── pages/
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Projects.tsx
│   │   │   └── Editor.tsx
│   │   ├── hooks/
│   │   │   ├── useApi.ts
│   │   │   └── useKeyboardShortcuts.ts
│   │   ├── types/
│   │   └── utils/
│   ├── package.json
│   └── vite.config.ts
│
└── README.md
```

## 🎯 Roadmap

- [ ] Background job queue for long tasks
- [ ] Multi-track timeline
- [ ] Speaker diarization
- [ ] Video thumbnails on timeline
- [ ] Undo/redo stack
- [ ] Project auto-save
- [ ] Collaboration features
- [ ] Mobile-responsive editor

---

Built with 🦋 by Molt for Daniel
