
import os
import tempfile
from pathlib import Path
from urllib.parse import quote

from fastapi import APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from app.stt import transcribe_audio
from app.llm import generate_response
from app.tts import generate_speech

router = APIRouter(
    prefix="/api/voice",
    tags=["Voice Assistant"]
)


@router.post("/")
async def voice_assistant(audio: UploadFile = File(...)):

    audio_path = None
    output_path = None

    try:
        audio_data = await audio.read()

        if not audio_data:
            raise HTTPException(
                status_code=400,
                detail="No audio received."
            )

        if len(audio_data) > 20 * 1024 * 1024:
            raise HTTPException(
                status_code=413,
                detail="Audio file exceeds 20 MB."
            )

        suffix = Path(audio.filename or "recording.wav").suffix or ".wav"

        with tempfile.NamedTemporaryFile(
            suffix=suffix,
            delete=False
        ) as temp_audio:
            temp_audio.write(audio_data)
            audio_path = temp_audio.name

        # Speech-to-Text
        transcription = transcribe_audio(audio_path)
        user_text = transcription["text"]

        if not user_text.strip():
            raise HTTPException(
                status_code=400,
                detail="Could not understand the audio."
            )

        # LLM response
        assistant_text = generate_response(user_text)

        # Text-to-Speech
        with tempfile.NamedTemporaryFile(
            suffix=".wav",
            delete=False
        ) as temp_output:
            output_path = temp_output.name

        generate_speech(assistant_text, output_path)

        # Prepare metadata headers
        headers = {
            "X-Transcription": quote(user_text),
            "X-Assistant-Response": quote(assistant_text),
            "Access-Control-Expose-Headers":
                "X-Transcription, X-Assistant-Response"
        }

        # Remove uploaded audio
        os.remove(audio_path)
        audio_path = None

        # Return actual WAV file
        response_path = output_path
        output_path = None

        return FileResponse(
            path=response_path,
            media_type="audio/wav",
            filename="assistant_response.wav",
            headers=headers,
            background=BackgroundTask(os.remove, response_path)
        )

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Voice assistant error: {str(e)}"
        )

    finally:
        for path in [audio_path, output_path]:
            if path and os.path.exists(path):
                os.remove(path)
