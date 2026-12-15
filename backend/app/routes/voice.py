
import os
import tempfile
import traceback
import time
import logging

from pathlib import Path
from urllib.parse import quote

from fastapi import (
    APIRouter,
    UploadFile,
    File,
    HTTPException,
    Form
)
from fastapi.responses import FileResponse
from starlette.background import BackgroundTask

from app.stt import transcribe_audio
from app.llm import generate_response
from app.tts import generate_speech

from app.conversation_service import (
    create_conversation,
    conversation_exists,
    get_conversation_history,
    save_message
)

router = APIRouter(
    prefix="/api/voice",
    tags=["Voice Assistant"]
)

logger = logging.getLogger(__name__)


@router.post("/")
async def voice_assistant(
    audio: UploadFile = File(...),
    conversation_id: str | None = Form(None)
):

    # Overall request timer
    request_start = time.perf_counter()

    # Individual stage timings
    timings = {}

    audio_path = None
    output_path = None

    try:
        # Read uploaded audio
        stage_start = time.perf_counter()

        audio_data = await audio.read()

        timings["Audio Upload/Read"] = (
            time.perf_counter() - stage_start
        )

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

        suffix = Path(
            audio.filename or "recording.wav"
        ).suffix or ".wav"

        with tempfile.NamedTemporaryFile(
            suffix=suffix,
            delete=False
        ) as temp_audio:
            temp_audio.write(audio_data)
            audio_path = temp_audio.name

        # Speech-to-Text
        stage_start = time.perf_counter()

        transcription = transcribe_audio(audio_path)
        user_text = transcription["text"]

        timings["STT"] = time.perf_counter() - stage_start

        if not user_text.strip():
            raise HTTPException(
                status_code=400,
                detail="Could not understand the audio."
            )

        # Create or validate conversation and retrieve history
        stage_start = time.perf_counter()

        if conversation_id is None:
            conversation_id = create_conversation()

        elif not conversation_exists(conversation_id):
            raise HTTPException(
                status_code=404,
                detail="Conversation not found."
            )

        history = get_conversation_history(conversation_id)

        timings["Conversation/History"] = (
            time.perf_counter() - stage_start
        )

        # LLM generation
        stage_start = time.perf_counter()

        assistant_text = generate_response(
            user_text,
            history=history
        )

        timings["LLM"] = time.perf_counter() - stage_start

        # Save both messages
        stage_start = time.perf_counter()

        save_message(
            conversation_id,
            "user",
            user_text
        )

        save_message(
            conversation_id,
            "assistant",
            assistant_text
        )

        timings["Database Save"] = (
            time.perf_counter() - stage_start
        )

        # Text-to-Speech
        with tempfile.NamedTemporaryFile(
            suffix=".wav",
            delete=False
        ) as temp_output:
            output_path = temp_output.name

        stage_start = time.perf_counter()

        generate_speech(
            assistant_text,
            output_path,
            language=transcription["language"]
        )

        timings["TTS"] = time.perf_counter() - stage_start

        # Prepare response metadata
        headers = {
            "X-Transcription": quote(user_text),
            "X-Assistant-Response": quote(assistant_text),
            "X-Conversation-Id": conversation_id,
            "Access-Control-Expose-Headers":
                "X-Transcription, X-Assistant-Response, X-Conversation-Id"
        }

        # Remove uploaded audio
        os.remove(audio_path)
        audio_path = None

        # Prepare WAV response
        response_path = output_path
        output_path = None

        response = FileResponse(
            path=response_path,
            media_type="audio/wav",
            filename="assistant_response.wav",
            headers=headers,
            background=BackgroundTask(
                os.remove,
                response_path
            )
        )

        # Total backend processing time
        timings["Backend Total"] = (
            time.perf_counter() - request_start
        )

        # Print performance report
        print(    
        "\n========== FROND PERFORMANCE ==========",
            flush=True
    )

        for name, duration in timings.items():
            print(f"{name:<25} {duration:.3f} seconds", flush= True)

        print("========================================\n", flush=True)

        return response

    except HTTPException:
        raise

    except Exception as e:
        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail=f"Voice assistant error: {str(e)}"
        )

    finally:
        for path in [audio_path, output_path]:
            if path and os.path.exists(path):
                os.remove(path)
