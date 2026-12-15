# Frond – AI Voice Assistant

**Frond** is an end-to-end, locally running bilingual AI voice assistant supporting **English** and **Hindi**. It pairs a nature- and forest-inspired glassmorphic web interface with a local speech-to-text, language-model, and neural text-to-speech pipeline powered by **Faster-Whisper**, **Ollama (`qwen2.5:3b`)**, and **Piper TTS**, with an optional **Groq** cloud fallback.

---

## Features

- **Real-time Voice Capture & Audio Reactivity**: Records microphone input in the browser via `MediaRecorder` while analyzing live audio amplitude with the Web Audio API (`AnalyserNode`) to drive reactive water-ripple and leaf animations.
- **Bilingual English & Hindi Speech-to-Text**: Automatically detects spoken English or Hindi using Faster-Whisper (`small`, CPU `int8`), mapping Hindi/Urdu detections to Devanagari Hindi transcription.
- **Local LLM Inference with Optional Cloud Fallback**: Runs `qwen2.5:3b` locally via Ollama (`/api/chat`) with script-mismatch validation and retry, plus an optional Groq fallback when local inference fails.
- **Bilingual Neural Text-to-Speech**: Synthesizes natural WAV speech locally with Piper TTS, automatically selecting the English (`en_US-lessac-medium`) or Hindi (`hi_IN-pratham-medium`) voice model based on detected language.
- **Markdown-Free Spoken & Displayed Replies**: Strips Markdown formatting (`**`, `*`, headings, backticks, links) and any `<think>` blocks before saving, displaying, or speaking responses.
- **Controlled Audio Playback**: Uses a single controlled HTML `<audio>` element with auto-play, pause, resume, replay, progress tracking, and word-by-word text highlighting.
- **Persistent Conversation Management**: Stores multi-turn conversations in SQLite with a responsive glassmorphic sidebar for starting new chats, switching between saved threads, deleting conversations, and restoring the active conversation across page reloads.

---

## Architecture

![Frond Architecture](sys_architecture-img/frond.png)

### End-to-End Pipeline

**User Voice → Frontend → FastAPI Backend → Faster-Whisper STT → Conversation Service → Ollama LLM → Piper TTS → Spoken Response**

1. **User Voice & Frontend (`frontend/`)**: Clicking the leaf microphone button (or pressing `Space`) captures microphone audio via `MediaRecorder` and feeds a shared `MediaStream` into `AnalyserNode` for live ripple animations. When recording stops, `useFrond` posts the audio `Blob` (and active `conversation_id`, if any) to `POST /api/voice/`.
2. **FastAPI Backend (`backend/app/routes/voice.py`)**: Validates the upload (non-empty, max 20 MB), saves a temporary audio file, and coordinates the STT → History → LLM → Persistence → TTS pipeline.
3. **Faster-Whisper STT (`backend/app/stt.py`)**: Decodes the audio once, detects language probabilities, resolves the target language to English (`en`) or Hindi (`hi`), and transcribes the utterance.
4. **Conversation Service (`backend/app/conversation_service.py`)**: Creates a new UUID conversation if none was sent (or verifies an existing one) and retrieves up to the latest 20 chronological messages from SQLite.
5. **Ollama LLM & Optional Groq Fallback (`backend/app/llm.py`)**: Sends the system prompt, conversation history, and language-tagged user prompt to local Ollama (`http://localhost:11434/api/chat` with `qwen2.5:3b`). If Ollama returns the wrong script, it retries locally once. If Ollama is unreachable or fails, and `GROQ_FALLBACK_ENABLED=true` with a valid `GROQ_API_KEY`, it falls back to Groq (`qwen/qwen3.8-27b`). Markdown formatting is then stripped via `clean_markdown_text()`.
6. **Piper TTS (`backend/app/tts.py`)**: Generates a WAV file locally using the Hindi or English Piper ONNX model matching the detected language.
7. **Spoken Response**: FastAPI streams the WAV audio back alongside `X-Transcription`, `X-Assistant-Response`, and `X-Conversation-Id` headers. The frontend saves the conversation ID, refreshes the sidebar list, displays the exchange, and plays the WAV response through a single `<audio>` player.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js `16.4.6` (App Router, Turbopack), React `19`, TypeScript `5.7.3`, Tailwind CSS `v4`, `@base-ui/react`, `lucide-react`, `@fontsource-variable/manrope` |
| **Browser Audio & Graphics** | `MediaRecorder` API, Web Audio API (`AudioContext`, `AnalyserNode`, `MediaElementAudioSourceNode`), HTML `<canvas>` 2D, HTML `<audio>` |
| **Backend** | Python `3.12`, FastAPI `0.167.0`, Uvicorn `0.56.0`, Pydantic `2.14.4`, `httpx`, `python-dotenv`, PyAV (`av==18.1.1`), `openai` SDK (for Groq fallback) |
| **Database** | SQLite (`sqlite3`) |
| **Speech-to-Text** | Faster-Whisper (`1.2.1`, CTranslate2 CPU runtime) |
| **LLM Runtime** | Ollama (`http://localhost:11434`, primary local) + Groq Cloud API (optional fallback) |
| **Text-to-Speech** | Piper TTS (`piper-tts 1.9.0`, ONNX Runtime) |

---

## Models Used

### Speech-to-Text (Local)
- **Library**: `faster-whisper`
- **Model**: `small`
- **Device**: `cpu`
- **Compute type**: `int8`
- **Behavior**: Performs automatic language detection and transcription for English (`en`) and Hindi (`hi`). Spoken Urdu detections (`ur`) are mapped to `hi` so Hindi utterances are transcribed in Devanagari script.

### Large Language Model (Primary: Local Ollama)
- **Inference engine**: Ollama (`http://localhost:11434/api/chat`)
- **Model**: `qwen2.5:3b`
- **Model family**: Qwen2
- **Parameters**: 3.1 billion
- **Quantization**: `Q4_K_M`
- **Format**: GGUF (~1.93 GB on disk)
- **Context length**: 32K tokens (model configuration)
- **Inference scope**: Runs completely offline on the local machine; it has **no** live internet access or web-search capability.

### Optional Cloud Fallback (Groq)
- **Provider**: Groq Cloud API (`https://api.groq.com/openai/v1`) — **external cloud service, not local inference**
- **Configured model**: `qwen/qwen3.8-27b`
- **Trigger**: Activated only when `LLM_PROVIDER=ollama` fails (connection error, timeout, or repeated script mismatch after one local retry) and `GROQ_FALLBACK_ENABLED=true` with `GROQ_API_KEY` configured.
- **How to disable**: Set `GROQ_FALLBACK_ENABLED=false` in `backend/.env` (or leave `GROQ_API_KEY` unset) for a strictly local inference setup.

### Text-to-Speech (Local)
- **Engine**: Piper TTS (ONNX Runtime)
- **English model**: `en_US-lessac-medium.onnx`
- **Hindi model**: `hi_IN-pratham-medium.onnx`
- **Quality**: Medium
- **Sample rate**: `22050 Hz`
- **Voice selection**: Automatically selects `hi_IN-pratham-medium.onnx` when STT detects `hi`, and `en_US-lessac-medium.onnx` otherwise.

---

## Hardware Requirements

### Development Machine Used for This Project
- **CPU**: Intel Core i7-1165G7
- **RAM**: 16 GB
- **GPU**: Intel Iris Xe integrated graphics (no dedicated GPU)
- **OS**: Windows

### General Requirements
- **Minimum**: 8 GB RAM, modern multicore CPU, and ~3 GB free disk space for local STT, LLM, and TTS models.
- **Recommended**: 16 GB RAM for smoother concurrent execution of the Next.js frontend, FastAPI backend, Faster-Whisper, Piper TTS, and Ollama `qwen2.5:3b`.
- **Dedicated GPU**: Optional, not required. CPU inference works out of the box, though response latency depends directly on CPU speed (or GPU availability if using CUDA with Ollama).

---

## Performance and Latency Benchmarks

The following timings were measured directly on the running backend on the development machine above (`Intel Core i7-1165G7`, `16 GB RAM`, CPU inference):

### English vs. Hindi Runs and Average

| Stage | English Request | Hindi Request | Average (Both Runs) |
|---|---:|---:|---:|
| Audio Upload / Read | 0.000 s | 0.000 s | 0.000 s |
| STT (Faster-Whisper `small`) | 4.773 s | 5.383 s | 5.078 s |
| Conversation / History Load | 0.002 s | 0.004 s | 0.003 s |
| LLM (Ollama `qwen2.5:3b`) | 20.276 s | 26.190 s | 23.233 s |
| Database Save (SQLite) | 0.019 s | 0.032 s | 0.026 s |
| TTS (Piper ONNX) | 0.341 s | 1.089 s | 0.715 s |
| **Backend Total** | **25.416 s** | **32.703 s** | **29.060 s** |

**Key takeaways:**
- Average backend processing time across both runs is **29.06 seconds** (25.416 s for English, 32.703 s for Hindi).
- **The local LLM (`qwen2.5:3b` on CPU) is the main latency bottleneck**, accounting for ~80% of total backend time.
- **Scope note**: These figures are based on **only two individual test runs** (one English, one Hindi), not a statistically comprehensive benchmark.
- **Backend Total** measures server-side processing only and excludes client-side microphone recording duration, network transfer, and audio playback time.

---

## Project Structure

```text
voice-ai-assistant/
├── backend/
│   ├── app/
│   │   ├── routes/
│   │   │   ├── chat.py                # Text chat endpoint (POST /api/chat/)
│   │   │   ├── conversations.py       # List, retrieve, delete conversations
│   │   │   ├── stt.py                 # Standalone STT endpoint
│   │   │   ├── tts.py                 # Standalone TTS endpoint
│   │   │   └── voice.py               # Integrated voice pipeline (POST /api/voice/)
│   │   ├── conversation_service.py    # SQLite persistence & history window
│   │   ├── llm.py                     # Ollama primary + Groq fallback + script checks
│   │   ├── main.py                    # FastAPI app & CORS configuration
│   │   ├── stt.py                     # Faster-Whisper bilingual English/Hindi STT
│   │   ├── text_cleanup.py            # Shared Markdown cleanup helper
│   │   └── tts.py                     # Piper TTS (English & Hindi voices)
│   ├── data/                          # SQLite database (conversations.db, created at runtime)
│   ├── voices/                        # Downloaded Piper ONNX voice models (.gitignored)
│   ├── .env.example                   # Backend environment template
│   └── requirements.txt               # Python dependencies
├── frontend/
│   ├── app/
│   │   ├── globals.css                # Forest glassmorphism theme & animations
│   │   ├── layout.tsx                 # Root layout & self-hosted Manrope font
│   │   └── page.tsx                   # Entry page rendering FrondApp
│   ├── components/
│   │   └── frond/
│   │       ├── conversation-sidebar.tsx  # Collapsible history sidebar & delete confirm
│   │       ├── conversation.tsx          # User/assistant exchange display
│   │       ├── frond-app.tsx             # Main layout, header, & <audio> host
│   │       ├── leaf-button.tsx           # Leaf-shaped microphone control
│   │       ├── playback-bar.tsx          # Pause/resume, replay, & progress bar
│   │       ├── prompt-copy.tsx           # Phase prompts & Stop listening button
│   │       └── water-canvas.tsx          # Canvas wrapper for WaterSim
│   ├── hooks/
│   │   └── use-frond.ts               # MediaRecorder, AnalyserNode, API, & audio state
│   ├── lib/
│   │   └── frond/
│   │       ├── content.ts             # Phase copy & time formatting
│   │       └── water-sim.ts           # Amplitude-reactive water ripple simulation
│   ├── public/                        # Botanical fern image & app icons
│   ├── .env.example                   # Frontend environment template
│   ├── next.config.mjs                # Next.js configuration
│   ├── package.json                   # Node dependencies & scripts
│   └── package-lock.json              # Locked npm dependencies
├── sys_architecture-img/
│   └── frond.png                      # System architecture diagram
├── .gitignore
└── README.md
```

---

## Installation and Setup (Windows PowerShell)

### Prerequisites
- **Python**: `3.12` (tested with `3.12.2`)
- **Node.js**: `22.x` LTS (tested with `v22.19.0` and `npm 10.9.3`)
- **Ollama**: Installed locally ([ollama.com](https://ollama.com/))
- **Git**: Installed locally
- **Microphone & speakers** accessible by your browser

### 1. Clone the Repository

```powershell
git clone https://github.com/<your-username>/voice-ai-assistant.git
cd voice-ai-assistant
```

### 2. Backend Setup

```powershell
cd backend

# Create and activate a Python virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1

# Install Python dependencies
pip install -r requirements.txt

# Create your environment configuration
Copy-Item .env.example .env
```

Edit `backend\.env` as needed (for example, add your `GROQ_API_KEY` if you want cloud fallback enabled, or set `GROQ_FALLBACK_ENABLED=false` for local-only mode).

**Download the required Piper TTS voice models** into `backend\voices\` (this folder is gitignored and not included in a fresh clone):

```powershell
mkdir voices -Force
python -m piper.download_voices --download-dir voices en_US-lessac-medium hi_IN-pratham-medium
```

**Pull the Ollama model:**

```powershell
ollama pull qwen2.5:3b
```

> **Note on Faster-Whisper weights:** Faster-Whisper automatically downloads the `small` model weights from Hugging Face on first startup and caches them locally. Ensure internet access is available on the very first run (or pre-cache the model).

### 3. Frontend Setup

Open a second PowerShell terminal in the repository root:

```powershell
cd frontend

# Install exact dependencies from package-lock.json
npm install

# Configure the backend API URL
Copy-Item .env.example .env.local
```

Update `frontend\.env.local` so it points to the backend port (`8001`):

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8001
```

---

## Environment Configuration

### Backend (`backend/.env`)

| Variable | Default | Description |
|---|---|---|
| `LLM_PROVIDER` | `ollama` | Primary LLM provider (`ollama` or `groq`) |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Local Ollama server base URL |
| `OLLAMA_MODEL` | `qwen2.5:3b` | Ollama model name |
| `GROQ_FALLBACK_ENABLED` | `true` | Set to `false` to disable cloud fallback and run 100% locally |
| `GROQ_API_KEY` | *(optional)* | Groq API key used only when fallback is enabled or `LLM_PROVIDER=groq` |

### Frontend (`frontend/.env.local`)

| Variable | Value | Description |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:8001` | Base URL of the FastAPI backend (`use-frond.ts` falls back to `http://localhost:8000` if unset) |

---

## Running the Application

1. **Ensure Ollama is running** locally (`http://localhost:11434`):
   ```powershell
   ollama list
   ```
   *(If the Ollama background service is not already running, start it with `ollama serve`.)*

2. **Start the FastAPI backend** (Terminal 1, inside `backend\` with `venv` activated):
   ```powershell
   uvicorn app.main:app --reload --port 8001
   ```
   Verify health at `http://localhost:8001/health`.

3. **Start the Next.js frontend** (Terminal 2, inside `frontend\`):
   ```powershell
   npm run dev -- -p 3001
   ```
   *(For a production build, run `npm run build` followed by `npm run start -- -p 3001`.)*

4. **Open Frond in your browser**:
   Navigate to **`http://localhost:3001`** (both `:3000` and `:3001` are allowed by backend CORS), click the leaf microphone button (or press `Space`), grant microphone permission, and speak in English or Hindi.

---

## API Endpoints

Interactive Swagger documentation is available at **`http://localhost:8001/docs`** when the backend is running.

| Method & Path | Used by Frontend | Purpose |
|---|---|---|
| `POST /api/voice/` | Yes | Accepts `multipart/form-data` (`audio` file + optional `conversation_id`), runs STT → LLM → DB save → Piper TTS, and returns `audio/wav` with `X-Transcription`, `X-Assistant-Response`, and `X-Conversation-Id` headers |
| `GET /api/conversations/` | Yes | Lists all saved conversations ordered by latest activity (`updated_at DESC`), including preview and message count |
| `GET /api/conversations/{conversation_id}` | Yes | Retrieves metadata and chronological messages for a specific conversation |
| `DELETE /api/conversations/{conversation_id}` | Yes | Deletes a conversation and cascades deletion to its messages |
| `POST /api/chat/` | Backend only | Text-based chat endpoint (`{"message", "conversation_id"}`) using the same conversation history and LLM pipeline |
| `POST /api/stt/transcribe` | Backend only | Standalone speech-to-text endpoint returning transcription and detected language |
| `POST /api/tts/synthesize` | Backend only | Standalone Piper text-to-speech endpoint (up to 2000 characters) returning `audio/wav` |
| `GET /health` | Health check | Returns `{"status": "healthy"}` |

---

## Conversation Memory

- **Storage**: Conversations and messages are persisted locally in **SQLite** at `backend/data/conversations.db`.
- **Schema**:
  - `conversations` (`id` UUID primary key, `created_at`, `updated_at`)
  - `messages` (`id` auto-increment, `conversation_id` foreign key with `ON DELETE CASCADE`, `role` `'user'`/`'assistant'`, `content`, `created_at`), indexed on `(conversation_id, id)`.
- **Context window**: For each turn, `get_conversation_history()` loads the **last 20 messages** for the active `conversation_id` in chronological order and passes them to the LLM.
- **Isolation & UI controls**:
  - Each conversation maintains an isolated history keyed by `conversation_id`.
  - Use the **conversation sidebar** to click **New Chat** (clears active state without creating a DB row until the next voice message), switch between previous conversations, or delete conversations with inline confirmation.
  - The active `conversation_id` is stored in `localStorage` (`frond_active_conversation_id`) so refreshing the page restores the open conversation from SQLite.
- **Scope**: This is **conversation-level contextual memory**, not permanent cross-conversation AI memory. Facts from one conversation are not shared with separate conversations.

---

## Limitations

- **CPU inference latency**: Local `qwen2.5:3b` generation on CPU takes ~20–26 seconds per turn without a dedicated GPU.
- **No real-time web search**: The local model relies strictly on its weights and conversation context; it cannot browse the web or fetch live external information.
- **No cross-conversation long-term memory**: Memory is scoped to the last 20 messages within each individual conversation.
- **Voice-first UI**: Although `POST /api/chat/` exists on the backend, the current frontend accepts voice input only (no text input box).
- **Supported languages**: STT and Piper TTS are configured specifically for English and Hindi (`en_US` and `hi_IN` voices).
- **Single-user local design**: No user accounts or authentication layer are implemented.

---

## Future Improvements

- GPU acceleration or quantized/distilled local models to reduce LLM response latency.
- Streaming STT, LLM token generation, and chunked TTS playback to lower time-to-first-audio.
- Typed text-message input wired to `POST /api/chat/` alongside voice input.
- Optional cross-conversation long-term user memory with user controls.
- Authentication and per-user data isolation for multi-user deployments.

---

## Security Considerations

Never commit sensitive or machine-specific artifacts to version control:
- `.env` files and `GROQ_API_KEY` or other credentials (always share `.env.example` with placeholders only)
- Python virtual environments (`venv/`, `.venv/`)
- `node_modules/` and `.next/` build artifacts
- Personal SQLite conversation databases (`backend/data/conversations.db`)
- Large downloaded model weights (`backend/voices/*.onnx`, Hugging Face / Whisper caches)

Check `.gitignore` before committing: `.env`, `.env.*` (except `!.env.example`), `venv/`, `node_modules/`, `backend/voices/`, and `*.onnx` are already ignored, while `backend/data/` / `*.db` should also remain untracked when pushing to a public repository.

---

## Acknowledgements

- [Faster-Whisper](https://github.com/SYSTRAN/faster-whisper) (CTranslate2 implementation of OpenAI Whisper)
- [Ollama](https://ollama.com/) & [Qwen2.5](https://github.com/QwenLM/Qwen2.5) by Alibaba Cloud
- [Piper TTS](https://github.com/rhasspy/piper) & voice contributors (`en_US-lessac-medium`, `hi_IN-pratham-medium`)
- [Groq](https://groq.com/) (optional cloud inference fallback)
- [FastAPI](https://fastapi.tiangolo.com/) & [Next.js](https://nextjs.org/)
