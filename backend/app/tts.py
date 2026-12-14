
import wave
from pathlib import Path
from piper_tts import PiperVoice
import re

# Locate voice models
BASE_DIR = Path(__file__).resolve().parent.parent

ENGLISH_VOICE_PATH = BASE_DIR / "voices" / "en_US-lessac-medium.onnx"
HINDI_VOICE_PATH = BASE_DIR / "voices" / "hi_IN-pratham-medium.onnx"

# Load both models once
english_voice = PiperVoice.load(str(ENGLISH_VOICE_PATH))
hindi_voice = PiperVoice.load(str(HINDI_VOICE_PATH))


def generate_speech(text: str, output_path: str, language: str = "en"):
    text = clean_text_for_speech(text)

    # Select voice based on response language
    voice = hindi_voice if language == "hi" else english_voice

    with wave.open(output_path, "wb") as wav_file:
        voice.synthesize_wav(text, wav_file)

    return output_path


def clean_text_for_speech(text: str):
    # Remove Markdown bold and italic markers
    text = re.sub(r"\*{1,3}(.*?)\*{1,3}", r"\1", text)
    text = re.sub(r"_{1,3}(.*?)_{1,3}", r"\1", text)

    # Remove headings and inline code markers
    text = re.sub(r"(?m)^\s*#+\s*", "", text)
    text = text.replace("`", "")

    # Remove Markdown link formatting, retaining link text
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)

    return text.strip()
