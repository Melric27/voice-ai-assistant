import tempfile
import os

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel
from starlette.background import BackgroundTask

from app.tts import generate_speech

router = APIRouter(
    prefix="/api/tts",
    tags=["Text-to-Speech"]
)


class TTSRequest(BaseModel):
    text: str


@router.post("/synthesize")
def synthesize(request: TTSRequest):

    if not request.text.strip():
        raise HTTPException(
            status_code=400,
            detail="Text cannot be empty."
        )

    if len(request.text) > 2000:
        raise HTTPException(
            status_code=400,
            detail="Text is too long. Maximum 2000 characters."
        )

    temp_file = tempfile.NamedTemporaryFile(
        suffix=".wav",
        delete=False
    )
    output_path = temp_file.name
    temp_file.close()

    try:
        generate_speech(request.text, output_path)

        return FileResponse(
            path=output_path,
            media_type="audio/wav",
            filename="assistant_response.wav",
            background=BackgroundTask(os.remove, output_path)
        )

    except Exception as e:
        if os.path.exists(output_path):
            os.remove(output_path)

        raise HTTPException(
            status_code=500,
            detail=f"TTS generation failed: {str(e)}"
        )