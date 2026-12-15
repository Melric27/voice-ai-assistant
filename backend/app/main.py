
from fastapi import FastAPI
from app.routes.stt import router as stt_router
from app.routes.chat import router as chat_router
from app.routes.tts import router as tts_router
from app.routes.voice import router as voice_router
from fastapi.middleware.cors import CORSMiddleware
from app.routes.conversations import router as conversations_router

app = FastAPI(
    title="Voice AI Assistant",
    description="An AI-powered conversational voice assistant",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[
    "X-Transcription",
    "X-Assistant-Response",
    "X-Conversation-Id"
    ],
)


app.include_router(stt_router)
app.include_router(chat_router)
app.include_router(tts_router)
app.include_router(voice_router)
app.include_router(conversations_router)    

@app.get("/")
async def home():
    return {
        "message": "Voice AI Assistant is running!",
        "status": "online"
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}
