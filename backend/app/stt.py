
from faster_whisper import WhisperModel, decode_audio

model = WhisperModel(
    "small",
    device="cpu",
    compute_type="int8"
)


def _resolve_target_language(
    detected_lang: str,
    all_probs: list[tuple[str, float]]
) -> str:
    if detected_lang in ("hi", "ur"):
        return "hi"
    if detected_lang == "en":
        return "en"

    probs = dict(all_probs)
    hi_score = probs.get("hi", 0.0) + probs.get("ur", 0.0)
    en_score = probs.get("en", 0.0)
    return "hi" if hi_score > en_score else "en"


def transcribe_audio(audio_path: str):
    audio = decode_audio(audio_path)
    if len(audio) == 0:
        return {
            "text": "",
            "language": "en",
            "language_probability": 0.0
        }

    detected_lang, lang_prob, all_probs = model.detect_language(audio)
    target_language = _resolve_target_language(detected_lang, all_probs)

    segments, info = model.transcribe(
        audio,
        language=target_language,
        task="transcribe",
        beam_size=5
    )

    transcription = " ".join(
        segment.text.strip()
        for segment in segments
    )

    return {
        "text": transcription,
        "language": info.language,
        "language_probability": float(lang_prob)
    }
