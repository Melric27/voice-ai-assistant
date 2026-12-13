
from fastapi import FastAPI
from app.routes.stt import router as stt_router
from app.routes.chat import router as chat_router
from app.routes.tts import router as tts_router
from app.routes.voice import router as voice_router
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Voice AI Assistant",
    description="An AI-powered conversational voice assistant",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[
        "X-Transcription",
        "X-Assistant-Response"
    ],
)


app.include_router(stt_router)
app.include_router(chat_router)
app.include_router(tts_router)
app.include_router(voice_router)

@app.get("/")
async def home():
    return {
        "message": "Voice AI Assistant is running!",
        "status": "online"
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}
