
from faster_whisper import WhisperModel

model = WhisperModel(
    "base",
    device="cpu",
    compute_type="int8"
)


def transcribe_audio(audio_path: str):
    segments, info = model.transcribe(
        audio_path,
        beam_size=5,
        language="hi",
        task="transcribe"
    )

    transcription = " ".join(
        segment.text.strip()
        for segment in segments
    )

    return {
        "text": transcription,
        "language": info.language,
        "language_probability": info.language_probability
    }

