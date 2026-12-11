
from fastapi import FastAPI
from app.routes.stt import router as stt_router

app = FastAPI(
    title="Voice AI Assistant",
    description="An AI-powered conversational voice assistant",
    version="1.0.0"
)

app.include_router(stt_router)


@app.get("/")
async def home():
    return {
        "message": "Voice AI Assistant is running!",
        "status": "online"
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}
