
import os
import tempfile

from fastapi import APIRouter, UploadFile, File, HTTPException

from app.stt import transcribe_audio

router = APIRouter(prefix="/api/stt", tags=["Speech-to-Text"])


@router.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):

    allowed_types = {
        "audio/wav",
        "audio/mpeg",
        "audio/mp3",
        "audio/mp4",
        "audio/x-m4a",
        "audio/webm",
        "audio/ogg"
    }

    if file.content_type not in allowed_types:
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format"
        )

    temp_path = None

    try:
        suffix = os.path.splitext(file.filename or "audio.wav")[1] or ".wav"

        with tempfile.NamedTemporaryFile(
            delete=False,
            suffix=suffix
        ) as temp_file:

            temp_path = temp_file.name
            content = await file.read()

            if not content:
                raise HTTPException(
                    status_code=400,
                    detail="Empty audio file"
                )

            if len(content) > 20 * 1024 * 1024:
                raise HTTPException(
                    status_code=413,
                    detail="Audio file too large (20 MB maximum)"
                )

            temp_file.write(content)

        result = transcribe_audio(temp_path)

        return {
            "success": True,
            "transcription": result["text"],
            "language": result["language"],
            "language_probability": result["language_probability"]
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Transcription failed: {str(e)}"
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)

        await file.close()
